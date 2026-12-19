// The same site without 3D: for devices that can't run it, for reduced motion, for search
// engines, and for the moment before scripts load. Plain HTML, no client code.

import Image from "next/image"
import { DIM, LINK, Title } from "@/components/steel"
import { ABOUT, experiences, GITHUB, LINKEDIN, projects, skillCategories, skillsData } from "@/lib/content"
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
    <div className={cn("min-h-screen overflow-x-clip bg-[#0a0c0d] text-[#dfe3da]")}>
      <nav className="sticky top-0 z-20 flex gap-x-5 overflow-x-auto bg-[#0a0c0d]/90 p-5 text-xs backdrop-blur md:gap-x-8 md:px-14 md:text-sm">
        {CHAPTERS.map((c) => (
          <a key={c.id} href={`#${c.id}`} className={cn("transition-colors hover:text-[#d9a441]", DIM)}>{c.name}</a>
        ))}
      </nav>

      <main className="mx-auto max-w-6xl px-5 md:px-14">
        <section id="home" className="relative flex min-h-[calc(100svh-4rem)] flex-col justify-end pb-16 md:justify-center md:pb-24">
          <Image
            src="/sphere.webp"
            alt=""
            width={1100}
            height={1100}
            className="still pointer-events-none absolute right-[-30%] top-0 w-[120%] max-w-none [mask-image:radial-gradient(closest-side,black_80%,transparent)] md:right-[-12%] md:top-1/2 md:w-[68%] md:-translate-y-1/2"
          />
          <div className="relative max-w-md">
            <h1 className="text-4xl font-medium tracking-tight md:text-6xl">Ryan Riley Puzon</h1>
            <p className={cn("mt-3 text-lg", DIM)}>Software Engineer</p>
          </div>
        </section>

        <Section id="about" title="About">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start">
            <Image src="/pfp-small.webp" alt="Ryan Riley Puzon" width={176} height={176} className="still h-44 w-44 shrink-0 object-cover" />
            <div>
              <p className="text-xl leading-relaxed">{ABOUT}</p>
              <p className={cn("mt-4", DIM)}>Bay Area, CA</p>
            </div>
          </div>
        </Section>

        <Section id="skills" title="Skills">
          <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {skillCategories.map((c) => (
              <div key={c.id}>
                <dt className={cn("mb-2 text-sm", DIM)}>{c.name}</dt>
                {skillsData[c.id].map((s) => (
                  <dd key={s.name} className="leading-loose">{s.name}</dd>
                ))}
              </div>
            ))}
          </dl>
        </Section>

        <Section id="experience" title="Experience">
          <ul className="space-y-14">
            {experiences.map((job) => (
              <li key={job.id} className="border-l border-[#d9a441] pl-5">
                <h3 className="text-xl font-medium">{job.company}</h3>
                <p className={cn("text-sm", DIM)}>{job.title}, {job.period}, {job.location}</p>
                {job.description && <p className="pt-4 leading-relaxed">{job.description}</p>}
                {job.responsibilities.length > 0 && (
                  <ul className="list-disc space-y-2 pl-5 pt-4 leading-relaxed marker:text-[#5c6359]">
                    {job.responsibilities.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                )}
                {job.metrics.length > 0 && (
                  <p className="pt-4">{job.metrics.map((m) => `${m.value} ${m.label.toLowerCase().replace("pdfs", "PDFs")}`).join(", ")}</p>
                )}
                <p className={cn("pt-4 text-sm leading-relaxed", DIM)}>{job.skills.join(", ")}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="projects" title="Projects">
          <ul className="space-y-14">
            {projects.map((p) => (
              <li key={p.id} className="border-l border-[#d9a441] pl-5">
                <h3 className="text-xl font-medium">{p.title}</h3>
                <p className={cn("text-sm", DIM)}>{p.technologies.join(", ")}</p>
                <p className="pt-4 leading-relaxed">{p.description}</p>
                {p.imageUrl && (
                  <Image src={p.imageUrl} alt={`Screenshot of ${p.title}`} width={1200} height={675} className="still mt-5 h-auto w-full border border-[#23282a]" />
                )}
                <p className="flex gap-6 pt-4">
                  <External href={p.demoUrl}>Live demo</External>
                  <External href={p.githubUrl}>Code</External>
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
