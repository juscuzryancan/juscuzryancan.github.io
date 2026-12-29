"use client"

// The one 3D scene, kept alive behind every page so that moving between them is a
// transformation instead of a cut. Pages say what it should show with useScene.

import { createContext, useContext, useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { ErrorBoundary } from "@/components/error-boundary"
import { useThreeD } from "@/components/three-d-provider"
import type { Picks } from "@/lib/journey"

const JourneyScene = dynamic(() => import("@/components/journey-flow"), { ssr: false })

type Scene = { picks?: Picks; alert?: boolean; armed?: boolean }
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
  return (
    <SetScene.Provider value={setScene}>
      {enabled && scene && (
        <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-lvh" style={{ background: scene.alert ? "#0a0203" : "#0a0c0d" }}>
          <ErrorBoundary fallback={<FallBackToBasic />}>
            <JourneyScene lite={tier === "lite"} picks={scene.picks} alert={scene.alert} armed={scene.armed} />
          </ErrorBoundary>
        </div>
      )}
      {children}
    </SetScene.Provider>
  )
}
