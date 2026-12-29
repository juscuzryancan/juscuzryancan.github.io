// What the site says, shared by the 3D site and the basic page.

type Job = {
  id: string
  title: string
  company: string
  location: string
  period: string
  description: string
  skills: string[]
}

export const experiences: Job[] = [
  {
    id: "guidewire",
    title: "Software Engineer",
    company: "Guidewire",
    location: "",
    period: "April 2026 - Present",
    description: "Working on an AI agent.",
    skills: ["LangChain", "LangSmith", "Evals", "Tool design", "Prompting", "Java", "Spring Boot"],
  },
  {
    id: "wmt",
    title: "Software Engineer",
    company: "Walmart",
    location: "San Bruno, CA",
    period: "April 2024 - April 2026",
    description: "Helped move Sam's Club's ecommerce frontend from Adobe Analytics to an in-house tagging system. Tagged 100+ components, audited 500+ tags, and built a dashboard our VPs used to track the rollout.",
    skills: ["Engine Migration", "Node.js", "Adobe Analytics", "QA", "Git", "Mobile App Emulators"],
  },
  {
    id: "zaghop",
    title: "Software Engineer",
    company: "Zaghop LLC",
    location: "Remote",
    period: "Mar 2022 - Feb 2023",
    description: "Developed a SaaS to create PDF templates for drug companies. 100+ PDFs created.",
    skills: ["React.js", "Node.js", "QA", "React Testing Library", "Git", "Puppeteer", "AWS"],
  },
  {
    id: "fullstack-academy",
    title: "Student",
    company: "Fullstack Academy",
    location: "Remote",
    period: "2020",
    description: "Web development bootcamp",
    skills: ["HTML", "CSS", "JavaScript", "React", "Node.js", "Express", "PostgreSQL", "Git", "Collaboration"],
  },
]

export const projects = [
  {
    id: 0,
    title: "This website",
    description: "A quarter of a million points of light drawing a different piece of mathematics for each section, run on the graphics card. Devices that can't run 3D get a plain version of the same page.",
    technologies: ["React", "TypeScript", "Next.js", "Three.js", "GitHub Actions"],
    imageUrl: "",
    demoUrl: "",
    githubUrl: "https://github.com/juscuzryancan/juscuzryancan.github.io",
  },
  {
    id: 1,
    title: "Virtual Traders",
    description: "A full stack trading card shop",
    technologies: ["React", "Express", "Node.js", "PostgreSQL"],
    imageUrl: "/virtual-traders.webp",
    demoUrl: "https://virtual-trader-44d67a97b643.herokuapp.com/",
    githubUrl: "https://github.com/juscuzryancan/virtual-velocity",
  },
  {
    id: 2,
    title: "Fitness Tracker",
    description: "A full stack website for sharing workouts",
    technologies: ["React", "Express", "Node.js", "PostgreSQL"],
    imageUrl: "/fitness-tracker.webp",
    demoUrl: "https://lit-tor-21021-b8c9417056cb.herokuapp.com/",
    githubUrl: "https://github.com/juscuzryancan/FitnessTrac.kr",
  },
  {
    id: 3,
    title: "Stranger's Things",
    description: "A Craigslist clone",
    technologies: ["React"],
    imageUrl: "/strangers-things.webp",
    demoUrl: "https://kind-mahavira-29ba42.netlify.app/",
    githubUrl: "https://github.com/juscuzryancan/strangers-react",
  },
  {
    id: 4,
    title: "Minesweeper",
    description: "A JavaScript clone of Minesweeper",
    technologies: ["JavaScript", "HTML", "CSS"],
    imageUrl: "/minesweeper.webp",
    demoUrl: "https://flamboyant-liskov-0c5218.netlify.app/minesweeper/",
    githubUrl: "",
  },
  {
    id: 5,
    title: "Snake",
    description: "The classic snake game",
    technologies: ["JavaScript", "HTML", "CSS"],
    imageUrl: "",
    demoUrl: "https://suspicious-boyd-f07649.netlify.app/",
    githubUrl: "https://github.com/juscuzryancan/arcade",
  },
]

/** Four groups: the 3D scene draws a ring for each. */
export const skills = [
  { name: "AI", items: ["LangChain", "LangSmith", "Evals", "Tool design", "Prompting"] },
  { name: "Languages", items: ["JavaScript/TypeScript", "Java"] },
  { name: "Frameworks", items: ["React", "Node.js", "Spring Boot", "Next.js", "Three.js"] },
  { name: "Tools", items: ["Neovim", "Adobe Analytics", "AWS", "GitHub Actions"] },
]

/** Skills used outside the jobs and projects above, and where to see that. */
const personal: Record<string, { name: string; href: string }> = {
  Java: { name: "Personal projects", href: "https://github.com/juscuzryancan/shortly" },
  "Spring Boot": { name: "Personal projects", href: "https://github.com/juscuzryancan/learning-spring" },
  Neovim: { name: "My everyday editor", href: "https://github.com/juscuzryancan/nvim" },
}

/** Somewhere a skill was used: a job or project by its place in the list, or a link elsewhere. */
export type Place = { name: string; href: string; job?: number; project?: number }

export const jobAnchor = (id: string) => `job-${id}`
export const projectAnchor = (id: number) => `project-${id}`

/** Only this many projects are named per skill, however many use it. */
const MOST_PROJECTS = 3

/**
 * Where a skill was used, found by matching its name against each job's `skills` and each project's
 * `technologies`. "JavaScript/TypeScript" matches either half, "React" matches "React.js".
 */
export function usedIn(skill: string): { places: Place[]; more: number } {
  const plain = (name: string) => name.toLowerCase().replace(/\.js$/, "")
  const names = skill.split("/").map(plain)
  const lists = (items: string[]) => items.some((item) => names.includes(plain(item)))
  const jobs = experiences.flatMap((j, job) => (lists(j.skills) ? [{ name: j.company, href: `#${jobAnchor(j.id)}`, job }] : []))
  const built = projects.flatMap((p, project) => (lists(p.technologies) ? [{ name: p.title, href: `#${projectAnchor(p.id)}`, project }] : []))
  return {
    places: [...jobs, ...built.slice(0, MOST_PROJECTS), ...(personal[skill] ? [personal[skill]] : [])],
    more: Math.max(0, built.length - MOST_PROJECTS),
  }
}

export const HEADLINE = "Software Engineer working on AI agents"
/** What search results and link previews say about the site. */
export const DESCRIPTION = "Ryan Riley Puzon is a software engineer in the Bay Area building AI agents at Guidewire."
export const SITE = "https://juscuzryancan.github.io"
export const ABOUT =
  "I'm a software engineer building AI agents at Guidewire. I like problems that start out vague and end as something people can use. Before this, I spent two years at Walmart, helping move Sam's Club off Adobe Analytics and onto an in-house tagging system."
/** The About text from earlier versions of the site, as it was written then. */
export const EARLIER_ABOUTS = [
  {
    year: "2025",
    text: "I will, therefore I am. I'm an innovative Software Engineer with expertise in Full Stack Development.",
  },
  {
    year: "2023",
    text: "I'm a software engineer harnessing the world's power for its biggest problems. I learned fullstack web development within my bootcamp career where we used React, Express, Node, and PostgreSQL to create web applications. I have worked as a Software Engineer at Zaghop LLC to create a CRM application with React, Node, and AWS. As a child, I had many interests within gaming and I found a growing eager to find out how would I be able to create a game myself. From then on, I found myself trailing this thing called programming. Through my educational career, I found a never ending love to logical problems and of course mathematics which helped me fully decide on pursuing computer science. Now, I want to be able to put my skills to the test and satisfy my everlasting need to know more about how systems within the industry work and the small cogs and gears that make them work. In the future, I'd hope to teach everyone else my knowledge and help them within the path of becoming a developer themself.",
  },
]
export const GITHUB = "https://github.com/juscuzryancan"
export const LINKEDIN = "https://www.linkedin.com/in/ryanrileypuzon"
