"use client"

// The scene: a quarter of a million points of light, each obeying an equation: fractals, strange
// attractors, a vibrating plate, a sunflower. Nothing is modelled or animated by hand, and scrolling pours one into the next. The graphics card does all the arithmetic.

import { useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  type Group,
  MathUtils,
  type PerspectiveCamera,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three"
import { GPUComputationRenderer } from "three/examples/jsm/misc/GPUComputationRenderer.js"
import { AfterimagePass } from "three/examples/jsm/postprocessing/AfterimagePass.js"
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"
import Arena from "@/components/journey-arena"
import Range, { player } from "@/components/journey-range"
import Ribbons from "@/components/journey-ribbons"
import { constants } from "@/lib/equations"
import { DIVE, locate, type Picks, screenHeight, TARGET } from "@/lib/journey"
import { range } from "@/lib/range"

const { lerp, smoothstep, clamp } = MathUtils

/** Index of the 404 alarm in the lists below, after the six chapters. */
const ALERT = 6

/** The two colors of each chapter. */
const PALETTES = [
  ["#5a2bff", "#2fe4ff"],
  ["#ff2f7d", "#ffb13a"],
  ["#00f0a0", "#2f6bff"],
  ["#c945ff", "#52dcff"],
  ["#ff4d2e", "#ffd978"],
  ["#4f7dff", "#eef4ff"],
  ["#ff1605", "#ff5a3c"],
].map((pair) => pair.map((c) => new Color(c)))

/** Where the camera stands for each chapter: turn round the shape, height above it, distance. */
const SHOTS = [
  [0, 0, 44],
  [-0.78, 0.1, 46],
  [0, 0, 44],
  [0, 0.15, 48],
  [0.5, 0.35, 44],
  [0, 0.1, 46],
  [0, 0, 46],
]

/** Flat shapes are only looked at from near the front. */
const FLAT = [1, 0, 1, 1, 0, 1, 1]

/** Thin lines gather many points in one place, so each shape has its own share of the light. */
const LIGHT = [0.7, 1, 0.7, 0.7, 1, 0.55, 0.7]

// ---------- Simulation ----------

const FIELDS = /* glsl */ `
  uniform vec2 uConstants[6];
  uniform float uTime, uZoom;
  // Each equation, scaled and centered to fill a ball about 15 across. field() returns a velocity.
  // The attractors are velocities already; the others pull each point to its place and carry it on.

  vec3 lorenz(vec3 w) {
    vec3 p = vec3(w.x, w.z, w.y) / 0.58 + vec3(0.0, 0.0, 25.0);
    vec3 v = vec3(10.0 * (p.y - p.x), p.x * (uConstants[1].x - p.z) - p.y, p.x * p.y - 2.6667 * p.z);
    return v.xzy * 0.58 * 0.3;
  }
  vec3 aizawa(vec3 w) {
    vec3 p = vec3(w.x, w.z, w.y) / 10.0 + vec3(0.0, 0.0, 0.6);
    float d = uConstants[4].x;
    vec3 v = vec3(
      (p.z - 0.7) * p.x - d * p.y,
      d * p.x + (p.z - 0.7) * p.y,
      0.6 + 0.95 * p.z - p.z * p.z * p.z / 3.0 - dot(p.xy, p.xy) * (1.0 + 0.25 * p.z) + 0.1 * p.z * p.x * p.x * p.x);
    return v.xzy * 10.0 * 1.25;
  }

  vec2 times(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
  // Light running round the level lines of the Mandelbrot set, or of a Julia set.
  vec3 fractal(vec3 w, float own, bool julia) {
    float scale = julia ? 9.5 : 10.5;
    // The Mandelbrot set can be zoomed into, keeping one point of its edge where it is.
    float zoom = julia ? 1.0 : uZoom;
    const vec2 from = vec2(${DIVE.from.join(", ")}), to = vec2(${DIVE.to.join(", ")});
    vec2 at = julia ? w.xy / scale : to + (from - to) / zoom + w.xy / (scale * zoom);
    vec2 c = julia ? uConstants[2] : at;
    vec2 z = julia ? at : vec2(0.0);
    vec2 dz = julia ? vec2(1.0, 0.0) : vec2(0.0);
    bool out_ = false;
    // The deeper the zoom, the longer it takes to tell what is inside.
    int steps = 90 + int(30.0 * log(zoom));
    for (int i = 0; i < steps; i++) {
      dz = 2.0 * times(z, dz) + (julia ? vec2(0.0) : vec2(1.0, 0.0));
      z = times(z, z) + c;
      if (dot(z, z) > 256.0) { out_ = true; break; }
      if (dot(dz, dz) > 1e24) break;
    }
    // Each point keeps to one line, a set distance from the edge.
    float level = floor(pow(own, 1.5) * 14.0); // most of them close in, where the detail is
    float depth = ((6.5 - level) * 0.45 - w.z) * 3.0;
    // Caught inside: head back out.
    if (!out_) return vec3(normalize(w.xy + 0.01) * 14.0, depth);
    float r = length(z), slope = max(length(dz), 1e-6);
    float far = r * log(r) / slope * zoom;
    vec2 n = times(z / r, vec2(dz.x, -dz.y) / slope);
    float goal = 0.0007 * pow(1.55, level);
    vec2 pull = n * clamp(log(goal / max(far, 1e-5)), -1.5, 1.5) * max(far, 0.012) * scale * 5.0;
    vec2 along = vec2(-n.y, n.x) * min(3.0, 0.35 + far * scale * 1.2) * (mod(level, 2.0) * 2.0 - 1.0);
    return vec3(pull + along, depth);
  }
  // Sand on a vibrating square plate, sliding to the lines that stay still.
  vec3 chladni(vec3 w, float own) {
    const float PI = 3.14159265, half_ = 13.0;
    vec2 q = w.xy / half_;
    float n = uConstants[3].x * PI, m = uConstants[3].y * PI;
    float f = cos(n * q.x) * cos(m * q.y) - cos(m * q.x) * cos(n * q.y);
    vec2 g = vec2(
      -n * sin(n * q.x) * cos(m * q.y) + m * sin(m * q.x) * cos(n * q.y),
      -m * cos(n * q.x) * sin(m * q.y) + n * cos(m * q.x) * sin(n * q.y));
    float steep = dot(g, g) + 4.0;
    vec2 v = -g * f / steep * half_ * 5.0;
    v += vec2(-g.y, g.x) / sqrt(steep) * (own - 0.5) * 3.0;
    v -= sign(q) * max(abs(q) - 1.0, 0.0) * half_ * 6.0;
    return vec3(v, (sin(own * 91.0) * 0.25 - w.z) * 3.0);
  }
  // Where the nth seed of a sunflower sits, on a shallow dome that slowly turns.
  vec3 floret(float n) {
    float angle = n * radians(uConstants[5].x) + uTime * 0.06;
    float r = sqrt(n / 700.0);
    return vec3(cos(angle) * r * 14.0, sin(angle) * r * 14.0, (1.0 - r * r) * 6.0 - 3.0);
  }
  vec3 spiral(vec3 w, float own) {
    float n = floor(own * 700.0) + 1.0;
    float spin = fract(own * 700.0) * 6.2831853 + uTime * 1.6;
    float ring = 0.12 + 0.42 * sqrt(n / 700.0);
    vec3 goal = floret(n) + vec3(cos(spin), sin(spin), 0.0) * ring;
    goal.z += sin(sqrt(n) * 0.6 - uTime * 1.5) * 0.7;
    return (goal - w) * 4.0;
  }

  vec3 field(int id, vec3 p, float own) {
    if (id == 1) return lorenz(p);
    if (id == 2) return fractal(p, own, true);
    if (id == 3) return chladni(p, own);
    if (id == 4) return aizawa(p);
    if (id == 5) return spiral(p, own);
    return fractal(p, own, false);
  }
  // A point from which the equation is sure to find its shape.
  vec3 seed(int id, vec3 r) {
    vec3 s = r * 2.0 - 1.0;
    if (id == 1) return s * 9.0;
    if (id == 4) return s * 4.5;
    return vec3(s.x * 16.0, s.y * 14.0, s.z);
  }
`

const SIMULATE = /* glsl */ `
  uniform int uFrom, uTo;
  uniform float uMix, uDt, uPointer, uAlarm, uWave, uGrow;
  uniform vec2 uAnchor, uReach;
  uniform vec3 uEye, uRay;
  ${FIELDS}
  vec3 hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yxz + 33.33);
    return fract((q.xxy + q.yzz) * q.zyx);
  }
  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 at = texture2D(texturePosition, uv);
    vec3 p = at.xyz;
    float life = at.w;
    vec3 own = hash(uv * 917.0);

    // Each point changes systems in its own time, so one shape pours into the other.
    float m = smoothstep(0.0, 1.0, uMix * 1.7 - own.x * 0.7);
    // Zooming carries the points along. Those that leave the screen start again anywhere on it.
    bool zooming = uFrom == 0 && m < 0.5 && uZoom > 1.01;
    if (uFrom == 0 && m < 0.5) p.xy = uAnchor + (p.xy - uAnchor) * uGrow;
    vec3 v = field(uFrom, p, own.y);
    if (m > 0.0) v = mix(v, field(uTo, p, own.y), m);
    float speed = length(v);
    v *= min(1.0, 60.0 / max(speed, 0.001));
    // Torn loose on the way over, and in alarm.
    float wild = sin(m * 3.14159) * (uFrom == 0 ? 3.0 : 14.0) + uAlarm * 3.0;
    v += wild * sin(p.zxy * 0.23 + uTime * vec3(0.7, 0.9, 1.1) + own * 2.0);

    // The pointer stirs.
    vec3 away = p - uEye;
    away -= uRay * dot(away, uRay);
    float d = length(away);
    float near = uPointer * (1.0 - smoothstep(0.0, 7.0, d));
    v += near * near * (cross(uRay, away) * 7.0 + away * 4.0);
    // A ring of force running out from the middle, on each choice.
    float shell = exp(-pow((length(p) - uWave) / 2.0, 2.0));
    v += normalize(p + 0.001) * shell * 16.0;

    p += v * uDt;
    life -= uDt;
    if (life <= 0.0 || dot(p, p) > 1600.0 || p != p || (zooming && any(greaterThan(abs(p.xy), uReach * 1.15)))) {
      vec3 r = hash(uv * 431.0 + fract(uTime) * 71.0);
      p = seed(m > 0.5 ? uTo : uFrom, r);
      if (zooming) p.xy = (r.xz * 2.0 - 1.0) * uReach;
      life = 2.0 + r.y * 9.0;
    }
    gl_FragColor = vec4(p, life);
  }
`

// ---------- Drawing ----------

const VERTEX = /* glsl */ `
  uniform sampler2D tPosition;
  uniform float uSize, uWave, uFade;
  uniform vec3 uCool, uWarm;
  attribute vec2 spot;
  varying vec3 vColor;
  void main() {
    vec4 at = texture2D(tPosition, spot);
    vec4 view = modelViewMatrix * vec4(at.xyz, 1.0);
    gl_Position = projectionMatrix * view;
    float own = fract(spot.x * 317.3 + spot.y * 911.7);
    float r = length(at.xyz);
    float blend = clamp(r / 17.0 + (own - 0.5) * 0.5, 0.0, 1.0);
    vColor = mix(uCool, uWarm, blend);
    // A few burn white.
    vColor = mix(vColor, vec3(1.6), step(0.992, own));
    vColor *= smoothstep(0.0, 1.0, at.w) * (1.0 + 4.0 * exp(-pow((r - uWave) / 1.6, 2.0))) * uFade;
    gl_PointSize = clamp(uSize * (0.6 + own * own * 1.4) / -view.z, 1.0, 9.0);
  }
`
const FRAGMENT = /* glsl */ `
  uniform float uGain;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor * uGain * max(0.0, 1.0 - d * d), 1.0);
  }
`

// ---------- World ----------

type World = {
  chapter: number
  change: number
  dive: number
  zoom: number
  time: number
  alarm: number
  range: number
  armed: boolean
  blast: Vector3 | null
  picks: Picks
  /** Turns with each job, project or skill opened, so each is seen from its own side. */
  turn: number
  wave: number
  speed: number
  /** Each equation's constants, easing toward what the open items ask for. */
  constants: number[][]
  pointer: { x: number; y: number; active: boolean }
}

function useWorld(picks: Picks, alert: boolean, armed: boolean) {
  const world = useRef<World>({ chapter: 0, change: 0, dive: 0, zoom: 1, time: 0, alarm: alert ? 1 : 0, range: 0, armed, blast: null, picks, turn: 0, wave: -20, speed: 0, constants: constants(picks), pointer: { x: 0, y: 0, active: false } })
  useEffect(() => {
    const w = world.current
    if (w.picks !== picks) w.wave = 0
    w.picks = picks
  }, [picks])
  useEffect(() => void (world.current.armed = armed), [armed])
  useEffect(() => {
    const { pointer } = world.current
    let last = window.scrollY
    const scroll = () => {
      world.current.speed = Math.min(1, world.current.speed + Math.abs(window.scrollY - last) / screenHeight())
      last = window.scrollY
      const { chapter, change, dive } = locate(window.scrollY / screenHeight())
      Object.assign(world.current, { chapter, change, dive })
    }
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.y = 1 - (e.clientY / window.innerHeight) * 2
      pointer.active = true
    }
    const gone = () => void (pointer.active = false)
    const up = (e: PointerEvent) => void (e.pointerType !== "mouse" && gone())
    const root = document.documentElement
    scroll()
    window.addEventListener("scroll", scroll, { passive: true })
    window.addEventListener("resize", scroll)
    window.addEventListener("pointermove", move, { passive: true })
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", gone)
    root.addEventListener("pointerleave", gone)
    return () => {
      window.removeEventListener("scroll", scroll)
      window.removeEventListener("resize", scroll)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", gone)
      root.removeEventListener("pointerleave", gone)
    }
  }, [])
  return world
}
type WorldRef = ReturnType<typeof useWorld>

const eye = new Vector3()
const ray = new Vector3()
const right = new Vector3()
const above = new Vector3()
const target = new Vector3()
const marker = new Vector3()

/** Moves the camera, runs the simulation and draws the picture, in that order. */
function Flow({ size, world, alert }: { size: number; world: WorldRef; alert: boolean }) {
  const { gl, scene, camera, size: view, viewport } = useThree()
  const knot = useRef<Group>(null)

  const sim = useMemo(() => {
    const compute = new GPUComputationRenderer(size, size, gl)
    const start = compute.createTexture()
    const data = start.image.data as Float32Array
    for (let i = 0; i < data.length; i += 4) {
      for (const k of [0, 1, 2]) data[i + k] = (Math.random() - 0.5) * [34, 30, 2][k]
      data[i + 3] = Math.random() * 9
    }
    const variable = compute.addVariable("texturePosition", SIMULATE, start)
    compute.setVariableDependencies(variable, [variable])
    Object.assign(variable.material.uniforms, {
      uFrom: { value: 0 }, uTo: { value: 0 }, uMix: { value: 0 }, uDt: { value: 0 }, uTime: { value: 0 },
      uPointer: { value: 0 }, uAlarm: { value: 0 }, uZoom: { value: 1 }, uGrow: { value: 1 }, uReach: { value: new Vector2(40, 22) }, uAnchor: { value: new Vector2((DIVE.to[0] - DIVE.from[0]) * 10.5, (DIVE.to[1] - DIVE.from[1]) * 10.5) }, uWave: { value: -20 }, uEye: { value: new Vector3() }, uRay: { value: new Vector3() }, uConstants: { value: constants({ job: 0, project: 0, skill: null }).flat() },
    })
    const error = compute.init()
    if (error) throw new Error(error)

    const points = new BufferGeometry()
    const spot = new Float32Array(size * size * 2)
    for (let i = 0; i < size * size; i++) spot.set([((i % size) + 0.5) / size, (Math.floor(i / size) + 0.5) / size], i * 2)
    points.setAttribute("spot", new BufferAttribute(spot, 2))
    points.setAttribute("position", new BufferAttribute(new Float32Array(size * size * 3), 3))
    const paint = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      blending: AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        tPosition: { value: null }, uSize: { value: 60 }, uGain: { value: 0.1 }, uWave: { value: -20 }, uFade: { value: 1 },
        uCool: { value: new Color() }, uWarm: { value: new Color() },
      },
    })
    return { compute, variable, points, paint }
  }, [gl, size])
  useEffect(() => () => (sim.compute.dispose(), sim.points.dispose(), sim.paint.dispose()), [sim])

  const post = useMemo(() => {
    const composer = new EffectComposer(gl)
    const trails = new AfterimagePass()
    // Fade steadily to black; the stock pass cuts faint trails off.
    const material = (trails as unknown as { compFsMaterial: ShaderMaterial }).compFsMaterial // missing from its types
    material.fragmentShader = `
      uniform float damp; uniform sampler2D tOld, tNew; varying vec2 vUv;
      void main() { gl_FragColor = max(texture2D(tNew, vUv), max(texture2D(tOld, vUv) * damp - 0.0015, 0.0)); }`
    const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.7, 0.55, 0.25)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(trails)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    return { composer, trails, bloom }
  }, [gl, scene, camera])
  useEffect(() => () => (post.composer.passes.forEach((pass) => pass.dispose()), post.composer.dispose()), [post])
  useEffect(() => {
    post.composer.setPixelRatio(viewport.dpr)
    post.composer.setSize(view.width, view.height)
  }, [post, view, viewport.dpr])

  const now = useRef({ turn: 0.5, height: 0.35, far: 90, roll: 0, x: 0, y: 0 })
  /** The zoom the points were last moved to. */
  const moved = useRef(1)
  /** Whether these points have had their head start. */
  const warmed = useRef<object | null>(null)

  useFrame((_, delta) => {
    const w = world.current
    const dt = Math.min(delta, 1 / 30)
    const ease = (rate: number) => 1 - Math.exp(-rate * dt)
    w.time += dt
    w.alarm = clamp(w.alarm + ((alert ? 1 : -1) * dt) / 1.9, 0, 1)
    w.range = clamp(w.range + ((w.armed ? 1 : -1) * dt) / 1.9, 0, 1)
    w.speed *= Math.exp(-3 * dt)
    if (w.wave > -10) w.wave += dt * 28
    if (w.wave > 45) w.wave = -20
    if (w.range > 0) w.pointer.active = false
    const { chapter, change } = w
    const next = Math.min(chapter + 1, ALERT - 1)
    const surge = Math.sin(change * Math.PI)
    const red = smoothstep(w.alarm, 0, 1)

    // Camera: round the shape, pushed aside to leave room for the text.
    // Out of Home the camera holds still while most of the set is there, so all of it stays in view.
    const home = chapter === 0 && red < 0.5
    // First the set moves to the middle, then the zoom begins: evenly by scale, so that every
    // screen of scrolling goes the same number of times deeper.
    const centred = home ? smoothstep(w.dive, 0, 0.22) : 0
    const dive = home ? clamp((w.dive - 0.18) / 0.82, 0, 1) : 0
    w.zoom = DIVE.depth ** dive
    const f = smoothstep(change, home ? 0.45 : 0.05, 0.95)
    const swoop = home ? 0 : surge
    const [a, b] = [SHOTS[red > 0.5 ? ALERT : chapter], SHOTS[red > 0.5 ? ALERT : next]]
    // Only the section on screen is turned by what is open in it.
    const { job, project, skill } = w.picks
    const here = change < 0.5 ? chapter : next
    const picked = here === 2 ? job * 0.12 : here === 3 ? (skill ? skill.ring * 0.15 : 0) : here === 4 ? project * 0.3 : 0
    w.turn += (picked - w.turn) * ease(2)
    const n = now.current
    n.turn += (lerp(a[0], b[0], f) + swoop * 1.4 - n.turn) * ease(3)
    n.height += (lerp(a[1], b[1], f) - n.height) * ease(3)
    // In close during a change: the camera flies through the middle of it.
    n.far += (lerp(a[2], b[2], f) * (1 - swoop * 0.3) - n.far) * ease(2.5)
    n.roll += (swoop * (chapter % 2 ? 0.35 : -0.35) - n.roll) * ease(3)
    n.x += (w.pointer.x - n.x) * ease(2)
    n.y += (w.pointer.y - n.y) * ease(2)
    const cam = camera as PerspectiveCamera
    const aspect = view.width / view.height
    const side = smoothstep(aspect, 0.8, 1.3)
    const far = n.far * (1 + (1 - side) * 0.55)
    const flat = lerp(FLAT[chapter], FLAT[next], f)
    const turn = n.turn + (w.turn + Math.sin(w.time * 0.16) * 0.4) * (1 - flat * 0.7) + n.x * 0.45
    const height = clamp(n.height + n.y * 0.3, -1.3, 1.3)
    eye.set(Math.sin(turn) * Math.cos(height), Math.sin(height), Math.cos(turn) * Math.cos(height)).multiplyScalar(far)
    right.set(Math.cos(turn), 0, -Math.sin(turn))
    above.crossVectors(eye, right).normalize()
    // With the text gone, the set takes the middle of the screen. (Its own middle is left of zero.)
    const middle = centred * (1 - f)
    target.copy(right).multiplyScalar(-far * 0.21 * side * (1 - middle) - 1.8 * middle * (1 - dive)).addScaledVector(above, -far * 0.17 * (1 - side))
    cam.position.copy(eye)
    cam.lookAt(target)
    cam.rotateZ(n.roll)

    const inRange = smoothstep(w.range, 0.15, 0.95)
    cam.fov = lerp((aspect < 1 ? 58 : 44) + swoop * 14 + w.speed * (home ? 0 : 6), player.fov, inRange)
    cam.position.lerp(player.pos, inRange)
    cam.quaternion.slerp(player.turn, inRange)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()

    constants(w.picks).forEach((pair, i) => pair.forEach((c, k) => (w.constants[i][k] += (c - w.constants[i][k]) * ease(1.5))))

    // Simulation, in two small steps to keep the curves true.
    const u = sim.variable.material.uniforms
    u.uFrom.value = red > 0.5 ? 0 : chapter
    u.uTo.value = red > 0.5 ? 0 : next
    u.uMix.value = red > 0.5 ? 0 : change
    u.uTime.value = w.time
    u.uConstants.value = w.constants.flat()
    u.uZoom.value = w.zoom
    // Half the screen, in the scene's units, with room for the camera moving aside.
    const tall = far * Math.tan(MathUtils.degToRad(cam.fov / 2))
    u.uReach.value.set(tall * aspect + far * 0.21 * side, tall * 1.1)
    u.uAlarm.value = red
    u.uWave.value = w.wave
    u.uPointer.value = w.pointer.active ? 1 : 0
    u.uEye.value.copy(cam.position)
    if (w.pointer.active) u.uRay.value.copy(ray.set(w.pointer.x, w.pointer.y, 0.5).unproject(cam).sub(cam.position).normalize())
    // Run well ahead before the first picture, so the shape is already formed when it appears.
    const head = warmed.current === sim ? 0 : 120
    warmed.current = sim
    const steps = head || (w.range > 0.95 ? 0 : 2)
    for (let i = 0; i < steps; i++) {
      u.uGrow.value = i === 0 ? w.zoom / moved.current : 1
      moved.current = w.zoom
      u.uDt.value = head ? 1 / 30 : (dt / 2) * (1 + surge * 0.6 + red)
      sim.compute.compute()
    }

    const paint = sim.paint.uniforms
    paint.tPosition.value = sim.compute.getCurrentRenderTarget(sim.variable).texture
    const [from, to] = [PALETTES[chapter], PALETTES[next]]
    paint.uCool.value.copy(from[0]).lerpHSL(to[0], f).lerp(PALETTES[ALERT][0], red)
    paint.uWarm.value.copy(from[1]).lerpHSL(to[1], f).lerp(PALETTES[ALERT][1], red)
    paint.uWave.value = w.wave
    paint.uFade.value = 1 - smoothstep(w.range, 0, 0.6)
    paint.uSize.value = (view.height * viewport.dpr) / 11
    // Fewer points burn brighter, so every device gets the same amount of light.
    paint.uGain.value = 0.062 * (512 / size) ** 1.4 * (1 - surge * 0.4) * lerp(LIGHT[chapter], LIGHT[next], f)

    // The knot of amber light that leads to the shooting range.
    const k = knot.current!
    k.visible = chapter === 0 && w.dive < 0.02 && change < 0.05 && red < 0.05 && range.available && w.range === 0
    marker.set(Math.min(0.62, aspect * 0.32), 0.24, -1).normalize() // within view at any shape of window
    k.position.copy(marker.multiplyScalar(20).applyQuaternion(cam.quaternion)).add(cam.position)
    k.rotation.set(w.time * 0.9, w.time * 1.3, 0)
    const button = document.getElementById(TARGET)
    if (button) {
      button.hidden = !k.visible
      marker.copy(k.position).project(cam)
      button.style.width = button.style.height = "56px"
      button.style.transform = `translate(${((marker.x + 1) / 2) * view.width}px, ${((1 - marker.y) / 2) * view.height}px) translate(-50%, -50%)`
    }

    // Longer trails the faster the visitor scrolls. None in the range.
    post.trails.uniforms.damp.value = w.range > 0 ? 0 : Math.pow(0.82 + 0.1 * Math.max(surge * 0.5, w.speed), dt * 60)
    post.bloom.strength = lerp(0.7 - surge * 0.3, 0.28, inRange)
    post.bloom.threshold = lerp(0.25, 1, inRange)
    post.composer.render(delta)
  }, 1) // a positive priority takes over drawing from React Three Fiber

  return (
    <>
      <points key={size} geometry={sim.points} material={sim.paint} frustumCulled={false} />
      <Ribbons count={size < 512 ? 40 : 90} world={world} paint={sim.paint} />
      <group ref={knot} visible={false}>
        <mesh>
          <icosahedronGeometry args={[0.22, 1]} />
          <meshBasicMaterial color={[4, 2.2, 0.5]} />
        </mesh>
        {[0.7, 0.95].map((r, i) => (
          <mesh key={r} rotation-x={i * 1.4}>
            <torusGeometry args={[r, 0.028, 6, 48]} />
            <meshBasicMaterial color={[3, 1.6, 0.35]} />
          </mesh>
        ))}
      </group>
    </>
  )
}

function SlowCheck({ onSlow }: { onSlow: () => void }) {
  const s = useRef({ frames: -120, time: 0 }) // ignore the start, while everything loads
  useFrame((_, delta) => {
    const c = s.current
    if (delta > 0.5) return void (c.frames = c.time = 0)
    if (++c.frames <= 0) return
    c.time += delta
    if (c.frames < 60) return
    if (c.time / c.frames > 0.026) onSlow()
    c.frames = c.time = 0
  })
  return null
}

const NOTHING: Picks = { skill: null, job: 0, project: 0 }

export default function JourneyFlow({ lite, picks = NOTHING, alert = false, armed = false }: { lite: boolean; picks?: Picks; alert?: boolean; armed?: boolean }) {
  const world = useWorld(picks, alert, armed)
  /** Built on the first visit to the range, then kept. */
  const [visited, setVisited] = useState(false)
  if (armed && !visited) setVisited(true)
  /** Times this device has been caught falling behind: each one means fewer points. */
  const [slow, setSlow] = useState(0)
  const size = Math.round((lite ? 220 : 512) * 0.7 ** slow)
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [dead, setDead] = useState(false)

  // Phones take the GPU away from background tabs and usually give it back. If they don't,
  // throw, and scene-host falls back to the basic page instead of leaving a blank screen.
  useEffect(() => {
    if (!canvas) return
    let timer = 0
    const lost = () => {
      clearTimeout(timer)
      timer = window.setTimeout(() => (document.hidden ? lost() : setDead(true)), 3000)
    }
    const restored = () => clearTimeout(timer)
    canvas.addEventListener("webglcontextlost", lost)
    canvas.addEventListener("webglcontextrestored", restored)
    return () => {
      clearTimeout(timer)
      canvas.removeEventListener("webglcontextlost", lost)
      canvas.removeEventListener("webglcontextrestored", restored)
    }
  }, [canvas])
  if (dead) throw new Error("The GPU stopped drawing the 3D scene")

  return (
    <Canvas
      onCreated={({ gl }) => setCanvas(gl.domElement)}
      shadows={!lite}
      dpr={lite || slow > 0 ? 1 : [1, 1.5]}
      camera={{ position: [0, 20, 80], fov: 44, near: 0.5, far: 260 }}
      gl={{ antialias: false, stencil: false, powerPreference: lite ? "low-power" : "high-performance" }}
      style={{ pointerEvents: "none" }}
    >
      <color attach="background" args={[alert ? "#0a0203" : "#04050a"]} />
      <Flow size={size} world={world} alert={alert} />
      {visited && <Arena world={world} lite={lite} />}
      {visited && <Range world={world} />}
      {slow < 3 && <SlowCheck onSlow={() => setSlow((n) => n + 1)} />}
    </Canvas>
  )
}
