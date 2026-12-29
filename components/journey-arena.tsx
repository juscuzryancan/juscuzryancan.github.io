"use client"

// The shooting range's arena and its lights: a floor of hex plates that curves up into a wall all
// the way round. Only journey-flow.tsx may import this.

import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Environment, Lightformer } from "@react-three/drei"
import { Color, type Group, type InstancedMesh, Object3D, Quaternion, Vector3 } from "three"
import { makePlate, makeShadow, makeSteel } from "@/components/journey-plates"
import { ARENA } from "@/components/journey-range"

const RINGS = 18
const UNIT = (24 / (Math.sqrt(3) * RINGS)) * 2.2

/** Every plate's place, and how it lights: on the line where the floor ends, or up the wall. */
const TILES = (() => {
  const tiles: { pos: Vector3; turn: Quaternion; width: number; line: number; bend: number; shade: number }[] = []
  const up = new Vector3(0, 1, 0)
  for (let q = -RINGS; q <= RINGS; q++)
    for (let r = Math.max(-RINGS, -q - RINGS); r <= Math.min(RINGS, -q + RINGS); r++) {
      const x = Math.sqrt(3) * (q + r / 2) * UNIT
      const z = 1.5 * r * UNIT
      const d = Math.hypot(x, z)
      const bend = Math.max(0, d - ARENA.flat) / ARENA.bend
      const out = bend > 0 ? ARENA.flat + Math.sin(bend) * ARENA.bend : d
      const squeeze = d > 0 ? out / d : 1
      const axis = up.clone()
      if (bend > 0) axis.applyAxisAngle(new Vector3(z / d, 0, -x / d), -bend)
      const pos = new Vector3(x * squeeze, ARENA.floor + (1 - Math.cos(bend)) * ARENA.bend, z * squeeze)
      const line = Math.abs(d - ARENA.flat) < UNIT * 0.7 ? 0.9 : 0
      tiles.push({ pos: pos.addScaledVector(axis, -0.3), turn: new Quaternion().setFromUnitVectors(up, axis), width: UNIT * 0.985 * (1 + squeeze) * 0.5, line, bend, shade: 0.6 + Math.abs(Math.sin(q * 12.9 + r * 78.2)) * 0.4 })
    }
  return tiles
})()

const dummy = new Object3D()
const tint = new Color()

export default function Arena({ world, lite }: { world: { current: { range: number; time: number; blast: Vector3 | null } }; lite: boolean }) {
  const group = useRef<Group>(null)
  const mesh = useRef<InstancedMesh>(null)
  const plate = useMemo(() => makePlate(TILES.length), [])
  const { steel, glow } = useMemo(makeSteel, [])
  const shadow = useMemo(makeShadow, [])
  useEffect(() => () => (plate.dispose(), steel.dispose(), shadow.dispose()), [plate, steel, shadow])
  useLayoutEffect(() => {
    glow.value.setRGB(1, 0.5, 0.1)
    TILES.forEach((tile, i) => mesh.current!.setColorAt(i, tint.set("#a9b1b3").multiplyScalar(tile.shade)))
  }, [glow])

  useFrame(() => {
    const { range, time } = world.current
    world.current.blast = null
    group.current!.visible = range > 0.05
    if (!group.current!.visible) return
    TILES.forEach((tile, i) => {
      // Rises from below, the middle first.
      const late = Math.min(1, tile.pos.length() / 60)
      const k = Math.min(1, Math.max(0, range * 2 - late))
      const ease = k * k * (3 - 2 * k)
      dummy.position.copy(tile.pos)
      dummy.position.y -= (1 - ease) * 30
      dummy.quaternion.copy(tile.turn)
      dummy.scale.set(tile.width * Math.max(0.01, ease), 0.6, tile.width * Math.max(0.01, ease))
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
      const climb = tile.bend > 0 ? Math.max(0, Math.sin(tile.bend * 5 - time * 0.6)) ** 6 * 0.6 : 0
      plate.attributes.plate.setZ(i, Math.max(tile.line, climb))
    })
    mesh.current!.instanceMatrix.needsUpdate = true
    plate.attributes.plate.needsUpdate = true
  })

  return (
    <group ref={group} visible={false}>
      <fog attach="fog" args={["#0a0c0d", 34, 125]} />
      <hemisphereLight args={["#9fb0b8", "#0c0e10", 0.5]} />
      <directionalLight position={[28, 48, 24]} intensity={2.4} castShadow={!lite} shadow-mapSize={[2048, 2048]} shadow-bias={-0.002}>
        <orthographicCamera attach="shadow-camera" args={[-42, 42, 42, -42, 1, 130]} />
      </directionalLight>
      <pointLight position={[0, 13, 0]} intensity={800} />
      <Environment resolution={lite ? 64 : 256} frames={1}>
        <Lightformer intensity={9} color="#eaf2f6" position={[-3, 5, 1]} scale={[12, 0.35, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={5} color="#dbe6ec" position={[2, 4, 4]} scale={[9, 0.25, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={7} color="#e4edf1" position={[-5, 0.5, 3]} scale={[0.3, 9, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={5} color="#cfdde4" position={[5, 1, 2]} scale={[0.3, 9, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={1} color="#8fa3ad" position={[0, 2, 6]} scale={[10, 5, 1]} target={[0, 0, 0]} />
        <Lightformer intensity={2} color="#d9a441" position={[3, -4, -3]} scale={[8, 0.3, 1]} target={[0, 0, 0]} />
      </Environment>
      <instancedMesh ref={mesh} args={[plate, steel, TILES.length]} customDepthMaterial={shadow} castShadow receiveShadow frustumCulled={false} />
    </group>
  )
}
