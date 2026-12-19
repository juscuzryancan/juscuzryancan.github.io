"use client"

// Decides whether a visitor gets the 3D site. Everyone does, except on devices that can't run it,
// for people who ask their system for reduced motion, and on screens too short for a section
// to fit (phones on their side, or zoomed in): they get the basic page, which scrolls normally.
// Must not import three.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { useDeviceTier, type DeviceTier } from "@/hooks/use-device-tier"

type ThreeD = {
  /** False until the device has been checked. */
  enabled: boolean
  /** Quality to render 3D at; "none" for the basic page, null while undecided. */
  tier: DeviceTier | null
  /** 3D couldn't start: show the basic page. */
  fail: () => void
}

const ThreeDContext = createContext<ThreeD>({ enabled: false, tier: null, fail: () => {} })

export const useThreeD = () => useContext(ThreeDContext)

export function ThreeDProvider({ children }: { children: React.ReactNode }) {
  const deviceTier = useDeviceTier()
  const [failed, setFailed] = useState(false)
  const [unsuited, setUnsuited] = useState(false)

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce), (max-height: 32em)")
    const update = () => setUnsuited(query.matches)
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])

  const fail = useCallback(() => setFailed(true), [])
  const tier = deviceTier !== null && (failed || unsuited) ? "none" : deviceTier
  const enabled = tier !== null && tier !== "none"

  // app/layout.tsx hides the page until we know which version to show.
  useEffect(() => {
    if (tier !== null) document.documentElement.classList.remove("deciding")
  }, [tier])

  const value = useMemo(() => ({ enabled, tier, fail }), [enabled, tier, fail])
  return <ThreeDContext.Provider value={value}>{children}</ThreeDContext.Provider>
}
