"use client"

// The camera the scene is seen through: shade in the crevices, a shallow depth of field, glow
// around anything bright, and lens distortion and blur that build up between structures. Only journey-scene.tsx may import this.

import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { DepthTexture, HalfFloatType, type PerspectiveCamera, Vector2, WebGLRenderTarget } from "three"
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js"
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"

const lens = (samples: number, deep: boolean): { defines: Record<string, number>; uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string } => ({
  defines: deep ? { SAMPLES: samples, DEEP: 1 } : { SAMPLES: samples },
  uniforms: {
    tDiffuse: { value: null },
    uShift: { value: 0 },
    uBlur: { value: 0 },
    uAspect: { value: 1 },
    uTime: { value: 0 },
    tDepth: { value: null },
    uNear: { value: 0.5 },
    uFar: { value: 220 },
    uFocus: { value: 40 },
    uDof: { value: 0 },
    uPerUnit: { value: 1000 },
    uTexel: { value: new Vector2() },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`,
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uShift, uBlur, uAspect, uTime;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    #ifdef DEEP
      uniform sampler2D tDepth;
      uniform float uNear, uFar, uFocus, uDof, uPerUnit;
      uniform vec2 uTexel;
      float away(vec2 uv) { return uNear * uFar / (uFar - texture2D(tDepth, uv).x * (uFar - uNear)); }
      // How far out of focus, as a radius in pixels.
      float soft(float z) { return clamp(abs(z - uFocus) / z - 0.12, 0.0, 1.0) * uDof; }
      // Shade where a point sits deeper than its neighbors on both sides.
      float crevice(vec2 uv, float z, float spin) {
        float reach = clamp(1.3 * uPerUnit / z, 3.0, 48.0);
        float shade = 0.0;
        for (int i = 0; i < 4; i++) {
          float a = spin + float(i) * 0.7854;
          vec2 o = vec2(cos(a), sin(a)) * reach * (0.3 + 0.7 * fract(float(i) * 0.618)) * uTexel;
          float one = z - away(uv + o);
          float two = z - away(uv - o);
          float close = 1.0 - smoothstep(2.0, 6.0, max(abs(one), abs(two)));
          shade += clamp((one + two) * 1.1, 0.0, 1.0) * close;
        }
        return shade / 4.0;
      }
    #endif
    void main() {
      vec2 out2 = vUv - 0.5;
      float r2 = dot(out2 * vec2(uAspect, 1.0), out2 * vec2(uAspect, 1.0)) / (0.25 * (uAspect * uAspect + 1.0));
      float grain = hash(gl_FragCoord.xy + fract(uTime) * 61.0);
      // Both grow toward the edges, so the middle of the picture stays sharp.
      float reach = uBlur * r2;
      float split = uShift * r2;
      vec3 color;
      if (uBlur < 0.002) {
        color.r = texture2D(tDiffuse, vUv + out2 * split).r;
        color.g = texture2D(tDiffuse, vUv).g;
        color.b = texture2D(tDiffuse, vUv - out2 * split).b;
        #ifdef DEEP
          float z = away(vUv);
          float blur = soft(z);
          // Spreads the samples of neighboring pixels evenly, so few of them don't look like noise.
          float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          color *= 1.0 - 0.75 * crevice(vUv, z, grain * 3.14) * (1.0 - smoothstep(60.0, 110.0, z));
          if (blur > 0.6) {
            vec3 sum = color;
            float total = 1.0;
            for (int i = 0; i < 12; i++) {
              float r = sqrt((float(i) + 0.5) / 12.0) * blur;
              float a = float(i) * 2.39996 + dither * 6.283;
              vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
              float zs = away(uv);
              // Something sharp in front doesn't bleed into the blur behind it.
              float spread = zs > z ? min(soft(zs), blur) : soft(zs);
              float weight = smoothstep(r - 1.0, r + 1.0, spread);
              sum += texture2D(tDiffuse, uv).rgb * weight;
              total += weight;
            }
            color = mix(color, sum / total, smoothstep(0.6, 2.0, blur));
          }
        #endif
      } else {
        // Smear outward, with red and blue pulled to either end of the streak.
        vec3 sum = vec3(0.0);
        vec3 total = vec3(0.0);
        for (int i = 0; i < SAMPLES; i++) {
          float k = (float(i) + grain) / float(SAMPLES);
          vec3 weight = vec3(1.0 - k, 1.0 - abs(k * 2.0 - 1.0) * 0.5, k) + 0.25;
          sum += texture2D(tDiffuse, vUv - out2 * (k * reach + (k - 0.5) * split * 2.0)).rgb * weight;
          total += weight;
        }
        color = sum / total;
      }
      color *= 1.0 - 0.35 * r2;
      gl_FragColor = vec4(color, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      // Hides banding in the dark gradients.
      gl_FragColor.rgb += (grain - 0.5) / 90.0;
    }`,
})

type Look = { heat: number; alarm: number; time: number; focus: number; range: number }

export function Finish({ lite, look }: { lite: boolean; look: { current: Look } }) {
  const { gl, scene, camera, size, viewport } = useThree()
  const heat = useRef(0)

  const { composer, bloom, glass } = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: lite ? 0 : 4 })
    const composer = new EffectComposer(gl, target)
    // The scene is always drawn into this one, since nothing swaps the two.
    if (!lite) composer.readBuffer.depthTexture = new DepthTexture(1, 1)
    const bloom = new UnrealBloomPass(new Vector2(1, 1), 0, 0.6, 1)
    const glass = new ShaderPass(lens(lite ? 6 : 14, !lite))
    glass.needsSwap = false
    glass.uniforms.tDepth.value = composer.readBuffer.depthTexture
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(bloom)
    composer.addPass(glass)
    return { composer, bloom, glass }
  }, [gl, scene, camera, lite])

  useEffect(
    () => () => {
      composer.passes.forEach((pass) => pass.dispose())
      composer.dispose()
    },
    [composer],
  )

  useEffect(() => {
    composer.setPixelRatio(viewport.dpr)
    composer.setSize(size.width, size.height)
    // Glow is soft, so nobody can tell it is worked out at a quarter of the size.
    bloom.setSize((size.width * viewport.dpr) / 2, (size.height * viewport.dpr) / 2)
    glass.uniforms.uAspect.value = size.width / size.height
    glass.uniforms.uTexel.value.set(1 / (size.width * viewport.dpr), 1 / (size.height * viewport.dpr))
  }, [composer, bloom, glass, size, viewport.dpr, lite])

  // A positive priority takes over drawing from React Three Fiber.
  useFrame((_, delta) => {
    const { alarm, time, focus, range } = look.current
    const { fov, near, far } = camera as PerspectiveCamera
    const tall = size.height * viewport.dpr
    glass.uniforms.uNear.value = near
    glass.uniforms.uFar.value = far
    glass.uniforms.uFocus.value = focus
    glass.uniforms.uPerUnit.value = tall / 2 / Math.tan((fov * Math.PI) / 360)
    glass.uniforms.uDof.value = (1 - range) * tall * 0.01
    heat.current += (look.current.heat - heat.current) * (1 - Math.exp(-7 * delta))
    const h = heat.current
    bloom.strength = 0.28 + h * 0.22 + alarm * 0.12
    glass.uniforms.uShift.value = 0.0015 + h * 0.011 + alarm * 0.003
    glass.uniforms.uBlur.value = h * 0.13
    glass.uniforms.uTime.value = time
    composer.render(delta)
  }, 1)

  return null
}
