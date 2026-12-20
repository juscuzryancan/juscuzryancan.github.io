"use client"

// The easter egg's controls and readouts, over the 3D scene. The range itself is drawn by
// journey-range.tsx; this must not import three.

import { useCallback, useEffect, useReducer, useRef, useState } from "react"
import { DIM, LINK } from "@/components/steel"
import { letGo, newRound, range, ROUND_SECONDS, takeMouse } from "@/lib/range"
import { cn } from "@/lib/utils"

const BEST = "range-best"
const SENSITIVITY = "range-sensitivity"
const MOVES = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]

const CSS = `
/* Shots still being fired as time runs out must not press the buttons that appear. */
@keyframes hold-fire { from, to { pointer-events: none } }
.hold-fire { animation: hold-fire .8s }
@keyframes hit-mark { from { opacity: 1 } to { opacity: 0; transform: rotate(45deg) scale(1.5) } }
@keyframes menu { from { opacity: 0 } }
.menu { animation: menu .2s .35s backwards }
.hit-mark { transform: rotate(45deg); animation: hit-mark .22s ease-out forwards }
`

const load = (key: string, fallback: number) => {
  try {
    return Number(localStorage.getItem(key)) || fallback
  } catch {
    return fallback // storage blocked
  }
}
const save = (key: string, value: number) => {
  try {
    localStorage.setItem(key, String(value))
  } catch {}
}

const score = () => (range.hits ? Math.round((range.hits * range.hits * 100) / (range.hits + range.misses)) : 0)
const accuracy = () => (range.hits + range.misses ? `${Math.round((range.hits / (range.hits + range.misses)) * 100)}%` : "-")

function Figure({ name, value }: { name: string; value: string | number }) {
  return (
    <div>
      <dt className={cn("text-sm", DIM)}>{name}</dt>
      <dd className="text-3xl font-medium tabular-nums">{value}</dd>
    </div>
  )
}

const Key = ({ name, does }: { name: string; does: string }) => (
  <div className="flex gap-6">
    <dt className="w-28 shrink-0 text-[#d9a441]">{name}</dt>
    <dd>{does}</dd>
  </div>
)

export default function ShootingRange({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [phase, setPhase] = useState<"ready" | "running" | "paused" | "done">("ready")
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const [marker, setMarker] = useState(0)
  const [best, setBest] = useState(0)
  const [record, setRecord] = useState(false)
  const [sensitivity, setSensitivity] = useState(1)
  const [refused, setRefused] = useState(false)
  const speed = useRef(1)

  // A modal dialog keeps focus inside. The page must not scroll under it.
  useEffect(() => {
    const root = document.documentElement
    const el = dialog.current!
    newRound()
    setBest(load(BEST, 0))
    setSensitivity((speed.current = load(SENSITIVITY, 1)))
    el.showModal()
    el.focus() // rather than the first button
    root.style.overflow = "hidden"
    return () => {
      root.style.overflow = ""
      range.playing = false
      range.changed = () => {}
      letGo()
      // Only if really gone: React runs this once extra in development.
      setTimeout(() => !el.isConnected && document.pointerLockElement && document.exitPointerLock())
    }
  }, [])

  useEffect(() => {
    range.changed = (hit) => {
      if (hit) setMarker((n) => n + 1)
      if (range.left === 0) {
        const before = load(BEST, 0)
        setBest(before)
        setRecord(score() > before)
        if (score() > before) save(BEST, score())
        setPhase("done")
        document.exitPointerLock()
      }
      refresh()
    }
    const clock = setInterval(() => range.playing && refresh(), 100)

    // Having the mouse is what playing means: the browser gives it back on Escape or a switch of window.
    const locked = () => {
      const mine = document.pointerLockElement !== null
      range.playing = mine && range.left > 0
      letGo()
      if (mine) setRefused(false)
      setPhase(mine ? "running" : range.left === 0 ? "done" : "paused")
    }
    const look = (e: MouseEvent) => {
      // Browsers sometimes report one huge jump.
      if (!range.playing || Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return
      const turn = 0.0019 * speed.current * (range.aiming ? 0.6 : 1)
      range.yaw -= e.movementX * turn
      range.pitch = Math.min(1.35, Math.max(-1.2, range.pitch - e.movementY * turn))
    }
    const press = (e: MouseEvent) => {
      if (!range.playing) return
      if (e.button === 0) range.trigger = range.pressed = true
      if (e.button === 2) range.aiming = true
    }
    const release = (e: MouseEvent) => {
      if (e.button === 0) range.trigger = false
      if (e.button === 2) range.aiming = false
    }
    const down = (e: KeyboardEvent) => {
      if (!range.playing || e.metaKey || e.ctrlKey || e.altKey) return
      if (!MOVES.includes(e.code)) return
      range.keys.add(e.code)
      e.preventDefault()
    }
    const up = (e: KeyboardEvent) => void range.keys.delete(e.code)
    if (document.pointerLockElement) locked() // since the click on the plates
    document.addEventListener("pointerlockchange", locked)
    document.addEventListener("mousemove", look)
    document.addEventListener("mousedown", press)
    document.addEventListener("mouseup", release)
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", letGo)
    return () => {
      clearInterval(clock)
      document.removeEventListener("pointerlockchange", locked)
      document.removeEventListener("mousemove", look)
      document.removeEventListener("mousedown", press)
      document.removeEventListener("mouseup", release)
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", letGo)
    }
  }, [])

  const play = useCallback(async () => {
    try {
      await takeMouse()
    } catch {
      setRefused(true) // Chrome makes you wait a second after Escape.
    }
  }, [])

  const again = () => {
    newRound()
    void play()
  }
  const leave = () => dialog.current!.close()

  const { hits, left } = range
  return (
    <dialog
      ref={dialog}
      aria-label="Shooting range"
      tabIndex={-1}
      onClose={onClose}
      onCancel={(e) => (range.playing || document.pointerLockElement) && e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      data-lenis-prevent
      className={cn("m-0 h-dvh max-h-none w-screen max-w-none select-none overflow-hidden border-0 bg-transparent p-0 text-[#dfe3da] outline-none backdrop:bg-transparent", phase === "running" && "cursor-none")}
    >
      <style>{CSS}</style>

      {(phase === "running" || phase === "paused") && (
        <dl className="absolute left-14 top-8 flex gap-12 bg-[#0a0c0d]/80 px-6 py-3">
          <Figure name="Time" value={left.toFixed(1)} />
          <Figure name="Hits" value={hits} />
          <Figure name="Accuracy" value={accuracy()} />
        </dl>
      )}

      {phase === "running" && !range.started && (
        <div className="absolute inset-x-0 bottom-8 mx-auto w-max bg-[#0a0c0d]/85 px-6 py-3 text-center">
          <p>Fire to start the clock</p>
          <p className={cn("mt-1 text-sm", DIM)}>WASD to move, right click to aim, Esc to pause</p>
        </div>
      )}

      {phase === "running" ? (
        <div aria-hidden className="absolute left-1/2 top-1/2">
          {/* Light on dark, so it shows against any plate. */}
          <svg width="44" height="44" viewBox="-22 -22 44 44" className="absolute -left-[22px] -top-[22px]">
            {[["#0a0c0d", 4], ["#ffd27a", 1.6]].map(([color, width]) => (
              <path key={color} d="M0-14V-6M0 14V6M-14 0H-6M14 0H6M-.5 0H.5" stroke={color as string} strokeWidth={width} fill="none" />
            ))}
          </svg>
          {marker > 0 && (
            <svg key={marker} width="44" height="44" viewBox="-22 -22 44 44" className="hit-mark absolute -left-[22px] -top-[22px]">
              <path d="M0-20V-9M0 20V9M-20 0H-9M20 0H9" stroke="#fff" strokeWidth="2.5" />
            </svg>
          )}
        </div>
      ) : (
        <div className="menu absolute inset-0 grid place-items-center bg-[#0a0c0d]/60">
          <div className="w-full max-w-lg bg-[#0a0c0d]/90 p-10">
            {phase === "done" ? (
              <div role="status">
                <h2 className="text-5xl font-medium tracking-tight">{score()} points</h2>
                <p className={cn("mt-3", DIM)}>{record ? (best ? `A new best, up from ${best}.` : "Your first score to beat.") : `Your best is ${best}.`}</p>
                <p className="mt-6 leading-relaxed">
                  {hits} {hits === 1 ? "plate" : "plates"} in {ROUND_SECONDS} seconds, at {accuracy()} accuracy.
                </p>
              </div>
            ) : (
              <>
                <h2 className="text-5xl font-medium tracking-tight">{phase === "paused" ? "Paused" : "Range"}</h2>
                <p className={cn("mt-3", DIM)}>
                  {ROUND_SECONDS} seconds. Misses cost you.{best > 0 && ` Your best is ${best}.`}
                </p>
                <dl className="mt-6 space-y-1.5">
                  <Key name="Mouse" does="Look" />
                  <Key name="Left click" does="Fire, or hold" />
                  <Key name="Right click" does="Aim down the sight" />
                  <Key name="W A S D" does="Move" />
                  <Key name="Esc" does="Pause" />
                </dl>
              </>
            )}
            <label className="mt-7 flex items-center gap-6">
              <span className="w-28 shrink-0">Sensitivity</span>
              <input
                type="range"
                min={0.2}
                max={3}
                step={0.1}
                value={sensitivity}
                onChange={(e) => {
                  speed.current = Number(e.target.value)
                  setSensitivity(speed.current)
                  save(SENSITIVITY, speed.current)
                }}
                className="flex-1 accent-[#d9a441]"
              />
              <span className="w-8 tabular-nums">{sensitivity.toFixed(1)}</span>
            </label>
            <p className={cn("mt-8 flex gap-8 text-lg", phase === "done" && "hold-fire")}>
              <button type="button" onClick={phase === "done" ? again : play} className={LINK}>
                {phase === "done" ? "Go again" : phase === "paused" ? "Resume" : "Start"}
              </button>
              <button type="button" onClick={leave} className={LINK}>Back to the site</button>
            </p>
            <p role="status" className={cn("mt-4 min-h-6 text-sm", DIM)}>{refused && "The browser didn't hand over the mouse. Try again in a second."}</p>
          </div>
        </div>
      )}
    </dialog>
  )
}
