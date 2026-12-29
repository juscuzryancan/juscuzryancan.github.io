"use client"

// Ribbons of light: a few points followed closely enough to see the line each equation draws.
// The same systems as journey-flow.tsx, worked out here so that their paths can be kept.

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, LineBasicMaterial, MathUtils } from "three"
import { DIVE } from "@/lib/journey"

/** Points remembered along each ribbon, one every STEP seconds. */
const LENGTH = 90
const STEP = 1 / 60

type Triple = [number, number, number]

/** Velocity of equation `id` at a point, in the scene's units. `own` sets ribbons apart. */
function velocity(id: number, [c, d]: number[], wx: number, wy: number, wz: number, own: number, time: number, zoom: number): Triple {
  if (id === 1) {
    const [x, y, z] = [wx / 0.58, wz / 0.58, wy / 0.58 + 25]
    return [10 * (y - x) * 0.174, (x * y - 2.6667 * z) * 0.174, (x * (c - z) - y) * 0.174]
  }
  if (id === 4) {
    const [x, y, z] = [wx / 10, wz / 10, wy / 10 + 0.6]
    const k = 10 * 1.25
    return [
      ((z - 0.7) * x - c * y) * k,
      (0.6 + 0.95 * z - (z * z * z) / 3 - (x * x + y * y) * (1 + 0.25 * z) + 0.1 * z * x * x * x) * k,
      (c * x + (z - 0.7) * y) * k,
    ]
  }
  if (id === 3) {
    const [n, m, qx, qy] = [c * Math.PI, d * Math.PI, wx / 13, wy / 13]
    const f = Math.cos(n * qx) * Math.cos(m * qy) - Math.cos(m * qx) * Math.cos(n * qy)
    const gx = -n * Math.sin(n * qx) * Math.cos(m * qy) + m * Math.sin(m * qx) * Math.cos(n * qy)
    const gy = -m * Math.cos(n * qx) * Math.sin(m * qy) + n * Math.cos(m * qx) * Math.sin(n * qy)
    const steep = gx * gx + gy * gy + 4
    const pull = (-f / steep) * 13 * 5
    const along = (own < 0.5 ? -5 : 5) / Math.sqrt(steep)
    const wall = (q: number) => -Math.sign(q) * Math.max(Math.abs(q) - 1, 0) * 13 * 6
    return [gx * pull - gy * along + wall(qx), gy * pull + gx * along + wall(qy), -wz * 3]
  }
  if (id === 5) {
    // Out along one of the 21 spiral arms the seeds fall into.
    const n = ((time * 90 + own * 700) % 700) + 1
    const arm = Math.floor(own * 997) % 21
    const seed = Math.floor(n / 21) * 21 + arm + (n % 21) / 21
    const angle = seed * ((c * Math.PI) / 180) + time * 0.06
    const r = Math.sqrt(seed / 700)
    return [(Math.cos(angle) * r * 14 - wx) * 6, (Math.sin(angle) * r * 14 - wy) * 6, ((1 - r * r) * 6 - 3 - wz) * 6]
  }
  // Round a level line of the Mandelbrot set (0) or a Julia set (2).
  const julia = id === 2
  const scale = julia ? 9.5 : 10.5
  const magnify = julia ? 1 : zoom
  const middle = (k: 0 | 1) => (julia ? 0 : DIVE.to[k] + (DIVE.from[k] - DIVE.to[k]) / magnify)
  const [px, py] = [middle(0) + wx / (scale * magnify), middle(1) + wy / (scale * magnify)]
  const [cx, cy] = julia ? [c, d] : [px, py]
  let [x, y, dx, dy] = julia ? [px, py, 1, 0] : [0, 0, 0, 0]
  let out = false
  const steps = 90 + Math.floor(30 * Math.log(magnify))
  for (let i = 0; i < steps && !out && dx * dx + dy * dy < 1e24; i++) {
    ;[dx, dy] = [2 * (x * dx - y * dy) + (julia ? 0 : 1), 2 * (x * dy + y * dx)]
    ;[x, y] = [x * x - y * y + cx, 2 * x * y + cy]
    out = x * x + y * y > 256
  }
  const level = Math.floor(own ** 1.5 * 14)
  const depth = ((6.5 - level) * 0.45 - wz) * 3
  if (!out) {
    const l = Math.hypot(wx, wy) + 0.01
    return [(wx / l) * 14, (wy / l) * 14, depth]
  }
  const [r, slope] = [Math.hypot(x, y), Math.max(Math.hypot(dx, dy), 1e-6)]
  const far = ((r * Math.log(r)) / slope) * magnify
  const [nx, ny] = [(x * dx + y * dy) / (r * slope), (y * dx - x * dy) / (r * slope)]
  const pull = MathUtils.clamp(Math.log((0.0007 * 1.55 ** level) / Math.max(far, 1e-5)), -1.5, 1.5) * Math.max(far, 0.012) * scale * 5
  const along = Math.min(8, 2 + far * scale * 3) * (level % 2 ? 1 : -1)
  return [nx * pull - ny * along, ny * pull + nx * along, depth]
}

type World = { current: { chapter: number; change: number; alarm: number; time: number; zoom: number; constants: number[][] } }

export default function Ribbons({ count, world, paint }: { count: number; world: World; paint: { uniforms: Record<string, { value: unknown }> } }) {
  const sim = useMemo(() => {
    const trail = new Float32Array(count * LENGTH * 3)
    const ages = new Float32Array(count)
    const geometry = new BufferGeometry()
    const position = new BufferAttribute(new Float32Array(count * (LENGTH - 1) * 6), 3).setUsage(DynamicDrawUsage)
    const fade = new Float32Array(count * (LENGTH - 1) * 6)
    for (let i = 0, o = 0; i < count; i++)
      for (let k = 0; k < LENGTH - 1; k++)
        for (const end of [k, k + 1]) {
          const bright = (1 - end / (LENGTH - 1)) ** 2
          fade.set([bright, bright, bright], o)
          o += 3
        }
    geometry.setAttribute("position", position)
    geometry.setAttribute("color", new BufferAttribute(fade, 3))
    const material = new LineBasicMaterial({ vertexColors: true, blending: AdditiveBlending, depthWrite: false, depthTest: false, transparent: true })
    return { trail, ages, geometry, position, material }
  }, [count])
  useEffect(() => () => (sim.geometry.dispose(), sim.material.dispose()), [sim])
  const owed = useRef(0)
  const fresh = useRef(true)
  const moved = useRef(1)

  useFrame((_, delta) => {
    const w = world.current
    const { trail, ages, position } = sim
    const next = Math.min(w.chapter + 1, 5)
    const into = w.alarm > 0.5 ? 0 : w.chapter
    const onto = w.alarm > 0.5 ? 0 : next
    const change = w.alarm > 0.5 ? 0 : w.change

    /** Move ribbon `i` on by one step, remembering where it was. */
    const step = (i: number) => {
      const o = i * LENGTH * 3
      trail.copyWithin(o + 3, o, o + (LENGTH - 1) * 3)
      // Each crosses to the next system in its own time.
      const m = MathUtils.smoothstep(change * 1.7 - ((i * 0.618) % 1) * 0.7, 0, 1)
      let [x, y, z] = [trail[o], trail[o + 1], trail[o + 2]]
      const own = (i * 0.381966) % 1
      for (let half = 0; half < 2; half++) {
        const a = velocity(into, w.constants[into], x, y, z, own, w.time, w.zoom)
        const b = m > 0 ? velocity(onto, w.constants[onto], x, y, z, own, w.time, w.zoom) : a
        const v = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * m)
        const scale = Math.min(1, 60 / (Math.hypot(v[0], v[1], v[2]) || 1)) * (STEP / 2)
        x += v[0] * scale
        y += v[1] * scale
        z += v[2] * scale
      }
      trail[o] = x
      trail[o + 1] = y
      trail[o + 2] = z
      ages[i] -= STEP
      if (ages[i] <= 0 || !(x * x + y * y + z * z < 1600)) restart(i)
    }
    const restart = (i: number) => {
      // The attractors are found from near the middle; the flat shapes from anywhere across them.
      const middle = w.chapter === 1 || w.chapter === 4
      const at = [0, 1, 2].map((k) => (Math.random() - 0.5) * (middle ? 5 : k < 2 ? 28 : 1))
      for (let k = 0; k < LENGTH; k++) trail.set(at, (i * LENGTH + k) * 3)
      ages[i] = 8 + Math.random() * 14
    }

    // Already well along their paths the first time anyone sees them.
    if (fresh.current) {
      fresh.current = false
      for (let i = 0; i < count; i++) {
        restart(i)
        for (let n = 0; n < 200 + i; n++) step(i)
      }
    }
    // Carried along with the zoom, like the points.
    const grow = w.zoom / moved.current
    moved.current = w.zoom
    if (grow !== 1 && into === 0) {
      const anchor = [0, 1].map((k) => (DIVE.to[k] - DIVE.from[k]) * 10.5)
      for (let i = 0; i < trail.length; i += 3) for (const k of [0, 1]) trail[i + k] = anchor[k] + (trail[i + k] - anchor[k]) * grow
      for (let i = 0; i < count; i++) {
        const o = i * LENGTH * 3
        if (Math.abs(trail[o]) > 40 || Math.abs(trail[o + 1]) > 24) ages[i] = 0
      }
    }
    owed.current = Math.min(owed.current + delta, STEP * 3)
    while (owed.current >= STEP) {
      owed.current -= STEP
      for (let i = 0; i < count; i++) step(i)
    }

    const out = position.array as Float32Array
    for (let i = 0, o = 0; i < count; i++)
      for (let k = 0; k < LENGTH - 1; k++, o += 6) {
        const from = (i * LENGTH + k) * 3
        for (let j = 0; j < 6; j++) out[o + j] = trail[from + j]
      }
    position.needsUpdate = true
    const u = paint.uniforms
    sim.material.color.copy(u.uCool.value as Color).lerp(u.uWarm.value as Color, 0.5).multiplyScalar(0.55 * (u.uFade.value as number))
  })

  return <lineSegments geometry={sim.geometry} material={sim.material} frustumCulled={false} />
}
