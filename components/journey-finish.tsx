"use client"

// The camera the scene is seen through: glow around anything bright, and lens distortion and
// blur that build up as one structure becomes the next. Only journey-scene.tsx may import this.

import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { HalfFloatType, Vector2, WebGLRenderTarget } from "three"
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js"
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"

const lens = (samples: number) => ({
  defines: { SAMPLES: samples },
  uniforms: {
    tDiffuse: { value: null },
    uShift: { value: 0 },
    uBlur: { value: 0 },
    uAspect: { value: 1 },
    uTime: { value: 0 },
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

type Look = { heat: number; alarm: number; time: number }

export function Finish({ lite, look }: { lite: boolean; look: { current: Look } }) {
  const { gl, scene, camera, size, viewport } = useThree()
  const heat = useRef(0)

  const { composer, bloom, glass } = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: lite ? 0 : 4 })
    const composer = new EffectComposer(gl, target)
    const bloom = new UnrealBloomPass(new Vector2(1, 1), 0, 0.6, 1)
    const glass = new ShaderPass(lens(lite ? 6 : 14))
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
  }, [composer, bloom, glass, size, viewport.dpr, lite])

  // A positive priority takes over drawing from React Three Fiber.
  useFrame((_, delta) => {
    const { alarm, time } = look.current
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
