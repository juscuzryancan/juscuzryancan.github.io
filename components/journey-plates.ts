// The steel plate everything is built from: its shape, and the material that draws it.
// Only journey-scene.tsx and the files it loads may import this.

import {
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshDepthMaterial,
  MeshPhysicalMaterial,
  RepeatWrapping,
  RGBADepthPacking,
} from "three"

/**
 * Outline of half a plate, from the middle of its face, out over the edge and down the side.
 * [radius, depth below the end, rounded]; depths stay true to size however long the plate is stretched.
 */
const OUTLINE = [
  [0, 0, 0], [0.8, 0, 0], [0.805, 0.03, 0], [0.827, 0.03, 0], [0.832, 0, 0], // a fine channel cut into the face
  [0.938, 0, 1], [0.966, 0.007, 1], [0.984, 0.025, 1], [0.992, 0.055, 1], // a machined round on the edge
  [0.992, 0.5, 0], [0.955, 0.52, 0], [0.955, 0.555, 0], [0.992, 0.575, 0], // and a groove around the side
]
const GROOVES = [1, 2, 3, 9, 10, 11] // the stretches of outline inside a groove

/** The way the outline faces along each stretch, as [out, up], and smoothed over the rounded points. */
function outlineNormals() {
  const flat = OUTLINE.slice(1).map(([r, d], i) => {
    const out = d - OUTLINE[i][1]
    const up = r - OUTLINE[i][0]
    const length = Math.hypot(out, up)
    return [out / length, up / length]
  })
  flat.push([1, 0]) // the plain side, between the two halves
  /** The normal of stretch `s` at its end `point`. */
  return (s: number, point: number) => {
    if (!OUTLINE[point][2] || point === 0) return flat[s]
    const [a, b] = [flat[point - 1], flat[point]]
    const length = Math.hypot(a[0] + b[0], a[1] + b[1])
    return [(a[0] + b[0]) / length, (a[1] + b[1]) / length]
  }
}

/** `cap` is the depth, `seam` marks grooves, `plate` is per instance: slant of the cut (x, z) and glow. */
export function makePlate(count: number) {
  const rim = [...OUTLINE.map(([r, d]) => [r, 0.5, -d]), ...OUTLINE.map(([r, d]) => [r, -0.5, d]).reverse()]
  const half = OUTLINE.length
  const normalAt = outlineNormals()
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  const cap: number[] = []
  const seam: number[] = []
  const worn: number[] = []
  for (let s = 0; s < rim.length - 1; s++) {
    // The bottom half mirrors the top.
    const bottom = s >= half
    const stretch = s < half ? s : rim.length - 2 - s
    const groove = GROOVES.includes(stretch) ? 1 : 0
    for (let i = 0; i < 6; i++)
      for (const [end, corner] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) {
        const [r, y, c] = rim[s + end]
        const point = s + end < half ? s + end : rim.length - 1 - (s + end)
        const angle = ((i + corner) * Math.PI) / 3 + Math.PI / 6
        const facing = (i * Math.PI) / 3 + Math.PI / 3 // flat facets all round
        const [out, up] = normalAt(stretch, point)
        position.push(Math.cos(angle) * r, y, Math.sin(angle) * r)
        normal.push(Math.cos(facing) * out, bottom ? -up : up, Math.sin(facing) * out)
        uv.push(Math.cos(angle) * r, Math.sin(angle) * r)
        cap.push(c)
        seam.push(groove)
        worn.push(OUTLINE[point][2])
      }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(position, 3))
  g.setAttribute("normal", new Float32BufferAttribute(normal, 3))
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2))
  g.setAttribute("cap", new Float32BufferAttribute(cap, 1))
  g.setAttribute("seam", new Float32BufferAttribute(seam, 1))
  g.setAttribute("worn", new Float32BufferAttribute(worn, 1))
  g.setAttribute("plate", new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage))
  return g
}

/** The grain of fine brushing, drawn once and shared by every plate. */
function makeGrain() {
  const size = 512
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const lines = Array.from({ length: size }, random)
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) data.set([255 * lines[y], 0, 0, 255], (y * size + x) * 4)
  const texture = new DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}
let grain: DataTexture | undefined

type Shader = { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }

function shapePlate(shader: Shader) {
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>
      attribute float cap;
      attribute float seam;
      attribute float worn;
      attribute vec3 plate;
      varying vec4 vPlate; // seam, glow, worn edge, a number of its own
      varying vec3 vSpot; // x and z on the plate, distance along it
      varying float vHalf;`,
    )
    .replace(
      "#include <beginnormal_vertex>",
      `// Tilted with the slant of the cut, then stretched as the plate is.
      vec3 objectNormal = vec3(normal.x - normal.y * plate.x, normal.y, normal.z - normal.y * plate.y);
      objectNormal *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      objectNormal = normalize(objectNormal);`,
    )
    .replace(
      "#include <begin_vertex>",
      `vec3 transformed = position;
      float wide = length(instanceMatrix[0].xyz);
      float tall = max(length(instanceMatrix[1].xyz), 0.0001);
      transformed.y += (cap + dot(position.xz, plate.xy)) * min(wide, tall * 0.5) / tall;
      float own = fract(float(gl_InstanceID) * 0.6180339887);
      vPlate = vec4(seam, plate.z, worn, own);
      vSpot = vec3(position.xz, transformed.y * tall);
      vHalf = tall * 0.5;
      #ifdef USE_ANISOTROPY
        // Each plate is brushed its own way.
        float turn = floor(own * 37.0) * 1.0471976;
        vUv = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * uv;
      #endif`,
    )
}

/**
 * Precision-made metal: dark brushed titanium, with some plates polished to a mirror. A lit plate
 * stays dark and carries a fine line of light in its channel.
 */
export function makeSteel() {
  const glow = { value: new Color() }
  const steel = new MeshPhysicalMaterial({ metalness: 1, roughness: 0.26, anisotropy: 0.5 })
  steel.onBeforeCompile = (shader) => {
    shapePlate(shader)
    shader.uniforms.uGlow = glow
    shader.uniforms.uGrain = { value: (grain ??= makeGrain()) }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vPlate;
        varying vec3 vSpot;
        varying float vHalf;
        uniform vec3 uGlow;
        uniform sampler2D uGrain;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float mirror = step(0.84, vPlate.w);
        // Cool in tone. The material's own color only tints it.
        diffuseColor.rgb *= mix(vec3(0.3, 0.34, 0.39), vec3(0.82, 0.88, 0.95), mirror);
        diffuseColor.rgb *= 1.0 + vPlate.z * 0.8;
        diffuseColor.rgb *= mix(0.1, 1.0, exp(-max(vHalf - abs(vSpot.z), 0.0) * 0.16)) * (1.0 - vPlate.x * 0.8);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float brushed = texture2D(uGrain, vec2(vSpot.x + vSpot.z * 0.37, vSpot.y + vSpot.z * 0.61) * 0.46 + vPlate.w * 7.31).r;
        roughnessFactor = mix(roughnessFactor + (brushed - 0.5) * 0.09, 0.07, mirror) - vPlate.z * 0.08;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlow * (vPlate.x * vPlate.y * 3.4 + max(vPlate.y - 1.0, 0.0) * 0.04 + step(3.0, vPlate.y) * 1.6); // an eye is lit all over`,
      )
      .replace(
        "#include <opaque_fragment>",
        `// A plate right beside a light would otherwise glow the whole picture white.
        float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        outgoingLight *= min(1.0, 3.2 / max(peak, 0.001));
        #include <opaque_fragment>`,
      )
  }
  return { steel, glow }
}

/** The same shape for the shadow pass. */
export function makeShadow() {
  const shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  shadow.onBeforeCompile = shapePlate
  return shadow
}
