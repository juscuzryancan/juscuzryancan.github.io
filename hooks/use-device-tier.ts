"use client"

import { useEffect, useState } from "react"

/**
 * - "full": capable device
 * - "lite": phones and weaker computers; 3D at lower quality
 * - "none": the basic page; three.js is never downloaded
 * - null:   not determined yet (SSR / first render)
 */
export type DeviceTier = "full" | "lite" | "none"

type NavigatorExtras = Navigator & {
  deviceMemory?: number
  connection?: { saveData?: boolean; effectiveType?: string }
}

/** True only for a real GPU; software-rendered WebGL is too slow to be worth it. */
function hasGpu() {
  try {
    const c = document.createElement("canvas")
    const opts = { failIfMajorPerformanceCaveat: true }
    const gl = (c.getContext("webgl2", opts) || c.getContext("webgl", opts)) as WebGLRenderingContext | null
    const info = gl?.getExtension("WEBGL_debug_renderer_info")
    const renderer = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ""
    // Release the probe context right away; browsers cap live contexts.
    gl?.getExtension("WEBGL_lose_context")?.loseContext()
    return !!gl && !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer)
  } catch {
    return false
  }
}

function detectDeviceTier(): DeviceTier {
  const nav = navigator as NavigatorExtras
  const memory = nav.deviceMemory ?? 8 // Safari/Firefox don't expose it
  const cores = nav.hardwareConcurrency ?? 8
  const conn = nav.connection
  const slowNetwork = conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g"

  if (!hasGpu() || conn?.saveData || slowNetwork || memory <= 2 || cores <= 2) return "none"

  const coarsePointer = window.matchMedia("(pointer: coarse)").matches
  if (coarsePointer || memory <= 4 || cores <= 4) return "lite"

  return "full"
}

export function useDeviceTier(): DeviceTier | null {
  const [tier, setTier] = useState<DeviceTier | null>(null)
  useEffect(() => setTier(detectDeviceTier()), [])
  return tier
}
