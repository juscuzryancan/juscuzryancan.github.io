"use client"

// The 404 page: the site's machine going into alarm.

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { PauseButton, useScene } from "@/components/scene-host"
import { useThreeD } from "@/components/three-d-provider"
import { ALARM_SECONDS } from "@/lib/journey"
import { cn } from "@/lib/utils"


// Under one flash a second: faster red flashing can trigger seizures (the limit is three).
const CSS = `
@keyframes alarm { 0%, 100% { opacity: .12 } 18% { opacity: 1 } 60% { opacity: .25 } }
@keyframes tape { to { transform: translateX(-50%) } }
@keyframes tear {
  0%, 86%, 100% { transform: none; clip-path: inset(0) }
  88% { transform: translateX(-.09em); clip-path: inset(12% 0 55% 0) }
  92% { transform: translateX(.12em); clip-path: inset(58% 0 14% 0) }
  96% { transform: translateX(-.05em); clip-path: inset(34% 0 38% 0) }
}
.alarm { animation: alarm ${ALARM_SECONDS}s ease-out infinite }
.tape { animation: tape 40s linear infinite }
.tear { animation: tear ${ALARM_SECONDS * 2}s steps(1) infinite }
html.paused :is(.alarm, .tape, .tear) { animation-play-state: paused }
@media (prefers-reduced-motion: reduce) { .alarm, .tape, .tear { animation: none } .alarm { opacity: .5 } }
`

function Tape({ reverse, className }: { reverse?: boolean; className: string }) {
  return (
    <div aria-hidden className={cn("absolute inset-x-0 overflow-hidden whitespace-nowrap bg-[#ff2a1a] py-1.5 text-sm font-bold text-black", className)}>
      <div className="tape w-max" style={reverse ? { animationDirection: "reverse" } : undefined}>
        {Array.from({ length: 24 }, (_, i) => (
          <span key={i} className="px-6">Error 404<span className="pl-12">Page not found</span></span>
        ))}
      </div>
    </div>
  )
}

export default function AlertPage() {
  const { enabled } = useThreeD()
  const router = useRouter()
  // Leaving: the alarm stops and the page clears while the sphere rebuilds itself for the homepage.
  const [leaving, setLeaving] = useState(false)
  useScene(!leaving)

  const leave = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return // opening in a new tab
    e.preventDefault()
    if (leaving) return
    setLeaving(true)
    setTimeout(() => router.push("/"), enabled ? 1100 : 400)
  }

  return (
    <main className={cn("fixed inset-0 z-[60] overflow-hidden text-[#ffe9e6]", !enabled && "bg-[#0a0203]")}>
      <style>{CSS}</style>
      <div aria-hidden className={cn("pointer-events-none absolute inset-0 transition-opacity duration-700", leaving && "opacity-0")}>
      <div
        className="alarm absolute inset-0"
        style={{ background: "radial-gradient(ellipse at center, transparent 35%, rgba(255,30,15,.6) 115%)" }}
      />
      </div>
      {/* Backing for the text, on the left or along the bottom on phones. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0203] via-[#0a0203]/85 via-50% to-transparent to-75% transition-opacity duration-700 md:bg-gradient-to-r md:from-[#0a0203]/90 md:via-[#0a0203]/70 md:via-30% md:to-60%",
          leaving && "opacity-0",
        )}
      />
      <Tape className={cn("top-0 transition-transform duration-500 ease-in", leaving && "-translate-y-full")} />
      <Tape className={cn("bottom-0 transition-transform duration-500 ease-in", leaving && "translate-y-full")} reverse />

      <PauseButton className="absolute bottom-12 right-5 z-10 bg-[#0a0203] px-3 py-2 text-sm hover:underline md:right-14" />
      <div className={cn("absolute inset-0 flex flex-col justify-end p-5 pb-28 transition-opacity duration-500 md:justify-center md:p-14", leaving && "opacity-0")}>
        <p className="flex items-center gap-3 text-lg font-medium text-[#ff8a7d]">
          <span aria-hidden className="alarm h-3 w-3 bg-[#ff2a1a]" />
          System error
        </p>
        <h1 className="relative my-2 w-max text-8xl font-bold leading-none tracking-tighter md:text-[13rem]">
          <span aria-hidden className="tear absolute inset-0 text-[#ff2a1a]">404</span>
          <span className="tear relative" style={{ animationDelay: "60ms" }}>404</span>
        </h1>
        <p className="max-w-sm text-lg leading-relaxed">This page doesn&apos;t exist, or it has been moved.</p>
        <Link
          href="/"
          onClick={leave}
          className="mt-8 w-max border border-[#ff4a3a] bg-black/40 px-5 py-3 transition-colors hover:bg-[#ff2a1a] hover:text-black"
        >
          Back to the homepage
        </Link>
      </div>
    </main>
  )
}
