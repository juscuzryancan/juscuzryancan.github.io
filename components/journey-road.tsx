"use client"

// The journey between sections that stand apart. So far that is Home to About: a road of hex
// tiles rises ahead, a spark leads the way along an amber seam, and the plates stream after it.
// All of it follows the scroll, so it stands still when the visitor does.

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import {
  CanvasTexture,
  Color,
  type Group,
  type InstancedMesh,
  MathUtils,
  type MeshBasicMaterial,
  Object3D,
  SRGBColorSpace,
  Vector3,
} from "three"
import { makePlate, makeSteel } from "@/components/journey-plates"
import { mono } from "@/components/steel"

const { lerp, smoothstep } = MathUtils

const HOME = new Vector3()
const DOWN_THE_ROAD = new Vector3(0, 0, -170)
/** Where each chapter's structure stands. */
export const STATIONS = [HOME, DOWN_THE_ROAD, DOWN_THE_ROAD, DOWN_THE_ROAD, DOWN_THE_ROAD, DOWN_THE_ROAD]

/** The road's height, and where it starts and ends. */
const ROAD = { y: -20, from: 24, to: -126 }
/** The seam winds down the middle of it. */
const seam = (z: number) => Math.sin(z * 0.055) * 9

/** How far the camera has flown, for how far the visitor has scrolled. It trails the plates. */
export const flightAt = (change: number) => smoothstep(change, 0.12, 1)

/** Gather a plate that is `burst` of the way through its crossing into a stream along one side of the road. */
export function stream(pos: Vector3, dir: Vector3, burst: number) {
  const pull = Math.min(1, burst * 1.8)
  // One each side, leaving the seam in view between them.
  pos.x = lerp(pos.x, seam(pos.z) + Math.sign(dir.x) * (24 + Math.abs(dir.x) * 8), pull)
  pos.y = lerp(pos.y, ROAD.y + 12 + dir.y * 9, pull)
}

const TILE = 3
const TILES = (() => {
  const tiles: { x: number; z: number }[] = []
  for (let row = 0, z = ROAD.from; z >= ROAD.to; row++, z -= TILE * 1.5)
    for (let col = -7; col <= 6; col++) tiles.push({ x: (col + (row % 2) * 0.5) * TILE * Math.sqrt(3), z })
  return tiles
})()

const TRAIL = 36
const dummy = new Object3D()

/** The section's name, lying on the road. */
function wordTexture(word: string) {
  const canvas = document.createElement("canvas")
  canvas.width = 1024
  canvas.height = 256
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  const draw = () => {
    const c = canvas.getContext("2d")!
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.font = `500 190px ${mono.style.fontFamily}`
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillStyle = "#dfe3da"
    c.fillText(word, canvas.width / 2, canvas.height / 2)
    texture.needsUpdate = true
  }
  draw()
  document.fonts.ready.then(draw)
  return texture
}

export default function Road({ world }: { world: { current: { chapter: number; change: number; alarm: number; range: number } } }) {
  const group = useRef<Group>(null)
  const tiles = useRef<InstancedMesh>(null)
  const spark = useRef<InstancedMesh>(null)
  const word = useRef<MeshBasicMaterial>(null)

  const plate = useMemo(() => makePlate(TILES.length), [])
  const { steel, glow } = useMemo(makeSteel, [])
  const text = useMemo(() => wordTexture("ABOUT"), [])
  const amber = useMemo(() => new Color("#ffae3d").multiplyScalar(3), [])
  useEffect(() => {
    glow.value.setRGB(1, 0.5, 0.1)
    steel.color.set("#646c6e")
    return () => (plate.dispose(), steel.dispose(), text.dispose())
  }, [plate, steel, glow, text])

  useFrame(() => {
    const { chapter, change, alarm, range } = world.current
    const travel = chapter === 0 ? change : 0
    group.current!.visible = travel > 0 && alarm === 0 && range === 0
    if (!group.current!.visible) return

    const lead = lerp(26, ROAD.to, smoothstep(travel, 0.02, 0.82))
    const gone = smoothstep(travel, 0.84, 1) // sinks away as the camera arrives

    TILES.forEach((tile, i) => {
      // Each rises into place a little ahead of the camera, nearest first.
      const order = (ROAD.from - tile.z) / (ROAD.from - ROAD.to)
      const up = smoothstep(travel * 4 - order * 1.4, 0, 0.5) * (1 - gone)
      const onSeam = Math.abs(tile.x - seam(tile.z)) < TILE * 0.9
      dummy.position.set(tile.x, ROAD.y - (1 - up) * 16, tile.z)
      dummy.scale.set(Math.max(0.001, up * TILE * 0.97), 1.4, Math.max(0.001, up * TILE * 0.97))
      dummy.updateMatrix()
      tiles.current!.setMatrixAt(i, dummy.matrix)
      // The seam lights behind the spark, brightest right under it.
      const lit = onSeam && tile.z > lead ? 1 + Math.max(0, 1 - (tile.z - lead) / 14) * 0.8 : 0
      plate.attributes.plate.setZ(i, lit)
    })
    tiles.current!.instanceMatrix.needsUpdate = true
    plate.attributes.plate.needsUpdate = true

    const fade = smoothstep(travel, 0.01, 0.08) * (1 - gone)
    for (let i = 0; i < TRAIL; i++) {
      const z = lead + i * 0.75
      dummy.position.set(seam(z), ROAD.y + 4.5, z)
      dummy.scale.setScalar(Math.max(0.001, (i === 0 ? 1 : 0.55 * (1 - i / TRAIL))) * fade)
      dummy.updateMatrix()
      spark.current!.setMatrixAt(i, dummy.matrix)
    }
    spark.current!.instanceMatrix.needsUpdate = true
    word.current!.opacity = smoothstep(travel, 0.12, 0.3) * (1 - gone)
  })

  return (
    <group ref={group} visible={false}>
      <instancedMesh ref={tiles} args={[plate, steel, TILES.length]} receiveShadow frustumCulled={false} />
      <instancedMesh ref={spark} args={[undefined, undefined, TRAIL]} frustumCulled={false}>
        <icosahedronGeometry args={[0.8, 1]} />
        <meshBasicMaterial color={amber} />
      </instancedMesh>
      <mesh position={[-7, ROAD.y + 1.5, -84]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[34, 8.5]} />
        <meshBasicMaterial ref={word} map={text} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
