"use client"

// The one 3D scene, kept alive behind every page so that moving between them is a
// transformation instead of a cut. Pages say what it should show with useScene.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { ErrorBoundary } from "@/components/error-boundary"
import { useThreeD } from "@/components/three-d-provider"
import type { Picks } from "@/lib/journey"

const JourneyScene = dynamic(() => import("@/components/journey-scene"), { ssr: false })

type Scene = { picks?: Picks; alert?: boolean; armed?: boolean }
const Motion = createContext({ paused: false, toggle: () => {} })

/** Anything that keeps moving by itself needs a way to stop it (WCAG 2.2.2). */
export function PauseButton({ className }: { className?: string }) {
  const { enabled } = useThreeD()
  const { paused, toggle } = useContext(Motion)
  if (!enabled) return null
  return (
    <button type="button" onClick={toggle} className={className}>
      {paused ? "Play motion" : "Pause motion"}
    </button>
  )
}

const SetScene = createContext<(scene: Scene) => void>(() => {})

/** `armed` turns the scene into the shooting range. */
export function useScene(alert: boolean, picks?: Picks, armed = false) {
  const set = useContext(SetScene)
  useEffect(() => set({ alert, picks, armed }), [set, alert, picks, armed])
}

function FallBackToBasic() {
  const { fail } = useThreeD()
  useEffect(fail, [fail])
  return null
}

export function SceneHost({ children }: { children: React.ReactNode }) {
  const { enabled, tier } = useThreeD()
  const [scene, setScene] = useState<Scene | null>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    try {
      setPaused(localStorage.getItem("motion") === "paused")
    } catch {} // storage blocked
  }, [])
  useEffect(() => void document.documentElement.classList.toggle("paused", paused), [paused])
  const toggle = useCallback(() => {
    setPaused(!paused)
    try {
      localStorage.setItem("motion", paused ? "playing" : "paused")
    } catch {}
  }, [paused])
  const motion = useMemo(() => ({ paused, toggle }), [paused, toggle])
  return (
    <SetScene.Provider value={setScene}>
      {enabled && scene && (
        <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-lvh" style={{ background: scene.alert ? "#0a0203" : "#0a0c0d" }}>
          <ErrorBoundary fallback={<FallBackToBasic />}>
            <JourneyScene lite={tier === "lite"} picks={scene.picks} alert={scene.alert} armed={scene.armed} paused={paused} />
          </ErrorBoundary>
        </div>
      )}
      <Motion.Provider value={motion}>{children}</Motion.Provider>
    </SetScene.Provider>
  )
}
