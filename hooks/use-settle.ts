"use client"

import { useEffect } from "react"
import Lenis from "lenis"
import { CHAPTERS, locate, screenHeight, STARTS } from "@/lib/journey"

const IDLE_MS = 110
/** How far into a transition counts as meaning to go through with it; less than this slides back. */
const COMMIT = 0.1

/** Gives mouse wheels weight, and never rests between chapters: once scrolling stops in a transition, glide on the way it was heading. */
export function useSettle() {
  useEffect(() => {
    let idle = 0
    let frame = 0
    let touching = false
    let last = window.scrollY
    let down = true
    let height = screenHeight()
    let wheeled = 0
    const lenis = new Lenis({ autoRaf: true, lerp: 0.12, allowNestedScroll: true })

    const stop = () => {
      cancelAnimationFrame(frame)
      frame = 0
    }

    const glide = (to: number) => {
      // Take over from whatever is left of the wheel's own momentum.
      lenis.scrollTo(window.scrollY, { immediate: true })
      const from = window.scrollY
      const screens = Math.abs(to - from) / screenHeight()
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      const duration = still ? 1 : 450 + screens * 650
      const start = performance.now()
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - start) / duration))
        // Quick to pick up from the scroll it continues, then a long soft landing.
        const eased = 1 - (1 - p) ** 3 * (1 + p * 0.6)
        window.scrollTo({ top: from + (to - from) * eased, behavior: "instant" })
        frame = p < 1 ? requestAnimationFrame(step) : 0
      }
      frame = requestAnimationFrame(step)
    }

    const settle = () => {
      if (touching || frame) return
      const { chapter, change } = locate(window.scrollY / screenHeight())
      if (change <= 0) return
      const onward = down ? change > COMMIT : change > 1 - COMMIT
      const screens = onward ? STARTS[chapter + 1] + 0.02 : STARTS[chapter] + CHAPTERS[chapter].hold + CHAPTERS[chapter].dive - 0.02
      glide(screens * screenHeight())
    }
    const wait = () => {
      clearTimeout(idle)
      idle = window.setTimeout(settle, IDLE_MS)
    }

    // Don't wait for the last slow pixels of a wheel's momentum before gliding on.
    const slowing = () => {
      if (lenis.isScrolling === "smooth" && Math.abs(lenis.velocity) < 4 && performance.now() - wheeled > IDLE_MS) settle()
    }
    const scroll = () => {
      if (!frame && window.scrollY !== last) down = window.scrollY > last
      last = window.scrollY
      wait()
    }
    // Resizing the window changes the page's height: stay at the same point in it.
    const resize = () => {
      const now = screenHeight()
      if (Math.abs(now - height) < 1) return
      stop()
      window.scrollTo({ top: (last / height) * now, behavior: "instant" })
      height = now
    }
    // The visitor always wins: any input of theirs stops the glide.
    const interrupt = () => {
      stop()
      wait()
    }
    const wheel = () => {
      wheeled = performance.now()
      interrupt()
    }
    const touchStart = () => {
      touching = true
      stop()
    }
    const touchEnd = (e: TouchEvent) => {
      touching = e.touches.length > 0
      wait()
    }

    const passive = { passive: true }
    window.addEventListener("scroll", scroll, passive)
    window.addEventListener("resize", resize)
    window.addEventListener("wheel", wheel, passive)
    lenis.on("scroll", slowing)
    window.addEventListener("keydown", interrupt)
    window.addEventListener("pointerdown", interrupt, passive)
    window.addEventListener("touchstart", touchStart, passive)
    window.addEventListener("touchend", touchEnd, passive)
    window.addEventListener("touchcancel", touchEnd, passive)
    return () => {
      stop()
      clearTimeout(idle)
      window.removeEventListener("scroll", scroll)
      window.removeEventListener("resize", resize)
      window.removeEventListener("wheel", wheel)
      lenis.destroy()
      window.removeEventListener("keydown", interrupt)
      window.removeEventListener("pointerdown", interrupt)
      window.removeEventListener("touchstart", touchStart)
      window.removeEventListener("touchend", touchEnd)
      window.removeEventListener("touchcancel", touchEnd)
    }
  }, [])
}
