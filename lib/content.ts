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
    skills: [],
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
    skills: ["React.js", "Node.js", "QA", "React Testing Library", "Git", "Puppeteer"],
  },
  {
    id: "fullstack-academy",
    title: "Student",
    company: "Fullstack Academy",
    location: "Remote",
    period: "2020 - 2020",
    description: "Web Development Bootcamp",
    skills: ["HTML", "CSS", "JavaScript", "React", "Node.js", "Express", "PostgreSQL", "Git", "Collaboration"],
  },
]

export const projects = [
  {
    id: 0,
    title: "This website",
    description: "About 1,000 steel plates that rebuild into a new structure for each section as you scroll. Devices that can't run 3D get a plain version of the same page.",
    technologies: ["React", "TypeScript", "Next.js", "Three.js", "GitHub Actions"],
    imageUrl: "",
    demoUrl: "",
    githubUrl: "https://github.com/juscuzryancan/juscuzryancan.github.io",
  },
  {
    id: 1,
    title: "Virtual Traders",
    description: "A fullstack application for a trading card shop with a full frontend and backend",
    technologies: ["React", "Express", "Node.js", "PostgreSQL"],
    imageUrl: "/virtual-traders.webp",
    demoUrl: "https://virtual-trader-44d67a97b643.herokuapp.com/",
    githubUrl: "https://github.com/juscuzryancan/virtual-velocity",
  },
]

/** Four groups: the 3D scene draws a ring for each. */
export const skills = [
  { name: "AI", items: ["LangChain", "LangSmith", "Evals", "Tool design", "Prompting"] },
  { name: "Languages", items: ["JavaScript/TypeScript", "Java"] },
  { name: "Frameworks", items: ["React", "Node.js", "Spring Boot", "Next.js", "Three.js"] },
  { name: "Tools", items: ["Neovim", "Adobe Analytics", "AWS", "GitHub Actions"] },
]

export const HEADLINE = "Software Engineer working on AI agents"
export const ABOUT =
  "I'm a software engineer building AI agents at Guidewire. I like problems that start out vague and end as something people can use. Before this, I spent two years at Walmart, helping move Sam's Club off Adobe Analytics and onto an in-house tagging system."
export const GITHUB = "https://github.com/juscuzryancan"
export const LINKEDIN = "https://www.linkedin.com/in/ryanrileypuzon"
