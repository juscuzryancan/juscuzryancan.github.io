// The same site without 3D: for devices that can't run it, for reduced motion, for search
// engines, and for the moment before scripts load. Plain HTML, no client code.

import Image from "next/image"
import { DIM, LINK, Title } from "@/components/steel"
import { ABOUT, EARLIER_ABOUTS, experiences, GITHUB, HEADLINE, jobAnchor, LINKEDIN, projectAnchor, projects, skills, usedIn } from "@/lib/content"
import { CHAPTERS } from "@/lib/journey"
import { cn } from "@/lib/utils"

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 border-t border-[#23282a] py-20 md:py-28">
      <div className="grid gap-x-12 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Title>{title}</Title>
        <div>{children}</div>
      </div>
    </section>
  )
}

const External = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a className={LINK} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
)

export default function BasicPage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[#0a0c0d] text-[#dfe3da]">
      <nav aria-label="Sections" className="z-20 grid grid-cols-3 gap-x-4 bg-[#0a0c0d] px-5 py-2 text-sm md:sticky md:top-0 md:flex md:gap-x-8 md:px-14">
        {CHAPTERS.map((c) => (
          <a key={c.id} href={`#${c.id}`} className={cn("py-3 transition-colors hover:text-[#d9a441]", DIM)}>{c.name}</a>
        ))}
        <a href="/text/" data-view="text" className={cn("py-3 transition-colors hover:text-[#d9a441] md:ml-auto", DIM)}>Go to plain site</a>
      </nav>

      <main className="mx-auto max-w-6xl px-5 md:px-14">
        <section id="home" className="relative flex min-h-[calc(100svh-4rem)] flex-col justify-end pb-16 md:justify-center md:pb-24">
          <Image
            src="/sphere.webp"
            alt=""
            width={1100}
            height={1100}
            className="still pointer-events-none absolute right-[-10%] top-0 w-[min(120%,60svh)] max-w-none [mask-image:radial-gradient(closest-side,black_80%,transparent)] md:right-[-12%] md:top-1/2 md:w-[min(68%,90svh)] md:-translate-y-1/2"
          />
          <div className="relative max-w-md">
            <h1 className="text-4xl font-medium tracking-tight md:text-6xl">Ryan Riley Puzon</h1>
            <p className={cn("mt-3 text-lg", DIM)}>{HEADLINE}</p>
          </div>
        </section>

        <Section id="about" title="About">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start">
            <Image src="/pfp-small.webp" alt="Ryan Riley Puzon" width={176} height={176} className="still h-44 w-44 shrink-0 object-cover" />
            <div>
              <p className="text-xl leading-relaxed">{ABOUT}</p>
              <p className={cn("mt-4", DIM)}>Bay Area, CA</p>
              {EARLIER_ABOUTS.map((about) => (
                <details key={about.year} className="mt-6 border-l border-[#6b736a] pl-5">
                  <summary className="cursor-pointer transition-colors hover:text-[#d9a441]">{about.year}, from an earlier version of this site</summary>
                  <p className="pt-3 leading-relaxed">{about.text}</p>
                </details>
              ))}
            </div>
          </div>
        </Section>

        <Section id="experience" title="Experience">
          <ul className="space-y-14">
            {experiences.map((job) => (
              <li key={job.id} id={jobAnchor(job.id)} className="scroll-mt-20 border-l border-[#d9a441] pl-5">
                <h3 className="text-xl font-medium">{job.company}</h3>
                <p className={cn("text-sm", DIM)}>{[job.title, job.period, job.location].filter(Boolean).join(", ")}</p>
                <p className="pt-4 leading-relaxed">{job.description}</p>
                {job.skills.length > 0 && <p className={cn("pt-4 text-sm leading-relaxed", DIM)}>{job.skills.join(", ")}</p>}
              </li>
            ))}
          </ul>
        </Section>

        <Section id="skills" title="Skills">
          <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {skills.map((c) => (
              <div key={c.name}>
                <dt className={cn("mb-2 text-sm", DIM)}>{c.name}</dt>
                {c.items.map((s) => {
                  const { places, more } = usedIn(s)
                  return (
                    <dd key={s} className="pb-3 leading-relaxed">
                      {s}
                      <span className="sr-only">, used in: </span>
                      <span className={cn("flex flex-wrap gap-x-4 gap-y-1 text-sm", DIM)}>
                        {places.map((place) =>
                          place.href.startsWith("#") ? (
                            <a key={place.name} className={LINK} href={place.href}>{place.name}</a>
                          ) : (
                            <External key={place.name} href={place.href}>{place.name}</External>
                          ),
                        )}
                        {more > 0 && <span>and {more} more</span>}
                      </span>
                    </dd>
                  )
                })}
              </div>
            ))}
          </dl>
        </Section>

        <Section id="projects" title="Projects">
          <ul className="grid gap-x-8 gap-y-14 sm:grid-cols-2">
            {projects.map((p) => (
              <li key={p.id} id={projectAnchor(p.id)} className="scroll-mt-20 border-l border-[#d9a441] pl-5">
                <h3 className="text-xl font-medium">{p.title}</h3>
                <p className={cn("text-sm", DIM)}>{p.technologies.join(", ")}</p>
                <p className="pt-4 leading-relaxed">{p.description}</p>
                {p.imageUrl && (
                  <Image src={p.imageUrl} alt={`Screenshot of ${p.title}`} width={1200} height={675} className="still mt-5 aspect-video w-full border border-[#23282a] object-cover object-top" />
                )}
                <p className="flex gap-6 pt-4">
                  {p.demoUrl && <External href={p.demoUrl}>Live demo<span className="sr-only"> of {p.title}</span></External>}
                  {p.githubUrl && <External href={p.githubUrl}>Code<span className="sr-only"> for {p.title}</span></External>}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="contact" title="Contact">
          <p className="flex gap-8 text-lg">
            <External href={GITHUB}>GitHub</External>
            <External href={LINKEDIN}>LinkedIn</External>
          </p>
        </Section>
      </main>
    </div>
  )
}
