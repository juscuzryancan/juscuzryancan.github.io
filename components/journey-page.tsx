"use client"

// 3D mode: one structure that rebuilds itself for each section of the page.

import { useEffect, useRef, useState } from "react"
import { useScene } from "@/components/scene-host"
import { DIM, LINK, Title } from "@/components/steel"
import { useSettle } from "@/hooks/use-settle"
import { ABOUT, experiences, GITHUB, LINKEDIN, projects, skillCategories, skillsData } from "@/lib/content"
import { CHAPTERS, locate, type Pick, type Picks, screenHeight, STARTS, TRANSITION } from "@/lib/journey"
import { cn } from "@/lib/utils"

/** A list item; one is open at a time. */
function Focus({ open, onOpen, title, aside, children }: { open: boolean; onOpen: () => void; title: string; aside: string; children: React.ReactNode }) {
  return (
    <li className={cn("border-l py-3 pl-5 transition-colors duration-500", open ? "border-[#d9a441]" : "border-[#343a35]")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onOpen}
        className={cn("block w-full text-left transition-opacity duration-300 hover:opacity-100", open ? "opacity-100" : "opacity-50")}
      >
        <span className="block text-xl font-medium">{title}</span>
        <span className={cn("block text-sm", DIM)}>{aside}</span>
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

function Experience({ at, onOpen }: ListProps) {
  return (
    <>
      <Title>Experience</Title>
      <ul>
        {experiences.map((job, i) => (
          <Focus key={job.id} open={at === i} onOpen={() => onOpen(i)} title={job.company} aside={`${job.title}, ${job.period}`}>
            <p className="pt-3 leading-relaxed">{job.description || job.responsibilities[0]}</p>
            <p className={cn("pt-2 text-sm leading-relaxed", DIM)}>{job.skills.join(", ")}</p>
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
          <Focus key={p.id} open={at === i} onOpen={() => onOpen(i)} title={p.title} aside={p.technologies.join(", ")}>
            <p className="pt-3 leading-relaxed">{p.description}</p>
            <p className="flex gap-6 pt-3">
              <a className={LINK} href={p.demoUrl} target="_blank" rel="noopener noreferrer">Live demo</a>
              <a className={LINK} href={p.githubUrl} target="_blank" rel="noopener noreferrer">Code</a>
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
  const name = picked && skillsData[skillCategories[picked.ring].id][picked.item].name
  const places = name ? usedIn(name) : []
  return (
    <>
      <Title>Skills</Title>
      <dl className="grid grid-cols-[auto_auto] justify-start gap-x-8 gap-y-7 text-sm md:gap-x-12">
        {skillCategories.map((c, ring) => (
          <div key={c.id}>
            <dt className={cn("mb-2 text-sm", DIM)}>{c.name}</dt>
            {skillsData[c.id].map((s, item, all) => {
              const on = picked?.ring === ring && picked.item === item
              return (
                <dd key={s.name}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => onPick(on ? null : { ring, item, count: all.length })}
                    className={cn("py-0.5 text-left leading-relaxed transition-colors hover:text-[#d9a441] md:text-base", on && "text-[#d9a441]")}
                  >
                    {s.name}
                  </button>
                </dd>
              )
            })}
          </div>
        ))}
      </dl>
      <p aria-live="polite" className={cn("mt-6 min-h-12 text-sm leading-relaxed", DIM)}>
        {places.length > 0 && `${name}: used in ${places.join(", ")}`}
      </p>
    </>
  )
}

export default function JourneyPage() {
  useSettle()
  const [chapter, setChapter] = useState(0)
  const [picks, setPicks] = useState<Picks>({ skill: null, job: 0, project: 0 })
  useScene(false, picks)
  const pick = (change: Partial<Picks>) => setPicks((p) => ({ ...p, ...change }))
  const panels = useRef<(HTMLDivElement | null)[]>([])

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
      panels.current.forEach((el, i) => {
        if (!el) return
        const before = STARTS[i] - screens
        const after = screens - STARTS[i] - CHAPTERS[i].hold
        const away = i === CHAPTERS.length - 1 ? before : Math.max(before, after)
        const shown = Math.min(1, Math.max(0, 1 - away / 0.22))
        el.style.opacity = String(shown)
        el.style.visibility = shown === 0 ? "hidden" : "visible"
        el.style.transform = `translate3d(0, ${(before > after ? 1 : -1) * (1 - shown) * 40}px, 0)`
      })
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])

  const content = [
    <>
      <h1 className="text-4xl font-medium tracking-tight md:text-6xl">Ryan Riley Puzon</h1>
      <p className={cn("mt-3 text-lg", DIM)}>Software Engineer</p>
    </>,
    <>
      <Title>About</Title>
      <p className="text-xl leading-relaxed">{ABOUT}</p>
    </>,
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
    <main id="journey" className={cn("appear relative text-[#dfe3da]")}>
      <style>{"html{scroll-behavior:auto}@keyframes appear{from{opacity:0}}.appear{animation:appear 1.2s ease-out}"}</style>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-lvh">
        {/* Backing for the text, on the left or along the bottom on phones. */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0c0d] via-[#0a0c0d]/80 via-60% to-transparent to-85% md:via-50% md:bg-gradient-to-r md:from-[#0a0c0d]/90 md:via-[#0a0c0d]/40 md:to-60%" />
      </div>

      <nav className="fixed inset-x-0 top-0 z-20 flex gap-x-5 overflow-x-auto p-5 text-xs md:gap-x-8 md:px-14 md:py-8 md:text-sm">
        {CHAPTERS.map((c, i) => (
          <a
            key={c.id}
            href={`#${c.id}`}
            aria-current={chapter === i ? "true" : undefined}
            onClick={(e) => {
              e.preventDefault()
              goTo(STARTS[i] + 0.02, "smooth")
            }}
            className={cn("transition-colors hover:text-[#d9a441]", chapter === i ? "text-[#d9a441]" : DIM)}
          >
            {c.name}
          </a>
        ))}
      </nav>

      {CHAPTERS.map((c, i) => (
        <section
          key={c.id}
          id={c.id}
          className="relative"
          style={{ height: `${(c.hold + (i < CHAPTERS.length - 1 ? TRANSITION : 1)) * 100}vh` }}
        >
          <div className="sticky top-0 flex h-svh flex-col justify-end p-5 pb-10 md:justify-center md:p-14">
            <div ref={(el) => void (panels.current[i] = el)} className="w-full max-w-md">
              {content[i]}
            </div>
          </div>
        </section>
      ))}
    </main>
  )
}
