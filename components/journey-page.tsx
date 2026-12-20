"use client"

// 3D mode: one structure that rebuilds itself for each section of the page.

import { useEffect, useRef, useState } from "react"
import { PauseButton, useScene } from "@/components/scene-host"
import { DIM, LINK, Title as Heading } from "@/components/steel"
import { useSettle } from "@/hooks/use-settle"
import { ABOUT, EARLIER_ABOUTS, experiences, GITHUB, HEADLINE, LINKEDIN, projects, skills } from "@/lib/content"
import { CHAPTERS, locate, type Pick, type Picks, screenHeight, STARTS, TRANSITION } from "@/lib/journey"
import { cn } from "@/lib/utils"

/** A heading whose letters rise into place one after another as its section arrives (--shown, 0 to 1). */
function Title({ children }: { children: string }) {
  return (
    <Heading>
      <span className="sr-only">{children}</span>
      <span aria-hidden className="-mb-[0.25em] block overflow-hidden pb-[0.25em]">
        {[...children].map((letter, i) => (
          <span
            key={i}
            className="inline-block"
            style={{ transform: `translateY(calc((1 - clamp(0, var(--shown, 1) * 2 - ${i / children.length}, 1)) * 125%))` }}
          >
            {letter}
          </span>
        ))}
      </span>
    </Heading>
  )
}

/** A list item; one is open at a time. In a long list, phones show `aside` only on the open one. */
function Focus({ open, onOpen, title, aside, long, children }: { long?: boolean; open: boolean; onOpen: () => void; title: string; aside: string; children: React.ReactNode }) {
  return (
    <li className={cn("border-l py-2 pl-5 md:py-3 transition-colors duration-500", open ? "border-[#d9a441]" : "border-[#6b736a]")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onOpen}
        className={cn("block w-full text-left transition-colors duration-300 hover:text-[#d9a441]", !open && "text-[#b4bab0]")}
      >
        <span className="block text-xl font-medium">{title}</span>
        <span className={cn("block text-sm", DIM, long && !open && "max-md:hidden")}>{aside}</span>
      </button>
      <div
        className={cn("grid transition-[grid-template-rows,opacity] duration-500", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}
        inert={!open}
      >
        <div className="overflow-hidden">{children}</div>
      </div>
    </li>
  )
}

const goTo = (screens: number, behavior: ScrollBehavior) => window.scrollTo({ top: screens * screenHeight(), behavior })

type ListProps = { at: number; onOpen: (item: number) => void }

/** The current text, with the ones from earlier versions of the site folded below it. */
function About() {
  const [at, setAt] = useState(0)
  return (
    <>
      <Title>About</Title>
      <ul>
        <Focus open={at === 0} onOpen={() => setAt(0)} title="Now" aside="Bay Area, CA">
          <p className="pt-3 leading-relaxed md:text-lg md:leading-relaxed">{ABOUT}</p>
        </Focus>
        {EARLIER_ABOUTS.map((about, i) => (
          <Focus key={about.year} open={at === i + 1} onOpen={() => setAt(i + 1)} title={about.year} aside="From an earlier version of this site">
            {/* Long ones scroll by themselves on short screens; Lenis leaves the wheel alone here. */}
            <div data-lenis-prevent tabIndex={0} role="region" aria-label={`About, ${about.year}`} className="mt-3 max-h-[calc(100svh-26rem)] md:max-h-[calc(100svh-31rem)] min-h-24 overflow-y-auto pr-3">
              <p className="text-sm leading-relaxed">{about.text}</p>
            </div>
          </Focus>
        ))}
      </ul>
    </>
  )
}

function Experience({ at, onOpen }: ListProps) {
  return (
    <>
      <Title>Experience</Title>
      <ul>
        {experiences.map((job, i) => (
          <Focus key={job.id} open={at === i} onOpen={() => onOpen(i)} title={job.company} aside={`${job.title}, ${job.period}`}>
            <p className="pt-3 leading-relaxed">{job.description}</p>
            {job.skills.length > 0 && <p className={cn("hidden pt-2 text-sm leading-relaxed md:block", DIM)}>{job.skills.join(", ")}</p>}
          </Focus>
        ))}
      </ul>
    </>
  )
}

function Projects({ at, onOpen }: ListProps) {
  return (
    <>
      <Title>Projects</Title>
      <ul>
        {projects.map((p, i) => (
          <Focus key={p.id} long open={at === i} onOpen={() => onOpen(i)} title={p.title} aside={p.technologies.join(", ")}>
            <p className="pt-3 leading-relaxed">{p.description}</p>
            <p className="flex gap-6 pt-3">
              {p.demoUrl && <a className={LINK} href={p.demoUrl} target="_blank" rel="noopener noreferrer">Live demo<span className="sr-only"> of {p.title}</span></a>}
              {p.githubUrl && <a className={LINK} href={p.githubUrl} target="_blank" rel="noopener noreferrer">Code<span className="sr-only"> for {p.title}</span></a>}
            </p>
          </Focus>
        ))}
      </ul>
    </>
  )
}

/** The jobs and projects that list a skill. "JavaScript/TypeScript" matches either half, "React" matches "React.js". */
function usedIn(skill: string) {
  const plain = (name: string) => name.toLowerCase().replace(/\.js$/, "")
  const names = skill.split("/").map(plain)
  const lists = (items: string[]) => items.some((item) => names.includes(plain(item)))
  return [
    ...experiences.filter((job) => lists(job.skills)).map((job) => job.company),
    ...projects.filter((p) => lists(p.technologies)).map((p) => p.title),
  ]
}

function Skills({ picked, onPick }: { picked: Pick; onPick: (pick: Pick) => void }) {
  const name = picked && skills[picked.ring].items[picked.item]
  const places = name ? usedIn(name) : []
  return (
    <>
      <Title>Skills</Title>
      <dl className="grid grid-cols-[auto_auto] justify-start gap-x-8 gap-y-7 text-sm md:gap-x-12">
        {skills.map((c, ring) => (
          <div key={c.name}>
            <dt className={cn("mb-2 text-sm", DIM)}>{c.name}</dt>
            {c.items.map((s, item, all) => {
              const on = picked?.ring === ring && picked.item === item
              return (
                <dd key={s}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => onPick(on ? null : { ring, item, count: all.length })}
                    className={cn("py-0.5 text-left leading-relaxed transition-colors hover:text-[#d9a441] md:text-base", on && "text-[#d9a441] underline underline-offset-4")}
                  >
                    {s}
                  </button>
                </dd>
              )
            })}
          </div>
        ))}
      </dl>
      <p aria-live="polite" className={cn("mt-6 min-h-12 text-sm leading-relaxed", DIM)}>
        {places.length > 0 && `${name}: used in ${places.join(", ").replace("This website", "this website")}`}
      </p>
    </>
  )
}

export default function JourneyPage() {
  useSettle()
  const [chapter, setChapter] = useState(0)
  const [menu, setMenu] = useState(false)
  const [picks, setPicks] = useState<Picks>({ skill: null, job: 0, project: 0 })
  useScene(false, picks)
  const pick = (change: Partial<Picks>) => setPicks((p) => ({ ...p, ...change }))
  const panels = useRef<(HTMLDivElement | null)[]>([])
  const backing = useRef<HTMLDivElement>(null)

  // Links such as /#projects.
  useEffect(() => {
    const linked = CHAPTERS.findIndex((c) => `#${c.id}` === window.location.hash)
    if (linked > 0) goTo(STARTS[linked] + 0.02, "instant")
  }, [])

  // Text is only on screen while its chapter holds still; the space between belongs to the scene.
  useEffect(() => {
    const update = () => {
      const screens = window.scrollY / screenHeight()
      const here = locate(screens)
      setChapter(here.change > 0.5 ? here.chapter + 1 : here.chapter)
      let most = 0
      panels.current.forEach((el, i) => {
        if (!el) return
        const before = STARTS[i] - screens
        const after = screens - STARTS[i] - CHAPTERS[i].hold
        const away = i === CHAPTERS.length - 1 ? before : Math.max(before, after)
        const shown = Math.min(1, Math.max(0, 1 - away / 0.22))
        el.style.opacity = String(Math.min(1, shown * 1.6))
        el.style.setProperty("--shown", String(shown))
        most = Math.max(most, shown)
        // Hidden by opacity alone, so screen readers can still read the whole page in order.
        el.style.pointerEvents = shown < 0.5 ? "none" : "auto"
        el.style.transform = `translate3d(0, ${(before > after ? 1 : -1) * (1 - shown) * 40}px, 0)`
      })
      // Ahead of the text on the way in, and behind it on the way out.
      backing.current!.style.opacity = String(Math.min(1, most * 2.5))
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])

  // Tabbing to something in another section goes there.
  const reveal = (i: number) => {
    if (panels.current[i]?.style.opacity !== "1") goTo(STARTS[i] + 0.02, "instant")
  }

  const content = [
    <>
      <h1 className="text-4xl font-medium tracking-tight md:text-6xl">Ryan Riley Puzon</h1>
      <p className={cn("mt-3 text-lg", DIM)}>{HEADLINE}</p>
    </>,
    <About />,
    <Skills picked={picks.skill} onPick={(skill) => pick({ skill })} />,
    <Experience at={picks.job} onOpen={(job) => pick({ job })} />,
    <Projects at={picks.project} onOpen={(project) => pick({ project })} />,
    <>
      <Title>Contact</Title>
      <p className="flex gap-8 text-lg">
        <a className={LINK} href={GITHUB}>GitHub</a>
        <a className={LINK} href={LINKEDIN}>LinkedIn</a>
      </p>
    </>,
  ]

  return (
    <div className="appear relative text-[#dfe3da]">
      <style>{"html{scroll-behavior:auto}@keyframes appear{from{opacity:0}}.appear{animation:appear 1.2s ease-out}"}</style>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-lvh">
        {/* Backing for the text, on the left or along the bottom on phones. */}
        <div ref={backing} className="absolute inset-0 bg-gradient-to-t from-[#0a0c0d] via-[#0a0c0d]/80 via-60% to-transparent to-85% md:via-50% md:bg-gradient-to-r md:from-[#0a0c0d]/90 md:via-[#0a0c0d]/40 md:to-60%" />
      </div>

      <nav aria-label="Sections" onKeyDown={(e) => e.key === "Escape" && setMenu(false)} className="fixed inset-x-0 top-0 z-20 text-sm">
        <div className="flex items-center justify-between gap-6 bg-[#0a0c0d]/90 px-5 md:bg-transparent md:bg-gradient-to-b md:from-[#0a0c0d] md:via-[#0a0c0d]/90 md:via-60% md:to-transparent md:px-14 md:pb-8 md:pt-4">
          <button
            type="button"
            aria-expanded={menu}
            aria-controls="menu"
            onClick={() => setMenu(!menu)}
            className="flex h-12 items-center gap-3 md:hidden"
          >
            <span aria-hidden className="grid gap-1.5">
              <span className={cn("h-0.5 w-5 bg-current transition-transform", menu && "translate-y-1 rotate-45")} />
              <span className={cn("h-0.5 w-5 bg-current transition-transform", menu && "-translate-y-1 -rotate-45")} />
            </span>
            <span className="sr-only">Menu, now at </span>
            {CHAPTERS[chapter].name}
          </button>
          <ul
            id="menu"
            className={cn(
              "absolute inset-x-0 top-12 border-y border-[#343a35] bg-[#0a0c0d] px-5 py-2 text-lg md:static md:flex md:gap-x-8 md:border-0 md:bg-transparent md:p-0 md:text-sm",
              !menu && "hidden",
            )}
          >
            {CHAPTERS.map((c, i) => (
              <li key={c.id}>
                <a
                  href={`#${c.id}`}
                  aria-current={chapter === i ? "true" : undefined}
                  onClick={(e) => {
                    e.preventDefault()
                    setMenu(false)
                    goTo(STARTS[i] + 0.02, "smooth")
                  }}
                  className={cn(
                    "block py-3 underline-offset-8 transition-colors hover:text-[#d9a441]",
                    chapter === i ? "text-[#d9a441] underline" : "text-[#b4bab0]",
                  )}
                >
                  {c.name}
                </a>
              </li>
            ))}
          </ul>
          <PauseButton className="h-12 text-[#b4bab0] transition-colors hover:text-[#d9a441]" />
        </div>
      </nav>

      <main id="journey">
      {CHAPTERS.map((c, i) => (
        <section
          key={c.id}
          id={c.id}
          aria-label={c.name}
          onFocus={() => reveal(i)}
          className="relative"
          style={{ height: `${(c.hold + (i < CHAPTERS.length - 1 ? TRANSITION : 1)) * 100}vh` }}
        >
          <div className="sticky top-0 flex h-svh flex-col justify-end p-5 pb-6 md:justify-center md:p-14">
            <div ref={(el) => void (panels.current[i] = el)} className={cn(
                "w-full max-w-md",
                // The tallest lists reach above the page's backing on phones, so they bring their own.
                ["about", "skills", "experience", "projects"].includes(c.id) && "max-md:bg-[#0a0c0d]/85 max-md:shadow-[0_0_20px_20px_rgba(10,12,13,0.85)]",
              )}>
              {content[i]}
            </div>
          </div>
        </section>
      ))}
      </main>
    </div>
  )
}
