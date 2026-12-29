"use client"

// Hexagonal plates that assemble into a different structure for each chapter of the page, and a
// flock that streams through them. Every plate is a damped spring chasing its place in the
// current structure, so changes arrive with weight instead of playing back as an animation.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Environment, Lightformer } from "@react-three/drei"
import {
  Color,
  ConeGeometry,
  type DirectionalLight,
  DynamicDrawUsage,
  type Fog,
  type InstancedMesh,
  MathUtils,
  Matrix4,
  type MeshBasicMaterial,
  Object3D,
  type PerspectiveCamera,
  type PointLight,
  Quaternion,
  Vector3,
} from "three"
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js"
import { Finish } from "@/components/journey-finish"
import { makePlate, makeShadow, makeSteel } from "@/components/journey-plates"
import { serpent, spine, thickness } from "@/components/journey-serpent"
import Range, { ARENA, player } from "@/components/journey-range"
import Road, { flightAt, stream, STATIONS } from "@/components/journey-road"
import { experiences, projects } from "@/lib/content"
import { ALARM_SECONDS, CHAPTERS, locate, type Pick, type Picks, screenHeight, TARGET } from "@/lib/journey"
import { range } from "@/lib/range"

const BACKGROUND = "#0a0c0d"
const AMBER = "#d9a441"
const RED = new Color("#ff2a1a")
const WHITE = new Color("#ffffff")
/** Seconds for the alarm to die down, or start. */
const ALARM_EASE = 1.9
/** Index of the 404 alarm in the lists below, after the six chapters. */
const ALERT = 6
/** And of the shooting range, after that. */
const RANGE = 7
const noise = new ImprovedNoise()
const { lerp, smoothstep, clamp } = MathUtils
const UP = new Vector3(0, 1, 0)

// ---------- Shared state ----------

type World = {
  chapter: number
  sub: number
  change: number
  /** 0 while a chapter holds, up to 1 in the middle of a change. */
  surge: number
  /** How much color and blur a change has built up. Later than surge: the text has to be gone first. */
  heat: number
  /** 1 on the 404 page, easing to 0 as the visitor leaves it. */
  alarm: number
  /** 1 in the shooting range, easing to 0 outside it. */
  range: number
  armed: boolean
  /** Where a stray shot just struck, for the plates around it to feel. */
  blast: Vector3 | null
  /** Seconds of motion so far. Stands still while the visitor has motion paused. */
  time: number
  /** Distance from the camera to what the lens is focused on. */
  focus: number
  paused: boolean
  picks: Picks
  /** The open job and project, easing toward the latest choice. Jobs count on past the last as they go round. */
  job: number
  project: number
  pointer: { x: number; y: number; active: boolean }
}

function useWorld(picks: Picks, alert: boolean, armed: boolean, paused: boolean) {
  const world = useRef<World>({ chapter: 0, alarm: alert ? 1 : 0, range: 0, armed, blast: null, time: 0, focus: 40, paused, sub: 0, change: 0, surge: 0, heat: 0, picks, job: picks.job, project: picks.project, pointer: { x: 0, y: 0, active: false } })
  useEffect(() => void (world.current.picks = picks), [picks])
  useEffect(() => void (world.current.paused = paused), [paused])
  useEffect(() => void (world.current.armed = armed), [armed])
  useEffect(() => {
    const { pointer } = world.current
    const scroll = () => Object.assign(world.current, locate(window.scrollY / screenHeight()))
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

// ---------- Plates ----------

/** Hexagonal grid cells, from the center outward. */
function makeCells(rings: number) {
  const cells: { x: number; y: number; d: number }[] = []
  for (let q = -rings; q <= rings; q++)
    for (let r = Math.max(-rings, -q - rings); r <= Math.min(rings, -q + rings); r++) {
      const x = Math.sqrt(3) * (q + r / 2)
      const y = 1.5 * r
      cells.push({ x, y, d: Math.hypot(x, y) })
    }
  return cells.sort((a, b) => a.d - b.d)
}
type Cell = ReturnType<typeof makeCells>[number]

/** `axis` is the way a plate faces, `along` the direction its corner points. */
type Place = { pos: Vector3; axis: Vector3; along: Vector3; width: number; height: number; glow: number }
const place = (): Place => ({ pos: new Vector3(), axis: new Vector3(), along: new Vector3(), width: 1, height: 1, glow: 0 })

/**
 * Hexagons tile any round form without gaps if each row has the same number of plates and the
 * plates shrink with the radius. A row holds its radius, height, facing (out, up) and plate size.
 */
type Row = { r: number; y: number; out: number; up: number; size: number }
const plateSize = (r: number, count: number) => (2 * Math.PI * r) / (count * Math.sqrt(3))

/** A ball of radius 1, open at the poles. */
function ballRows(count: number, rows: number): Row[] {
  return Array.from({ length: rows }, (_, i) => {
    const u = (i - (rows - 1) / 2) * 1.5 * plateSize(1, count)
    const r = 1 / Math.cosh(u)
    return { r, y: Math.tanh(u), out: r, up: Math.tanh(u), size: plateSize(r, count) }
  })
}

const SPIRE = { down: 13, up: 31 }
/** A long needle, widest near the bottom, as wide as it takes for the rows to reach the tip. */
function spireRows(count: number, rows: number): Row[] {
  const walk = (wide: number) => {
    const radius = (y: number) =>
      wide * (y < 0 ? (1 - (y / SPIRE.down) ** 2) ** 0.8 : Math.max(0, 1 - y / SPIRE.up) ** 0.85) + 0.02
    const out: Row[] = []
    let y = -SPIRE.down * 0.985
    for (let i = 0; i < rows && y < SPIRE.up; i++) {
      const r = radius(y)
      const slope = (radius(Math.min(y + 0.05, SPIRE.up)) - radius(Math.max(y - 0.05, -SPIRE.down))) / 0.1
      const len = Math.hypot(1, slope)
      const size = plateSize(r, count)
      out.push({ r, y, out: 1 / len, up: -slope / len, size })
      y += (1.5 * size) / len
    }
    return { out, y }
  }
  let low = 0.5
  let high = 12
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2
    if (walk(mid).y < SPIRE.up * 0.97) low = mid
    else high = mid
  }
  return walk(low).out
}

const shells = new Map<string, { rows: Row[]; count: number }>()
function shell(kind: "ball" | "spire", n: number) {
  const key = kind + n
  let found = shells.get(key)
  if (!found) {
    const count = Math.round(Math.sqrt(n) * (kind === "ball" ? 1.12 : 0.48))
    const rows = Math.floor(n / count)
    shells.set(key, (found = { count, rows: kind === "ball" ? ballRows(count, rows) : spireRows(count, rows) }))
  }
  return found
}

/** Put plate `i` on a shell `scale` in size. `lift` raises it off the surface, `hinge` swings it open like a blade. */
function onShell(o: Place, s: ReturnType<typeof shell>, i: number, scale: number, spin: number, lift: number, hinge: number) {
  const row = s.rows[Math.floor(i / s.count)]
  if (!row) return void ((o.width = 0.001), o.pos.set(0, 0, 0), o.axis.copy(UP), o.along.set(0, 0, 1)) // a few left over
  const a = (((i % s.count) + (Math.floor(i / s.count) % 2) * 0.5) / s.count) * Math.PI * 2 + spin
  const x = Math.cos(a)
  const z = Math.sin(a)
  o.axis.set(x * row.out, row.up, z * row.out)
  o.along.set(-x * row.up, row.out, -z * row.up)
  o.width = row.size * scale * 0.985
  o.pos.set(x * row.r * scale, row.y * scale, z * row.r * scale).addScaledVector(o.axis, lift + Math.sin(hinge) * o.width * 0.8)
  if (hinge > 0.001) {
    edge.crossVectors(o.along, o.axis).normalize()
    o.axis.applyAxisAngle(edge, hinge)
    o.along.applyAxisAngle(edge, hinge)
  }
}
const edge = new Vector3()
const radial = new Vector3()
const normal = new Vector3()
const FORWARD = new Vector3(0, 0, 1)

/** `unit` is the plate radius that makes the grid 24 across, whatever the plate count. */
type Structure = (o: Place, i: number, n: number, cells: Cell[], unit: number, t: number, at: number, pick: Pick) => void

const JOBS = experiences.length
const PROJECT_STEPS = Math.max(1, projects.length - 1)
/** How far the raised plates swing up or down per project; less in a long list, so jumps across it stay smooth. */
const PROJECT_SWING = Math.min(2.2, 12 / PROJECT_STEPS)

/** The sheet of plates in Projects: how far forward it is at a point. */
const sheet = (x: number, y: number, t: number) =>
  Math.sin(x * 0.085 + y * 0.05 - t * 0.35) * 4 + noise.noise(x * 0.04, y * 0.04, t * 0.08) * 6 - (x * x) * 0.006
/** The spot on the Home sphere where passing plates light up: the way into the shooting range. */
const SPOT = new Vector3(0.3, 0.5, 0.81).setLength(15.4)

const STRUCTURES: Structure[] = [
  // Home: a reactor. A shell of armor split into six petals around a white-hot core, turning against each other.
  (o, i, n, _cells, _unit, t) => {
    const outer = Math.floor(n * 0.76)
    const beacon = n - 1 - i
    if (range.available && beacon < 7) {
      // A small cluster that holds the spot, whatever the shell is doing: the way into the shooting range.
      const wide = 0.9 * Math.sqrt(975 / n) ** 0.5
      const turn = (beacon * Math.PI) / 3
      o.axis.copy(SPOT).normalize()
      o.along.crossVectors(UP, o.axis).normalize()
      radial.crossVectors(o.axis, o.along)
      o.pos.copy(SPOT).addScaledVector(o.axis, 1.6)
      if (beacon > 0) o.pos.addScaledVector(o.along, Math.cos(turn) * wide * 1.8).addScaledVector(radial, Math.sin(turn) * wide * 1.8)
      o.width = wide
      o.height = 0.5
      o.glow = 2.2
      return
    }
    if (i >= outer) {
      const core = shell("ball", n - outer)
      onShell(o, core, i - outer, 8.5, -t * 0.3, 0, 0.1 + 0.1 * Math.sin(t * 0.9))
      o.height = 1.1
      o.glow = 1.7 + 1.4 * Math.max(0, noise.noise(i * 0.31, t * 0.5, 0))
      return
    }
    const s = shell("ball", outer)
    const row = s.rows[Math.floor(i / s.count)]
    const column = (i % s.count) / s.count
    const a = column * Math.PI * 2
    const r = row?.r ?? 0
    const wave = noise.noise(Math.cos(a) * r * 1.3 + 5, (row?.y ?? 0) * 1.3 - t * 0.13, Math.sin(a) * r * 1.3)
    const open = smoothstep(wave, 0.08, 0.42)
    onShell(o, s, i, 15, t * 0.06, open * 3.2, open * 0.95)
    // Draw each petal's plates toward its middle, leaving slits to see the core through.
    const squeeze = (column - (Math.floor(column * 6) + 0.5) / 6) * Math.PI * 2 * 0.45
    for (const v of [o.pos, o.axis, o.along]) v.applyAxisAngle(UP, squeeze).applyAxisAngle(FORWARD, -0.42)
    o.width *= 0.78
    o.height = 1.3
    o.glow = open * 0.8
  },
  // About: the armor turned inside out into a vortex, with five spiral blades, and the camera goes through.
  (o, i, n, _cells, _unit, t) => {
    const count = Math.round(Math.sqrt(n) * 0.75)
    const row = Math.floor(i / count)
    const size = plateSize(16, count)
    const z = 62 - row * size * 1.5
    const around = (((i % count) + (row % 2) * 0.5) / count) * Math.PI * 2
    const a = around + z * 0.035 + t * 0.09
    const blade = Math.max(0, Math.cos(around * 5 - z * 0.06)) ** 6
    const wave = smoothstep(noise.noise(Math.cos(a) * 1.1, Math.sin(a) * 1.1, z * 0.045 + t * 0.16), 0.05, 0.5)
    o.axis.set(-Math.cos(a), -Math.sin(a), 0)
    o.along.set(0, 0, 1)
    o.pos.set(Math.cos(a), Math.sin(a), 0).multiplyScalar(16.5 - wave * 2.5 - blade * 3).setZ(z)
    o.width = size * 0.97
    o.height = 0.8 + blade * 5 + wave * 1.5
    o.glow = blade > 0.8 ? 0.85 : wave > 0.75 ? (wave - 0.75) * 4 : 0
  },
  // Experience: a twisting finned tower per job, on a carousel. The open one comes to the front and unfolds.
  (o, i, n, _cells, _unit, t, at) => {
    const k = i % JOBS
    const s = shell("spire", Math.floor(n / JOBS))
    const round = ((k - at) * Math.PI * 2) / JOBS
    const up = smoothstep(Math.cos(round), 0.2, 0.95)
    const index = Math.floor(i / JOBS)
    const row = s.rows[Math.floor(index / s.count)]
    const around = ((index % s.count) / s.count) * Math.PI * 2
    const pulse = Math.max(0, Math.sin((row?.y ?? 0) * 0.2 - t * 0.7 + around)) ** 3
    const open = up * pulse
    const fin = Math.max(0, Math.cos(around * 3)) ** 4
    const twist = (row?.y ?? 0) * 0.2 + t * 0.09 * (k % 2 ? -1 : 1)
    onShell(o, s, index, 1, twist, open * 0.9 + fin * (row?.r ?? 0) * 1.8, open * 0.75 + fin * 0.5)
    o.pos.x += 13 + Math.sin(round) * 17
    o.pos.y += -5 - (1 - up) * 5
    o.pos.z += (Math.cos(round) - 1) * 18
    o.height = Math.min(1.1, o.width * 0.9)
    o.glow = Math.max(open, fin > 0.9 ? up * 0.6 : 0)
  },
  // Skills: a twisted band per category around a core, like a gyroscope of Möbius strips. Each skill owns an arc.
  (o, i, n, _cells, _unit, t, _at, pick) => {
    const core = Math.floor(n * 0.16)
    if (i < core) {
      onShell(o, shell("ball", core), i, 4.4, -t * 0.25, 0, 0.12 + 0.12 * Math.sin(t * 0.8))
      o.height = 0.8
      o.glow = 0.9
      return
    }
    const k = (i - core) % 4
    const each = Math.floor((n - core) / 4)
    const index = Math.floor((i - core) / 4)
    const count = Math.floor(each / 3)
    const lane = Math.floor(index / count)
    if (lane > 2) return void onShell(o, shell("ball", core), n, 1, 0, 0, 0)
    const radius = 8.6 + k * 4.1
    const size = plateSize(radius, count)
    const along = ((index % count) + (lane % 2) * 0.5) / count
    const a = along * Math.PI * 2 + t * (0.17 - k * 0.03) * (k % 2 ? -1 : 1)
    const tilt = [0.45, -0.7, 1.2, -0.3][k] + Math.sin(t * 0.1 + k) * 0.12
    const x = Math.cos(a)
    const z = Math.sin(a)
    const on = pick?.ring === k && Math.floor((along % 1) * pick.count) === pick.item
    // Three half turns on the way round.
    const half = along * Math.PI * 3
    radial.set(x, z * Math.sin(tilt), z * Math.cos(tilt))
    normal.set(0, Math.cos(tilt), -Math.sin(tilt))
    o.axis.copy(radial).multiplyScalar(Math.cos(half)).addScaledVector(normal, -Math.sin(half))
    o.along.copy(normal).multiplyScalar(Math.cos(half)).addScaledVector(radial, Math.sin(half))
    o.pos.copy(radial).multiplyScalar(radius + (on ? 1.3 : 0)).addScaledVector(o.along, (lane - 1) * size * 1.55)
    o.width = size * 0.985
    o.height = 0.45
    o.glow = on ? 1.9 : 0
  },
  // Projects: a city of columns rising and falling toward the camera. The ones at the open project thrust out.
  (o, i, _n, cells, unit, t, at) => {
    const u = unit * 1.4
    const x = cells[i].x * u
    const y = cells[i].y * u
    const d = Math.hypot(x - lerp(5, 19, at / PROJECT_STEPS), y - Math.cos(at * PROJECT_SWING) * 8)
    const near = 1 - smoothstep(d, 3.5, 6)
    const z = sheet(x, y, t)
    const rise = Math.max(0, noise.noise(x * 0.11 + 9, y * 0.11, t * 0.14) + 0.25)
    o.height = 1 + rise * rise * 16 + near * 7 + Math.max(0, Math.sin(d * 0.6 - t * 1.4)) * Math.exp(-d * 0.09) * 2
    o.axis.set((z - sheet(x + 1, y, t)) * 0.6, (z - sheet(x, y + 1, t)) * 0.6, 1).normalize()
    o.along.set(0, 1, 0)
    o.pos.set(x, y, z - 8).addScaledVector(o.axis, o.height / 2)
    o.width = u * 0.95
    o.glow = near * 0.9
  },
  // Contact: an ouroboros, the loop closed.
  (o, i, n, _cells, _unit, t) => serpent(o, i, n, t),
  // 404: the sphere in alarm. Shockwaves run down it, blowing plates open, and some are thrown clear.
  (o, i, n, _cells, _unit, t) => {
    const s = shell("ball", n)
    const row = s.rows[Math.floor(i / s.count)]
    const beat = (t / ALARM_SECONDS) % 1
    const wave = Math.exp(-((((row?.y ?? 0) - 1.2 + beat * 2.8) / 0.3) ** 2))
    const thrown = noise.noise(i * 0.73, Math.floor(t * 1.6) * 1.37, 0.5) > 0.38 ? 1 : 0
    onShell(o, s, i, 14, t * 0.55, wave * 5 + thrown * 9, 0.2 + wave * 1.1 + thrown * 0.8)
    for (const v of [o.pos, o.axis, o.along]) v.applyAxisAngle(FORWARD, -0.42)
    o.height = 0.4
    o.glow = 0.5 + wave * 1.3 + thrown
  },
  // The shooting range: a floor that curves up into a wall all the way round.
  (o, i, _n, cells, unit, t) => {
    const u = unit * 2.2
    const x = cells[i].x * u
    const z = cells[i].y * u
    const d = Math.hypot(x, z)
    const bend = Math.max(0, d - ARENA.flat) / ARENA.bend
    const out = bend > 0 ? ARENA.flat + Math.sin(bend) * ARENA.bend : d
    const squeeze = d > 0 ? out / d : 1
    o.pos.set(x * squeeze, ARENA.floor + (1 - Math.cos(bend)) * ARENA.bend, z * squeeze)
    o.axis.copy(UP)
    o.along.copy(FORWARD)
    if (bend > 0) {
      edge.set(z / d, 0, -x / d)
      o.axis.applyAxisAngle(edge, -bend)
      o.along.applyAxisAngle(edge, -bend)
    }
    o.width = u * 0.985 * (1 + squeeze) * 0.5
    o.height = 0.6
    o.pos.addScaledVector(o.axis, -o.height / 2)
    // A lit line where the floor ends, and a slow wave climbing the wall.
    const line = 1 - smoothstep(Math.abs(d - ARENA.flat), u * 0.5, u * 0.9)
    const climb = bend > 0 ? Math.max(0, Math.sin(bend * 5 - t * 0.6)) ** 6 : 0
    o.glow = Math.max(line * 0.8, climb * 0.6)
  },
]

const opened = (w: World, chapter: number) => (CHAPTERS[chapter].id === "experience" ? w.job : w.project)

const matrix = new Matrix4()
const size = new Vector3()
const turn = new Quaternion()
const tumble = new Quaternion()
const ray = new Vector3()
const away = new Vector3()
const side = new Vector3()
const tint = new Color()

function Plates({ rings, world }: { rings: number; world: WorldRef }) {
  const mesh = useRef<InstancedMesh>(null)

  const sim = useMemo(() => {
    const cells = makeCells(rings)
    const n = cells.length
    const from = place()
    const to = place()
    const plates = cells.map((c, i) => {
      STRUCTURES[0](from, i, n, cells, 24 / (Math.sqrt(3) * rings), 0, 0, null)
      const random = (k: number) => {
        const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
        return v - Math.floor(v)
      }
      const dir = new Vector3(random(1) - 0.5, random(2) - 0.5, random(3) - 0.5).normalize()
      return {
        // Start scattered, so the first thing anyone sees is it assembling.
        pos: from.pos.clone().addScaledVector(dir, 50 + random(4) * 40),
        vel: new Vector3(),
        rot: new Quaternion().setFromAxisAngle(dir, random(5) * 5),
        width: 0.01,
        height: 0.01,
        glow: 0,
        dir,
        delay: clamp(c.d / (rings * 1.8), 0, 1) * 0.6 + random(6) * 0.4,
        stiff: 14 + random(7) * 16,
        shade: 0.6 + random(8) * 0.4,
        slant: [(random(9) - 0.5) * 0.3, (random(10) - 0.5) * 0.3],
      }
    })
    return { cells, n, plates, from, to, unit: 24 / (Math.sqrt(3) * rings), placed: false }
  }, [rings])

  const plate = useMemo(() => makePlate(sim.n), [sim])
  const { steel, glow } = useMemo(makeSteel, [])
  const shadow = useMemo(makeShadow, [])
  useEffect(() => () => plate.dispose(), [plate])
  useEffect(() => () => (steel.dispose(), shadow.dispose()), [steel, shadow])

  useLayoutEffect(() => {
    sim.plates.forEach((p, i) => {
      mesh.current!.setColorAt(i, tint.set("#a9b1b3").multiplyScalar(p.shade))
      plate.attributes.plate.setXY(i, p.slant[0], p.slant[1])
    })
  }, [sim, plate])

  /**
   * Move `from` a fraction `f` of the way to `to`, by way of a burst. Returns how burst apart it is.
   * Between two stations the burst is gathered into a river above the road.
   */
  const cross = (p: (typeof sim.plates)[number], f: number, t: number, travels = false) => {
    const { from, to } = sim
    from.pos.lerp(to.pos, f)
    from.axis.lerp(to.axis, f)
    if (from.axis.lengthSq() < 0.01) from.axis.copy(p.dir)
    from.axis.normalize()
    from.along.lerp(to.along, f)
    from.width = lerp(from.width, to.width, f)
    from.height = lerp(from.height, to.height, f)
    from.glow = lerp(from.glow, to.glow, f)
    // Thrown outward and caught by a turbulent current on the way over.
    const burst = Math.sin(f * Math.PI)
    const e = burst * (travels ? 5 : 24)
    const q = from.pos
    q.x += (p.dir.x + noise.noise(q.y * 0.04, q.z * 0.04, t * 0.2) * 1.6) * e
    q.y += (p.dir.y + noise.noise(q.z * 0.04, q.x * 0.04, t * 0.2 + 7) * 1.6) * e
    q.z += (p.dir.z + noise.noise(q.x * 0.04, q.y * 0.04, t * 0.2 + 13) * 1.6) * e
    if (travels) stream(q, p.dir, burst)
    return burst
  }

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 1 / 30)
    const t = world.current.time
    const { heat } = world.current
    glow.value.setRGB(1, 0.5, 0.1).lerp(HUES[world.current.chapter][0], heat).lerp(ALARM_GLOW, world.current.alarm)
    steel.color.lerpColors(WHITE, RED, world.current.alarm * 0.85)
    const { cells, n, plates, from, to, unit } = sim
    const w = world.current
    const ease = (rate: number) => 1 - Math.exp(-rate * dt)
    const soft = ease(5)
    const { pointer } = w
    if (pointer.active) ray.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize()

    // They start scattered around wherever the visitor is, which /#projects puts down the road.
    if (!sim.placed) {
      sim.placed = true
      for (const p of plates) p.pos.add(STATIONS[w.chapter])
    }
    const travels = w.change > 0 && !STATIONS[w.chapter].equals(STATIONS[w.chapter + 1])

    for (let i = 0; i < n; i++) {
      const p = plates[i]
      STRUCTURES[w.chapter](from, i, n, cells, unit, t, opened(w, w.chapter), w.picks.skill)
      from.pos.add(STATIONS[w.chapter])
      let burst = 0
      if (w.change > 0) {
        // Each plate leaves in its own time, so the change sweeps through the structure.
        STRUCTURES[w.chapter + 1](to, i, n, cells, unit, t, opened(w, w.chapter + 1), w.picks.skill)
        to.pos.add(STATIONS[w.chapter + 1])
        // On a flight the plates run ahead of the camera, so they are built when it gets there.
        const f = travels ? w.change * 1.8 - p.delay * 0.8 : w.change * 1.7 - p.delay * 0.7
        burst = cross(p, smoothstep(f, 0, 1), t, travels)
      }
      if (w.alarm > 0) {
        STRUCTURES[ALERT](to, i, n, cells, unit, t, 0, null)
        burst = Math.max(burst, cross(p, smoothstep(w.alarm * 1.7 - p.delay * 0.7, 0, 1), t))
      }
      if (w.range > 0) {
        STRUCTURES[RANGE](to, i, n, cells, unit, t, 0, null)
        burst = Math.max(burst, cross(p, smoothstep(w.range * 1.7 - p.delay * 0.7, 0, 1), t))
      }
      if (w.blast) {
        const d = away.subVectors(p.pos, w.blast).length()
        if (d < 5) p.vel.addScaledVector(from.axis, -(1 - d / 5) * 22)
      }

      const damp = 2 * Math.sqrt(p.stiff) * 0.78 // slightly under critical: a hint of overshoot
      p.vel.x += ((from.pos.x - p.pos.x) * p.stiff - p.vel.x * damp) * dt
      p.vel.y += ((from.pos.y - p.pos.y) * p.stiff - p.vel.y * damp) * dt
      p.vel.z += ((from.pos.z - p.pos.z) * p.stiff - p.vel.z * damp) * dt

      // Plates back away from the pointer.
      let touch = 0
      if (pointer.active) {
        away.subVectors(p.pos, camera.position)
        const along = away.dot(ray)
        away.addScaledVector(ray, -along)
        const d = away.length()
        const reach = 2 + along * 0.11
        if (along > 0 && d < reach) {
          touch = 1 - d / reach
          p.vel.addScaledVector(away, (touch * 120 * dt) / (d + 0.5))
          p.vel.addScaledVector(ray, touch * 70 * dt)
        }
      }
      p.pos.addScaledVector(p.vel, dt)

      // Square the plate up to the way it faces and the way its corner points.
      side.crossVectors(from.axis, from.along)
      if (side.lengthSq() < 0.001) side.crossVectors(from.axis, p.dir)
      side.normalize()
      turn.setFromRotationMatrix(matrix.makeBasis(side, from.axis, from.along.crossVectors(side, from.axis)))
      if (burst > 0.01) turn.multiply(tumble.setFromAxisAngle(p.dir, burst * 3.2))
      p.rot.slerp(turn, soft)
      p.width += (from.width - p.width) * soft
      p.height += (from.height - p.height) * soft
      p.glow += (Math.max(from.glow, touch * 0.5, burst > 0.9 && i % 11 === 0 ? 0.9 : 0, i % 4 === 0 ? burst * heat * 1.7 : 0) - p.glow) * ease(3)

      matrix.compose(p.pos, p.rot, size.set(p.width, p.height, p.width))
      matrix.toArray(mesh.current!.instanceMatrix.array, i * 16)
      plate.attributes.plate.setZ(i, p.glow)
    }
    w.blast = null
    mesh.current!.instanceMatrix.needsUpdate = true
    plate.attributes.plate.needsUpdate = true
  })

  return (
    <instancedMesh key={sim.n} ref={mesh} args={[plate, steel, sim.n]} customDepthMaterial={shadow} castShadow receiveShadow frustumCulled={false} />
  )
}

// ---------- Camera and light ----------

type Shot = { pos: Vector3; look: Vector3 }
const shot = (): Shot => ({ pos: new Vector3(), look: new Vector3() })

/** `side` shifts the subject right to leave room for text; 0 on tall screens, where it goes up. */
const SHOTS: ((o: Shot, sub: number, side: number) => void)[] = [
  (o, _s, side) => (o.pos.set(-4 * side, 17, 48), o.look.set(-11 * side, -8 * (1 - side), 0)),
  (o, s, side) => (o.pos.set(0, 0, 50 - s * 45), o.look.set(-7 * side, 0, -40 - s * 45)),
  (o, s, side) => {
    o.pos.set(-9 * side + 13 * (1 - side) + s * 5, 7 - s * 3, 50)
    o.look.set(1 * side + 13 * (1 - side), -1 - 8 * (1 - side), 0)
  },
  (o, s, side) => (o.pos.set(-6 * side + s * 8, 10 - s * 6, 60), o.look.set(-14 * side, -11 * (1 - side), 0)),
  (o, s, side) => (o.pos.set(-16 * side + s * 10, -6 + s * 10, 46), o.look.set(-4 * side, -6 * (1 - side), 0)),
  (o, _s, side) => (o.pos.set(-4 * side, 3, 66 + 26 * (1 - side)), o.look.set(-13 * side, -8 * (1 - side), 0)),
  (o, _s, side) => (o.pos.set(-4 * side, 9, 48), o.look.set(-12 * side, -9 * (1 - side), 0)),
]
/** What the lens focuses on in each chapter, from its station. */
const FOCUS = [[2, 3, 13], [8, -6, -5], [13, -3, 7], [0, 0, 8], [9, 0, 5], [0, 0, 4], [0, 0, 12]].map(([x, y, z]) => new Vector3(x, y, z))
const LIGHTS = [[-14, 22, -8], [4, 8, 30], [-22, 16, 14], [-18, 14, 10], [-26, 12, 9], [-18, 20, 22], [-14, 22, 8]]

/** The colors each change passes through: a hot one and a cold one. Sections themselves stay steel. */
const HUES = [
  ["#d9a441", "#8fa3ad"],
  ["#ff5a1f", "#12c2b8"],
  ["#ffb13d", "#2a5cff"],
  ["#ff4a2a", "#16b8c9"],
  ["#ffa040", "#3d6bff"],
  ["#ffa040", "#3d6bff"],
].map((pair) => pair.map((c) => new Color(c)))
const ALARM_GLOW = new Color().setRGB(1, 0.06, 0.03)

const a = shot()
const b = shot()
const look = new Vector3()
const subject = new Vector3()
const sun = new Vector3()
const CENTER = new Vector3(0, -4, 0)
const OVERHEAD = new Vector3(14, 26, 12)
const CALM = new Color(BACKGROUND)
const haze = new Color()
const ALARMED = new Color("#0a0203")
const DAY = new Color("#e9eff2")
const CORE = new Color("#ffa53a")
const EMBER = new Color("#ff6a55")

function Director({ world, lite, alert }: { world: WorldRef; lite: boolean; alert: boolean }) {
  const light = useRef<DirectionalLight>(null)
  const lamp = useRef<PointLight>(null)
  const hot = useRef<PointLight>(null)
  const cold = useRef<PointLight>(null)
  const now = useRef<Shot | null>(null)
  const sway = useRef({ x: 0, y: 0, roll: 0 })

  useFrame(({ camera: cam, size: view, scene }, delta) => {
    const camera = cam as PerspectiveCamera
    const dt = Math.min(delta, 0.05)
    const w = world.current
    if (!w.paused) w.time += dt
    const aspect = view.width / view.height
    const side = smoothstep(aspect, 0.8, 1.3)
    w.surge = Math.sin(w.change * Math.PI)
    w.range = clamp(w.range + ((w.armed ? 1 : -1) * dt) / ALARM_EASE, 0, 1)
    const calm = w.chapter === 0 ? 0.45 : 1 // the flight stays sharp enough to see the road
    w.heat = smoothstep(Math.max(w.surge * calm, Math.sin(w.range * Math.PI)), 0.4 * calm, 1)
    // The pointer belongs to the player in there.
    if (w.range > 0) w.pointer.active = false
    const settle = 1 - Math.exp(-4 * dt)
    // Go round whichever way is shorter.
    w.job += (MathUtils.euclideanModulo(w.picks.job - w.job + JOBS / 2, JOBS) - JOBS / 2) * settle
    w.project += (w.picks.project - w.project) * settle

    w.alarm = clamp(w.alarm + ((alert ? 1 : -1) * dt) / ALARM_EASE, 0, 1)
    const red = smoothstep(w.alarm, 0, 1)

    SHOTS[w.chapter](a, w.sub, side)
    a.pos.add(STATIONS[w.chapter])
    a.look.add(STATIONS[w.chapter])
    let lx = LIGHTS[w.chapter]
    if (w.change > 0) {
      const travels = !STATIONS[w.chapter].equals(STATIONS[w.chapter + 1])
      const f = travels ? flightAt(w.change) : smoothstep(w.change, 0.1, 0.95)
      SHOTS[w.chapter + 1](b, 0, side)
      b.pos.add(STATIONS[w.chapter + 1])
      b.look.add(STATIONS[w.chapter + 1])
      a.pos.lerp(b.pos, f)
      a.look.lerp(b.look, f)
      const next = LIGHTS[w.chapter + 1]
      lx = lx.map((v, i) => lerp(v, next[i], f))
      // Arc through the debris rather than cutting straight across.
      a.pos.x += w.surge * (w.chapter % 2 ? -13 : 13)
      a.pos.z -= w.surge * 9
      // High over the river of plates, looking down the road.
      if (travels) {
        a.pos.x += w.surge * 10
        a.pos.y += w.surge * 7
        a.look.y -= w.surge * 9
      }
    }
    if (red > 0) {
      SHOTS[ALERT](b, 0, side)
      a.pos.lerp(b.pos, red)
      a.look.lerp(b.look, red)
      lx = lx.map((v, i) => lerp(v, LIGHTS[ALERT][i], red))
      // Pull back while it rebuilds itself.
      a.pos.z += Math.sin(red * Math.PI) * 14
    }
    const [warm, cool] = HUES[w.chapter]
    ;(scene.background as Color).copy(CALM).lerp(haze.copy(cool).multiplyScalar(0.012), w.heat).lerp(ALARMED, red)
    // One to each side of the debris, trading places as it goes by.
    const swing = w.change * Math.PI
    hot.current!.color.copy(warm)
    cold.current!.color.copy(cool)
    hot.current!.intensity = w.heat * 4200
    cold.current!.intensity = w.heat * 7000
    hot.current!.position.set(Math.cos(swing) * 24, 10, 12)
    cold.current!.position.set(-Math.cos(swing) * 24, -8, 4)
    ;(scene.fog as Fog).color.copy(scene.background as Color)
    light.current!.color.lerpColors(DAY, EMBER, red)
    // The studio lights go down, so the plates are dark shapes edged in color.
    light.current!.intensity = lerp(lerp(lerp(4.5, 0.5, w.heat), 2, red), 2.4, smoothstep(w.range, 0.6, 1))
    scene.environmentIntensity = 1 - w.heat * 0.8
    lamp.current!.color.lerpColors(DAY, RED, red)
    now.current ??= { pos: a.pos.clone().add(look.set(0, 8, 26)), look: a.look.clone() }
    const k = 1 - Math.exp(-3.2 * dt)
    now.current.pos.lerp(a.pos, k)
    now.current.look.lerp(a.look, k)

    subject.copy(FOCUS[w.chapter]).add(STATIONS[w.chapter])
    if (w.change > 0) subject.lerp(look.copy(FOCUS[w.chapter + 1]).add(STATIONS[w.chapter + 1]), w.change)
    subject.lerp(FOCUS[ALERT], red)
    w.focus = lerp(w.focus, camera.position.distanceTo(subject), k)

    const s = sway.current
    s.x += (w.pointer.x * 2 - s.x) * (1 - Math.exp(-1.8 * dt))
    s.y += (w.pointer.y * 1.2 - s.y) * (1 - Math.exp(-1.8 * dt))
    s.roll += (w.surge * (w.chapter % 2 ? 0.16 : -0.16) - s.roll) * k
    camera.position.copy(now.current.pos)
    camera.position.x += s.x
    camera.position.y += s.y
    camera.lookAt(now.current.look)
    camera.rotateZ(s.roll)

    const inRange = smoothstep(w.range, 0.15, 0.95)
    const fov = lerp((aspect < 1 ? 62 : 42) + w.surge * 16, player.fov, inRange)
    camera.fov += (fov - camera.fov) * lerp(k, 1, inRange)
    camera.position.lerp(player.pos, inRange)
    camera.quaternion.slerp(player.turn, inRange)
    camera.updateProjectionMatrix()
    // Keep the light, and the area it casts shadows over, around what the camera is looking at.
    const l = light.current!
    look.subVectors(now.current.look, camera.position).setLength(46).add(camera.position)
    look.lerp(CENTER, inRange) // the arena is lit from one place, wherever the player looks
    l.target.position.copy(look)
    l.target.updateMatrixWorld()
    // The passage has no light of its own, so one travels ahead of the camera.
    const inside = w.chapter === 1 ? 1 - w.change : w.chapter === 0 ? w.change : 0
    lamp.current!.intensity = inside * 1400
    lamp.current!.position.subVectors(now.current.look, camera.position).setLength(26).add(camera.position)
    // The core of the reactor lights the insides of its shell.
    const core = w.chapter === 0 ? Math.max(0, 1 - w.change * 4) * (1 - red) : 0
    if (core > 0) {
      lamp.current!.color.copy(CORE)
      lamp.current!.position.set(0, 0, 0)
      lamp.current!.intensity = core * 260
    }
    if (inRange > 0) {
      lamp.current!.position.set(0, 13, 0)
      lamp.current!.intensity = inRange * 800
    }
    if (red > 0) {
      // A beacon sweeping round the sphere, and a jolt on every beat.
      const t = w.time
      const turn = (t / ALARM_SECONDS) * Math.PI
      lamp.current!.position.set(Math.cos(turn) * 27, 6, Math.sin(turn) * 27)
      lamp.current!.intensity = 9000 * red
      const jolt = Math.exp(-((t / ALARM_SECONDS) % 1) * 6) * red
      camera.position.x += noise.noise(t * 9, 0, 0) * jolt * 1.4
      camera.position.y += noise.noise(0, t * 9, 0) * jolt * 1.4
      camera.rotateZ(noise.noise(0, 0, t * 7) * jolt * 0.05)
    }
    sun.set(lx[0], lx[1], lx[2]).lerp(OVERHEAD, inRange)
    l.position.copy(sun).setLength(60).add(look)

    // Keep the button for the shooting range over its plate.
    const target = document.getElementById(TARGET)
    if (target) {
      target.hidden = w.chapter !== 0 || w.change > 0.05 || red > 0.05
      camera.updateMatrixWorld()
      const reach = (3 / camera.position.distanceTo(SPOT) / Math.tan((camera.fov * Math.PI) / 360)) * (view.height / 2)
      look.copy(SPOT).project(camera)
      target.style.width = target.style.height = `${Math.max(44, reach * 2)}px`
      target.style.transform = `translate(${((look.x + 1) / 2) * view.width}px, ${((1 - look.y) / 2) * view.height}px) translate(-50%, -50%)`
    }
  }, -1) // before the plates and flock, which read the camera

  return (
    <>
      <pointLight ref={lamp} intensity={0} />
      <pointLight ref={hot} intensity={0} />
      <pointLight ref={cold} intensity={0} />
      <directionalLight ref={light} intensity={4.5} castShadow={!lite} shadow-mapSize={[2048, 2048]} shadow-bias={-0.002}>
        <orthographicCamera attach="shadow-camera" args={[-42, 42, 42, -42, 1, 130]} />
      </directionalLight>
    </>
  )
}

// ---------- Flock ----------

const NEAR = 3.6 // how far a boid sees
const PERSONAL = 1.2 // how close is too close
const MAX_NEIGHBORS = 14
const CRUISE = 7
const BOX = [46, 28, 32] // half the size of the space the flock lives in, ahead of the camera

const sliver = new ConeGeometry(0.035, 0.8, 3).rotateX(Math.PI / 2)
const dummy = new Object3D()
const ahead = new Vector3()
const center = new Vector3()

function Flock({ count, world }: { count: number; world: WorldRef }) {
  const mesh = useRef<InstancedMesh>(null)
  const paint = useRef<MeshBasicMaterial>(null)
  const sim = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      for (const k of [0, 1, 2]) pos[i * 3 + k] = (Math.random() * 2 - 1) * BOX[k]
      vel[i * 3] = CRUISE
    }
    return { pos, vel, next: new Int32Array(count), cells: new Map<number, number>() }
  }, [count])

  useLayoutEffect(() => {
    const c = new Color()
    for (let i = 0; i < count; i++)
      mesh.current!.setColorAt(i, i % 40 === 0 ? c.set(AMBER) : c.set("#cfd6c8").multiplyScalar(0.25 + Math.random() ** 2 * 0.6))
    mesh.current!.instanceColor!.needsUpdate = true
  }, [count])

  useFrame(({ camera }, delta) => {
    const dt = world.current.paused ? 0 : Math.min(delta, 1 / 30)
    const t = world.current.time
    mesh.current!.visible = world.current.range < 0.9
    if (!mesh.current!.visible) return
    const { pos, vel, next, cells } = sim
    const { chapter, change, surge, heat, pointer, alarm } = world.current
    // One in three follows once the serpent is there.
    const contact = CHAPTERS.length - 1
    const follow = (chapter === contact ? 1 : chapter === contact - 1 ? smoothstep(change, 0.4, 1) : 0) * (1 - alarm)
    paint.current!.color.copy(WHITE).lerp(tint.copy(HUES[chapter][1]).multiplyScalar(2.5), heat).lerp(RED, alarm)
    const cruise = CRUISE * (1 + Math.max(alarm * 1.6, surge * 3.5))
    camera.getWorldDirection(center).multiplyScalar(36).add(camera.position)
    const mid = [center.x, center.y, center.z]
    if (pointer.active) ray.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize()

    // Bucket boids into a grid so each one only looks at those nearby.
    const key = (x: number, y: number, z: number) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512)
    cells.clear()
    for (let i = 0; i < count; i++) {
      const k = key(Math.floor(pos[i * 3] / NEAR), Math.floor(pos[i * 3 + 1] / NEAR), Math.floor(pos[i * 3 + 2] / NEAR))
      next[i] = cells.get(k) ?? -1
      cells.set(k, i)
    }

    for (let i = 0; i < count; i++) {
      const o = i * 3
      const x = pos[o]
      const y = pos[o + 1]
      const z = pos[o + 2]
      let n = 0
      let sx = 0, sy = 0, sz = 0 // separation
      let vx = 0, vy = 0, vz = 0 // alignment
      let cx = 0, cy = 0, cz = 0 // cohesion
      const gx = Math.floor(x / NEAR)
      const gy = Math.floor(y / NEAR)
      const gz = Math.floor(z / NEAR)
      search: for (let p = -1; p <= 1; p++)
        for (let q = -1; q <= 1; q++)
          for (let r = -1; r <= 1; r++)
            for (let j = cells.get(key(gx + p, gy + q, gz + r)) ?? -1; j !== -1; j = next[j]) {
              if (j === i) continue
              const m = j * 3
              const dx = x - pos[m]
              const dy = y - pos[m + 1]
              const dz = z - pos[m + 2]
              const d2 = dx * dx + dy * dy + dz * dz
              if (d2 > NEAR * NEAR) continue
              if (d2 < PERSONAL * PERSONAL) {
                const f = 1 / (d2 + 0.08)
                sx += dx * f
                sy += dy * f
                sz += dz * f
              }
              vx += vel[m]
              vy += vel[m + 1]
              vz += vel[m + 2]
              cx += pos[m]
              cy += pos[m + 1]
              cz += pos[m + 2]
              if (++n >= MAX_NEIGHBORS) break search
            }
      let ax = 0, ay = 0, az = 0
      if (n > 0) {
        ax = sx * 2.6 + (vx / n - vel[o]) * 1.8 + (cx / n - x) * 0.9
        ay = sy * 2.6 + (vy / n - vel[o + 1]) * 1.8 + (cy / n - y) * 0.9
        az = sz * 2.6 + (vz / n - vel[o + 2]) * 1.8 + (cz / n - z) * 0.9
      }
      // Perlin noise read as an angle: the current they ride.
      const angle = noise.noise(x * 0.018, y * 0.022, z * 0.02 + t * 0.03) * Math.PI * 2.4
      ax += Math.cos(angle) * cruise - vel[o]
      ay += Math.sin(angle) * cruise * 0.7 - vel[o + 1]
      az += noise.noise(x * 0.02 + 40, y * 0.02, t * 0.05) * cruise * 1.4 - vel[o + 2]

      const follower = follow > 0 && i % 3 === 0
      if (follower) {
        // Each has a place along the body, drifting toward the tail, and circles it.
        const s = (i * 0.6180339887 + t * 0.025) % 1
        const orbit = i * 2.4 + t * (1.1 + (i % 5) * 0.2)
        spine(s, t, ahead).add(STATIONS[contact])
        const r = thickness(s) + 1.8 + (i % 7) * 0.45
        ahead.x += Math.cos(orbit) * r * 0.7
        ahead.y += Math.sin(orbit) * r * 0.7
        ahead.z += Math.sin(orbit * 1.3) * r
        ax += ((ahead.x - x) * 7 - vel[o] * 2.4) * follow
        ay += ((ahead.y - y) * 7 - vel[o + 1] * 2.4) * follow
        az += ((ahead.z - z) * 7 - vel[o + 2] * 2.4) * follow
      }

      if (pointer.active) {
        away.set(x, y, z).sub(camera.position)
        away.addScaledVector(ray, -away.dot(ray))
        const d = away.length() + 0.01
        if (d < 6) {
          const f = ((1 - d / 6) * 45) / d
          ax += away.x * f
          ay += away.y * f
          az += away.z * f
        }
      }

      vel[o] += ax * dt
      vel[o + 1] += ay * dt
      vel[o + 2] += az * dt
      // Leave one side of the space, come back on the other, shrinking near the edge to hide it.
      let edge = 1
      for (const k of [0, 1, 2]) {
        const half = BOX[k]
        let rel = pos[o + k] + vel[o + k] * dt - mid[k]
        if (Math.abs(rel) > half) rel = MathUtils.euclideanModulo(rel + half, half * 2) - half
        pos[o + k] = mid[k] + rel
        edge = Math.min(edge, (half - Math.abs(rel)) / 6)
      }
      dummy.position.set(pos[o], pos[o + 1], pos[o + 2])
      // Shrink those right in front of the camera so none cross the text as big streaks.
      edge = Math.max(0, Math.min(edge, (dummy.position.distanceTo(camera.position) - 8) / 14))
      const big = follower ? 1 + follow * 1.8 : 1
      dummy.scale.set(edge * big, edge * big, edge * (1 + surge * 2.5) * (follower ? 1 + follow * 0.6 : 1))
      dummy.lookAt(ahead.set(pos[o] + vel[o], pos[o + 1] + vel[o + 1], pos[o + 2] + vel[o + 2] + 0.001))
      dummy.updateMatrix()
      dummy.matrix.toArray(mesh.current!.instanceMatrix.array, i * 16)
    }
    mesh.current!.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh key={count} ref={mesh} args={[sliver, undefined, count]} frustumCulled={false}>
      <meshBasicMaterial ref={paint} />
    </instancedMesh>
  )
}

// ---------- Scene ----------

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

export default function JourneyScene({ lite, picks = NOTHING, alert = false, armed = false, paused = false }: { lite: boolean; picks?: Picks; alert?: boolean; armed?: boolean; paused?: boolean }) {
  const world = useWorld(picks, alert, armed, paused)
  /** Built on the first visit to the range, then kept. */
  const [visited, setVisited] = useState(false)
  if (armed && !visited) setVisited(true)
  /** Times this device has been caught falling behind. */
  const [slow, setSlow] = useState(0)
  const count = Math.round((lite ? 600 : 2400) * 0.6 ** Math.max(0, slow - 1))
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
      camera={{ position: [0, 20, 80], fov: 42, near: 0.5, far: 220 }}
      gl={{ antialias: !lite, stencil: false, powerPreference: lite ? "low-power" : "high-performance" }}
      style={{ pointerEvents: "none" }}
    >
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, 34, 125]} />
      <hemisphereLight args={["#9fb0b8", "#0c0e10", 0.5]} />
      {/* A dark studio with narrow strip lights: what gives the steel its hard, thin reflections. */}
      <Environment resolution={lite ? 64 : 256} frames={1}>
        <Lightformer intensity={9} color="#eaf2f6" position={[-3, 5, 1]} scale={[12, 0.35, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={5} color="#dbe6ec" position={[2, 4, 4]} scale={[9, 0.25, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={7} color="#e4edf1" position={[-5, 0.5, 3]} scale={[0.3, 9, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={5} color="#cfdde4" position={[5, 1, 2]} scale={[0.3, 9, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={1} color="#8fa3ad" position={[0, 2, 6]} scale={[10, 5, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={2} color="#d9a441" position={[3, -4, -3]} scale={[8, 0.3, 1]} target={[0, 0, 0]} />
        {/* One broad soft box overhead, and long strips that draw clean lines along the metal. */}
        <Lightformer intensity={0.5} color="#bcd0e0" position={[0, 7, -1]} scale={[12, 7, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={4} color="#dcefff" position={[0, 1, -6]} scale={[12, 0.25, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={3} color="#a9cdea" position={[6, -2, 1]} scale={[0.15, 10, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={3} color="#eef6ff" position={[0, -5, 4]} scale={[10, 0.15, 1]} target={[0, 0, 0]} />
      </Environment>
      <Director world={world} lite={lite} alert={alert} />
      <Plates rings={lite ? 11 : 18} world={world} />
      <Road world={world} />
      {visited && <Range world={world} />}
      <Flock count={count} world={world} />
      {/* On devices that can't keep up: fewer pixels, then a thinner flock, then no camera effects. */}
      {slow < 3 && <Finish lite={lite || slow > 0} look={world} />}
      {count > 200 && <SlowCheck onSlow={() => setSlow((n) => n + 1)} />}
    </Canvas>
  )
}
