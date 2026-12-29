// The ouroboros in Contact: a serpent of plates turning in a ring, its tail in its own jaws.
// Only journey-scene.tsx and the files it loads may import this.

import { MathUtils, Vector3 } from "three"

const { smoothstep } = MathUtils

/** The ring's radius, and how much of a turn the body covers: the tail tip ends inside the mouth. */
const RING = 14.5
/** The head is drawn this much larger than its measurements below. */
const HEAD = 1.85
const SPAN = Math.PI * 2 - 0.2
const DEPTH = new Vector3(0, 0, 1)

const headAngle = (t: number) => 2.3 + t * 0.12

/** A point on the spine, `s` from the back of the head (0) to the tip of the tail (1). */
export function spine(s: number, t: number, out: Vector3) {
  const a = headAngle(t) - s * SPAN
  // It swims as it turns, holding still at both ends so that they meet.
  const free = Math.sin(Math.PI * s)
  const r = RING + Math.sin(s * 19 - t * 1.7) * 1.3 * free
  return out.set(Math.cos(a) * r, Math.sin(a) * r, Math.sin(s * 12 - t * 1.3) * 2.2 * free)
}

export const thickness = (s: number) => 0.25 + 1.7 * (1 - s) ** 0.65 * (1 - 0.4 * Math.exp(-(((s - 0.05) / 0.045) ** 2)))

type Point = [number, number]
const SKULL: Point[] = [[-1.6, 0.8], [-1.2, 3], [0.8, 4], [3, 3.9], [4.6, 3], [7, 2.7], [8.9, 3], [9.8, 2.2], [9.4, 1.3], [6, 1.2], [3, 0.7], [0.8, 0.2]]
const JAW: Point[] = [[-1.6, 0.8], [0.8, -0.3], [3, -0.7], [6, -1.2], [8.6, -1.5], [8.3, -2.4], [5.5, -2.6], [2.5, -2.5], [-1, -1.6]]
const HORNS: Point[][] = [[[0.6, 3.7], [-2, 5.2], [-4.8, 5.6]], [[-1.2, 2.4], [-3.4, 3.1], [-5.6, 2.9]]]
const EYE: Point = [2.6, 2.3]

const inside = ([x, y]: Point, shape: Point[]) =>
  shape.reduce((odd, [ax, ay], i) => {
    const [bx, by] = shape[(i + 1) % shape.length]
    return ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax) ? !odd : odd
  }, false)

/** `z` is which side of the head, and how far out. */
type Spot = { u: number; v: number; z: number; width: number; glow: number }

/** Tile the two outlines, on both sides of the head, with as many plates as there are. */
function sculpt(count: number) {
  const build = (d: number) => {
    const spots: Spot[] = []
    const add = (u: number, v: number, depth: number, width: number, glow: number) => {
      spots.push({ u, v, z: depth, width, glow }, { u, v, z: -depth, width, glow })
    }
    // The eye first, then horns, so that they are never the ones left out.
    add(EYE[0], EYE[1], 2.6, 0.75, 3.5)
    for (const horn of HORNS)
      for (let i = 0; i < 9; i++) {
        const f = (i / 8) * 2
        const k = Math.min(1, Math.floor(f))
        const [a, b] = [horn[k], horn[k + 1]]
        add(a[0] + (b[0] - a[0]) * (f - k), a[1] + (b[1] - a[1]) * (f - k), 1.3, 0.62 - i * 0.055, i > 6 ? 1.2 : 0)
      }
    for (let row = 0, v = -2.8; v <= 4.2; row++, v += d * 0.866)
      for (let u = -1.8 + (row % 2) * d * 0.5; u <= 10; u += d) {
        const at: Point = [u, v]
        const shape = inside(at, SKULL) ? SKULL : inside(at, JAW) ? JAW : null
        const socket = Math.hypot(u - EYE[0], v - EYE[1])
        if (!shape || socket < 0.7) continue
        // A line of light round the outline draws the head, and another circles the eye.
        const rim = [[d, 0], [-d, 0], [0, d], [0, -d]].some(([x, y]) => !inside([u + x, v + y], shape))
        add(u, v, 1.9 - Math.max(0, u) * 0.11, (d / Math.sqrt(3)) * 1.08, (rim && u > -0.6) || socket < 1.3 ? 2.6 : 0)
      }
    // Teeth, leaning into the mouth.
    for (let u = 3.4; u < 9.4; u += 1.05) {
      add(u, u < 6 ? 0.45 + (u - 3) * 0.15 : 0.95, 0.9, 0.26, 1.6)
      if (u < 8.4) add(u + 0.5, -0.55 - (u - 3) * 0.17, 0.8, 0.24, 1.6)
    }
    return spots
  }
  let [fine, coarse] = [0.2, 2.5]
  for (let i = 0; i < 16; i++) {
    const d = (fine + coarse) / 2
    if (build(d).length > count) fine = d
    else coarse = d
  }
  return build(coarse)
}
const heads = new Map<number, Spot[]>()

type Plate = { pos: Vector3; axis: Vector3; along: Vector3; width: number; height: number; glow: number }

const ahead = new Vector3()
const forward = new Vector3()
const outward = new Vector3()
const side = new Vector3()

/** Put the frame (forward, outward, side) at angle `a` of the ring. */
function frame(a: number) {
  outward.set(Math.cos(a), Math.sin(a), 0)
  forward.set(-Math.sin(a), Math.cos(a), 0)
}

/** Place plate `i` of `n` on the serpent. */
export function serpent(o: Plate, i: number, n: number, t: number) {
  const head = Math.floor(n * 0.3)
  // Wider plates where there are fewer of them.
  const coarse = Math.sqrt(975 / n)

  if (i < head) {
    let spots = heads.get(head)
    if (!spots) heads.set(head, (spots = sculpt(head)))
    frame(headAngle(t))
    // A few left over hide inside the skull.
    const spot = spots[i] ?? { u: 1, v: 1.5, z: 0.1, width: 0.2, glow: 0 }
    const x = spot.u * HEAD
    // The jaws gape and work a little, and the whole head follows the curve of the ring.
    const jaw = Math.max(0, spot.u) * (0.15 + 0.035 * Math.sin(t * 1.4)) * (spot.v > 0.4 ? 1 : -1)
    const y = (spot.v + jaw) * HEAD - (x * x) / (2 * RING)
    o.pos.copy(outward).multiplyScalar(RING + y).addScaledVector(forward, x).addScaledVector(DEPTH, spot.z * HEAD * 0.4)
    o.axis.copy(DEPTH).multiplyScalar(Math.sign(spot.z))
    o.along.copy(forward)
    o.width = spot.width * HEAD
    o.height = 0.7
    o.glow = spot.glow
    return
  }

  // The body: rings of scales round the spine, and a ridge of fins along its back.
  const around = Math.max(7, Math.round(11 / coarse))
  const index = i - head
  const rows = Math.floor((n - head) / (around + 1))
  const row = Math.min(rows - 1, Math.floor(index / (around + 1)))
  const k = index % (around + 1)
  const s = row / (rows - 1)
  const r = thickness(s)
  spine(s, t, o.pos)
  spine(Math.min(1, s + 0.01), t, ahead)
  o.along.copy(o.pos).sub(ahead)
  if (o.along.lengthSq() < 1e-6) frame(headAngle(t) - s * SPAN), o.along.copy(forward)
  o.along.normalize()
  outward.set(o.pos.x, o.pos.y, 0).normalize()
  side.crossVectors(o.along, outward).normalize()
  outward.crossVectors(side, o.along)
  if (outward.x * o.pos.x + outward.y * o.pos.y < 0) outward.negate()
  // A pulse of light running from head to tail.
  const pulse = Math.max(0, Math.sin(s * 14 - t * 2.4)) ** 8

  if (k === around || index >= rows * (around + 1)) {
    const tall = r * (row % 2 ? 1.1 : 0.7)
    o.pos.addScaledVector(outward, r + tall * 0.45)
    o.axis.copy(side)
    o.width = tall * 0.6
    o.height = 0.25
    o.glow = 0.35 + pulse
    return
  }
  const phi = ((k + (row % 2) * 0.5) / around) * Math.PI * 2
  o.axis.copy(outward).multiplyScalar(Math.cos(phi)).addScaledVector(side, Math.sin(phi))
  o.pos.addScaledVector(o.axis, r)
  o.width = ((Math.PI * 2 * r) / (around * Math.sqrt(3))) * 1.12
  o.height = 0.35
  o.glow = pulse * smoothstep(Math.cos(phi - Math.PI), -0.2, 0.8)
}
