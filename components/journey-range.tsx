"use client"

// The shooting range inside the 3D scene: the player, the rifle and the targets. The arena is one
// more structure of plates, in journey-scene.tsx, the only file that may import this.

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import {
  type BufferGeometry,
  BoxGeometry,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Shape,
  TorusGeometry,
  Vector3,
} from "three"
import { range } from "@/lib/range"

// Two units to the meter.
/** The arena: a flat floor out to FLAT, then a wall curving up with radius BEND. */
export const ARENA = { floor: -9, flat: 20, bend: 22 }
const EYE = ARENA.floor + 3.5
const ROAM = 16
const WALK = 13
const FIRE_EVERY = 0.12
const TARGETS = 4
const RADIUS = 1.2
const SHARDS = 90

/** Where the player's eyes are. The scene's camera moves here as the arena forms. */
export const player = { pos: new Vector3(0, EYE, 9), turn: new Quaternion(), fov: 72 }

type Look = { current: { range: number; paused: boolean; blast: Vector3 | null } }
type Target = { group: Group; home: Vector3; drift: number; phase: number; age: number }
type Shard = { pos: Vector3; vel: Vector3; spin: Vector3; life: number; size: number }

const { clamp, damp, randFloat } = MathUtils
const euler = new Euler(0, 0, 0, "YXZ")
const walk = new Vector3()
const aim = new Vector3()
const to = new Vector3()
const end = new Vector3()
const tip = new Vector3()
const dummy = new Object3D()

/** A part cut from sheet steel: an outline seen from the side, [forward, up], with beveled edges. */
function cut(outline: number[][], width: number, bevel = 0.012) {
  const shape = new Shape()
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  const depth = width - bevel * 2
  return new ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 })
    .translate(0, 0, -depth / 2)
    .rotateY(Math.PI / 2) // outline x becomes -z: forward
}
/** A six-sided bar pointing forward, starting `from` ahead. */
const bar = (radius: number, from: number, length: number) =>
  new CylinderGeometry(radius, radius, length, 6).rotateX(Math.PI / 2).translate(0, 0, -from - length / 2)

function makeRifle() {
  const steel = new MeshStandardMaterial({ color: "#8d979b", metalness: 0.94, roughness: 0.3, flatShading: true })
  const dark = new MeshStandardMaterial({ color: "#343b3e", metalness: 0.9, roughness: 0.42, flatShading: true })
  const lit = new MeshBasicMaterial({ color: new Color(1.9, 0.95, 0.22) })
  const rifle = new Group()
  const add = (geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, x = 0, y = 0, z = 0, parent: Object3D = rifle) => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.frustumCulled = false
    parent.add(mesh)
    return mesh
  }
  // Receiver and stock.
  add(cut([[0.55, -0.1], [0.68, -0.13], [1.25, -0.13], [1.34, -0.06], [1.34, 0.08], [1.26, 0.12], [0.62, 0.12], [0.55, 0.07]], 0.17), steel)
  add(cut([[0.05, -0.24], [0.16, -0.24], [0.56, -0.07], [0.56, 0.06], [0.05, 0.08]], 0.11), dark)
  add(cut([[0.66, -0.12], [0.78, -0.12], [0.7, -0.4], [0.57, -0.38]], 0.1), dark)
  add(cut([[0.8, -0.12], [0.98, -0.12], [0.98, -0.15], [0.83, -0.2], [0.79, -0.17]], 0.03, 0.005), dark)
  // Hexagonal handguard, with lit seams between its sections, and the barrel.
  for (let i = 0; i < 3; i++) add(bar(0.105 - i * 0.006, 1.34 + i * 0.25, 0.23), steel)
  for (let i = 0; i < 3; i++) add(bar(0.088, 1.56 + i * 0.25, 0.03), lit)
  add(bar(0.034, 2.05, 0.42), dark)
  add(bar(0.058, 2.4, 0.06), steel)
  add(bar(0.044, 2.45, 0.05), dark)
  add(bar(0.058, 2.49, 0.07), steel)
  // Rail, with teeth, and a hexagonal sight.
  add(new BoxGeometry(0.06, 0.025, 1.3), dark, 0, 0.14, -1.35)
  for (let i = 0; i < 16; i++) add(new BoxGeometry(0.075, 0.02, 0.035), dark, 0, 0.162, -0.75 - i * 0.08)
  add(new BoxGeometry(0.07, 0.05, 0.14), dark, 0, 0.185, -1.0)
  add(new TorusGeometry(0.085, 0.011, 4, 6).rotateZ(Math.PI / 6), steel, 0, 0.29, -1.0)
  // A lit strip down each side.
  for (const s of [-1, 1]) add(new BoxGeometry(0.008, 0.022, 0.5).translate(0, 0, -0.25), lit, s * 0.087, 0.035, -0.72)
  add(cut([[0.98, -0.1], [1.18, -0.1], [1.25, -0.46], [1.06, -0.48]], 0.1), dark)

  const flash = new Group()
  flash.position.set(0, 0, -2.6)
  for (const [r, l] of [[0.1, 0.3], [0.19, 0.08]]) add(new CylinderGeometry(0.01, r, l, 6).rotateX(-Math.PI / 2), lit, 0, 0, -l / 2, flash)
  flash.visible = false
  rifle.add(flash)
  return { rifle, flash }
}

function makeTarget() {
  const group = new Group()
  const disc = (r: number, depth: number) => new CylinderGeometry(r, r, depth, 6).rotateX(Math.PI / 2)
  const edge = new MeshBasicMaterial({ color: new Color(1.7, 0.85, 0.2) })
  const face = new MeshStandardMaterial({ color: "#aab4b8", metalness: 0.85, roughness: 0.35, flatShading: true })
  group.add(new Mesh(disc(RADIUS, 0.3), edge), new Mesh(disc(RADIUS * 0.86, 0.4), face), new Mesh(disc(RADIUS * 0.26, 0.5), edge))
  group.visible = false
  return group
}

const clean = (root: Object3D) =>
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return
    o.geometry.dispose()
    ;[o.material].flat().forEach((m) => m.dispose())
  })

/** Whether a point is past the floor or the wall. */
function outside(p: Vector3) {
  const out = Math.hypot(p.x, p.z) - ARENA.flat
  if (p.y < ARENA.floor) return true
  if (out <= 0) return false
  return p.y < ARENA.floor + ARENA.bend && Math.hypot(out, p.y - ARENA.floor - ARENA.bend) > ARENA.bend
}

export default function Range({ world }: { world: Look }) {
  const root = useRef<Group>(null)

  const sim = useMemo(() => {
    const parts = makeRifle()
    const targets: Target[] = Array.from({ length: TARGETS }, () => ({ group: makeTarget(), home: new Vector3(), drift: 0, phase: 0, age: 0 }))
    const shards: Shard[] = Array.from({ length: SHARDS }, () => ({ pos: new Vector3(), vel: new Vector3(), spin: new Vector3(), life: 0, size: 0 }))
    const debris = new InstancedMesh(
      new CylinderGeometry(1, 1, 0.35, 6),
      new MeshStandardMaterial({ color: "#c5cdd0", metalness: 0.85, roughness: 0.35, flatShading: true, emissive: "#d9822b", emissiveIntensity: 0.35 }),
      SHARDS,
    )
    debris.frustumCulled = false
    const tracer = new Mesh(new BoxGeometry(0.035, 0.035, 1).translate(0, 0, 0.5), new MeshBasicMaterial({ color: new Color(1.8, 1, 0.3), transparent: true }))
    tracer.frustumCulled = false
    return {
      ...parts, targets, shards, debris, tracer,
      round: -1, nextShard: 0, wait: 0, kick: 0, push: 0, flashFor: 0, tracerFor: 0, sight: 0, bob: 0,
      vel: new Vector3(), lag: { x: 0, y: 0 }, last: { yaw: 0, pitch: 0 },
    }
  }, [])

  useEffect(() => {
    const group = root.current!
    const all = [sim.rifle, sim.debris, sim.tracer, ...sim.targets.map((t) => t.group)]
    group.add(...all)
    return () => {
      group.remove(...all)
      all.forEach(clean)
    }
  }, [sim])

  /** Put a target up in front of the player, clear of the others. */
  const raise = (target: Target) => {
    for (let i = 0; i < 40; i++) {
      const angle = randFloat(-1.05, 1.05)
      const far = randFloat(13, 27)
      target.home.set(Math.sin(angle) * far, ARENA.floor + randFloat(3, 13), -Math.cos(angle) * far)
      if (sim.targets.every((o) => o === target || o.home.distanceTo(target.home) > 6)) break
    }
    target.drift = Math.random() < 0.4 ? randFloat(1.5, 3.5) : 0
    target.phase = Math.random() * 6
    target.age = 0
  }

  const shatter = (at: Vector3, pieces: number, force: number, size: number) => {
    for (let i = 0; i < pieces; i++) {
      const s = sim.shards[sim.nextShard++ % SHARDS]
      s.pos.copy(at)
      s.vel.randomDirection().multiplyScalar(randFloat(0.4, 1) * force).addScaledVector(aim, -force * 0.25)
      s.spin.randomDirection().multiplyScalar(12)
      s.life = randFloat(0.5, 0.9)
      s.size = size * randFloat(0.5, 1)
    }
  }

  // The player, before the camera is placed.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (sim.round !== range.round) {
      sim.round = range.round
      player.pos.set(0, EYE, 9)
      sim.vel.set(0, 0, 0)
      sim.kick = sim.wait = 0
      sim.targets.forEach(raise)
    }
    const held = (...codes: string[]) => (codes.some((c) => range.keys.has(c)) ? 1 : 0)
    walk.set(held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft"), 0, held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp"))
    if (walk.lengthSq() > 0) walk.normalize().multiplyScalar(WALK * (range.aiming ? 0.5 : 1))
    walk.applyAxisAngle(Object3D.DEFAULT_UP, range.yaw)
    sim.vel.lerp(walk, 1 - Math.exp(-10 * dt))
    if (range.playing) player.pos.addScaledVector(sim.vel, dt)
    const out = Math.hypot(player.pos.x, player.pos.z)
    if (out > ROAM) {
      player.pos.x *= ROAM / out
      player.pos.z *= ROAM / out
    }
    const pace = sim.vel.length() / WALK
    sim.bob += dt * 9 * pace
    player.pos.y = EYE + Math.sin(sim.bob * 2) * 0.05 * pace
    sim.kick = damp(sim.kick, 0, 9, dt)
    player.turn.setFromEuler(euler.set(clamp(range.pitch + sim.kick, -1.4, 1.4), range.yaw, 0))
    sim.sight = damp(sim.sight, range.aiming ? 1 : 0, 14, dt)
    player.fov = 72 - sim.sight * 24
  }, -2)

  const shoot = (camera: Object3D) => {
    sim.wait = FIRE_EVERY
    range.started = true
    camera.getWorldDirection(aim)
    let hit: Target | null = null
    let reach = 120
    for (const t of sim.targets) {
      to.subVectors(t.group.position, camera.position)
      const along = to.dot(aim)
      if (along > 0 && along < reach && to.addScaledVector(aim, -along).length() < RADIUS) {
        hit = t
        reach = along
      }
    }
    if (hit) {
      end.copy(camera.position).addScaledVector(aim, reach)
      shatter(hit.group.position, 14, 11, 0.42)
      raise(hit)
      range.hits++
    } else {
      end.copy(camera.position)
      for (let i = 0; i < 150 && !outside(end); i++) end.addScaledVector(aim, 0.6)
      shatter(end, 4, 6, 0.14)
      world.current.blast = end.clone() // the plates there take the knock
      range.misses++
    }
    sim.flash.updateWorldMatrix(true, false)
    sim.tracer.position.copy(tip.setFromMatrixPosition(sim.flash.matrixWorld))
    sim.tracer.lookAt(end)
    sim.tracer.scale.z = tip.distanceTo(end)
    sim.tracerFor = 0.07
    sim.flashFor = 0.045
    sim.flash.rotation.z = Math.random() * 6
    sim.kick += range.aiming ? 0.009 : 0.016
    range.yaw += randFloat(-0.0035, 0.0035)
    sim.push = 1
    range.changed(hit !== null)
  }

  // Everything else, once it is.
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05)
    const formed = world.current.range
    root.current!.visible = formed > 0.55
    if (!root.current!.visible) return

    if (range.playing && formed === 1) {
      sim.wait -= dt
      if ((range.trigger || range.pressed) && sim.wait <= 0) {
        range.pressed = false
        shoot(camera)
      }
      if (range.started) range.left = Math.max(0, range.left - Math.min(delta, 0.25))
      if (range.left === 0) {
        range.playing = false
        range.changed(false)
      }
    }

    for (const t of sim.targets) {
      t.group.visible = formed === 1 && (range.playing || (range.started && range.left > 0))
      if (range.playing && formed === 1) t.age += dt
      t.group.position.copy(t.home)
      t.group.position.x += Math.sin(t.age * 1.5 + t.phase) * t.drift
      t.group.scale.setScalar(clamp(t.age * 7, 0.01, 1))
      t.group.lookAt(camera.position)
    }

    sim.shards.forEach((s, i) => {
      s.life -= dt
      s.vel.y -= 24 * dt
      s.pos.addScaledVector(s.vel, dt)
      dummy.position.copy(s.pos)
      dummy.rotation.set(s.spin.x * s.life, s.spin.y * s.life, s.spin.z * s.life)
      dummy.scale.setScalar(s.life > 0 ? s.size * Math.min(1, s.life * 3) : 0.0001)
      dummy.updateMatrix()
      sim.debris.setMatrixAt(i, dummy.matrix)
    })
    sim.debris.instanceMatrix.needsUpdate = true

    sim.flashFor -= dt
    sim.flash.visible = sim.flashFor > 0
    sim.tracerFor -= dt
    sim.tracer.visible = sim.tracerFor > 0
    ;(sim.tracer.material as MeshBasicMaterial).opacity = clamp(sim.tracerFor / 0.07, 0, 1) * 0.8

    // The rifle hangs off the camera, trailing behind quick turns.
    sim.push = damp(sim.push, 0, 16, dt)
    sim.lag.x = damp(sim.lag.x, clamp((range.yaw - sim.last.yaw) * 1.6, -0.12, 0.12), 9, dt)
    sim.lag.y = damp(sim.lag.y, clamp((range.pitch - sim.last.pitch) * 1.6, -0.12, 0.12), 9, dt)
    sim.last.yaw = range.yaw
    sim.last.pitch = range.pitch
    const hip = 1 - sim.sight
    const draw = 1 - clamp((formed - 0.7) / 0.3, 0, 1) // comes up as the arena closes
    const pace = (sim.vel.length() / WALK) * (range.playing ? 1 : 0)
    const { rifle } = sim
    rifle.position
      .set(
        0.44 * hip + Math.cos(sim.bob) * 0.018 * pace * hip + sim.lag.x * 0.4 * hip,
        -0.29 - 0.13 * hip + Math.sin(sim.bob * 2) * 0.012 * pace * hip - draw * 1.2,
        -0.3 * hip + sim.push * 0.09,
      )
      .applyQuaternion(camera.quaternion)
      .add(camera.position)
    euler.set(sim.push * 0.035 * hip - sim.lag.y * hip, (0.05 + sim.lag.x) * hip, 0)
    rifle.quaternion.copy(camera.quaternion).multiply(dummy.quaternion.setFromEuler(euler))
  })

  return <group ref={root} visible={false} />
}
