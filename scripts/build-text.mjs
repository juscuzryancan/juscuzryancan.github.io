// Builds the text version of the site (served at /text/) with Quartz, https://quartz.jzhao.xyz.
// Quartz is downloaded at a pinned commit into .quartz-app/, so only our own files live in this repo:
// text/quartz.config.yaml, text/custom.scss and text/content/. The portfolio pages are
// generated from lib/content.ts, so both versions of the site say the same things.
//
// Writes into out/text/, so it runs after `next build`, which empties out/. Given `public/text`, it
// writes there instead, which is where the dev server looks.

import { execFileSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { ABOUT, EARLIER_ABOUTS, experiences, GITHUB, HEADLINE, LINKEDIN, projects, SITE, skills } from "../lib/content.ts"

/** To upgrade Quartz, change this to a newer commit on its v5 branch. */
const QUARTZ = "260c208ebbb402fa1a70fb4122f9cc87ed943498"

const root = fileURLToPath(new URL("..", import.meta.url))
const app = `${root}.quartz-app`
const content = `${app}/content`

const run = (command, ...args) => execFileSync(command, args, { cwd: app, stdio: "inherit" })

// Download and install Quartz, once per pinned commit.
const stamp = `${app}/.installed`
if (!existsSync(stamp) || readFileSync(stamp, "utf8") !== QUARTZ) {
  rmSync(app, { recursive: true, force: true })
  mkdirSync(app)
  run("git", "init", "--quiet")
  run("git", "fetch", "--quiet", "--depth", "1", "https://github.com/jackyzha0/quartz.git", QUARTZ)
  run("git", "checkout", "--quiet", "FETCH_HEAD")
  run("npm", "ci", "--no-audit", "--no-fund")
  writeFileSync(stamp, QUARTZ)
}

cpSync(`${root}text/quartz.config.yaml`, `${app}/quartz.config.yaml`)
cpSync(`${root}text/custom.scss`, `${app}/quartz/styles/custom.scss`)
rmSync(content, { recursive: true, force: true })
cpSync(`${root}text/content`, content, { recursive: true })

const page = (name, title, body) =>
  writeFileSync(`${content}/${name}.md`, `---\ntitle: ${JSON.stringify(title)}\n---\n\n${body.join("\n\n")}\n`)

const link = (name, url) => (url ? `[${name}](${url})` : "")

page("index", "Ryan Riley Puzon", [
  HEADLINE,
  "- [About](./about)\n- [Experience](./experience)\n- [Skills](./skills)\n- [Projects](./projects)\n- [Blog](./blog/)",
  "## Contact",
  `- [GitHub](${GITHUB})\n- [LinkedIn](${LINKEDIN})`,
  // A form, not a link: Quartz rewrites links to stay inside /text/.
  '<form action="/"><button class="switch" name="view" value="3d">Switch to the 3D version</button></form>',
])

mkdirSync(`${content}/assets`)
const image = (file, alt) => {
  cpSync(`${root}public${file}`, `${content}/assets${file}`)
  return `![${alt}](./assets${file})`
}

page("about", "About", [
  image("/pfp-small.webp", "Ryan Riley Puzon"),
  ABOUT,
  "Bay Area, CA",
  ...EARLIER_ABOUTS.map((a) => `> [!note]- ${a.year}, from an earlier version of this site\n> ${a.text}`),
])

page("experience", "Experience", experiences.flatMap((job) => [
  `## ${job.company}`,
  `*${[job.title, job.period, job.location].filter(Boolean).join(", ")}*`,
  job.description,
  job.skills.join(", "),
]))

page("skills", "Skills", skills.flatMap((group) => [`## ${group.name}`, group.items.map((s) => `- ${s}`).join("\n")]))

page("projects", "Projects", projects.flatMap((p) => [
  `## ${p.title}`,
  `*${p.technologies.join(", ")}*`,
  p.description,
  p.imageUrl && image(p.imageUrl, `Screenshot of ${p.title}`),
  [link(`Live demo of ${p.title}`, p.demoUrl), link(`Code for ${p.title}`, p.githubUrl)].filter(Boolean).join(" · "),
]).filter(Boolean))

const out = `${root}${process.argv[2] ?? "out/text"}`
run("npx", "quartz", "build", "--output", out)

// These pages repeat the front page, so search engines are told that it is the original, and
// they are left out of the sitemap. Blog posts stay pages of their own.
const edit = (file, find, replacement) => {
  const before = readFileSync(`${out}/${file}`, "utf8")
  const after = before.replace(find, replacement)
  if (after === before) throw new Error(`Nothing to change in text/${file}: has Quartz's output changed?`)
  writeFileSync(`${out}/${file}`, after)
}

for (const name of ["index", "about", "experience", "skills", "projects"]) {
  edit(`${name}.html`, /(<link rel="canonical" href=")[^"]*/, `$1${SITE}/`)
  const address = `${SITE}/text/${name === "index" ? "" : name}`
  edit("sitemap.xml", new RegExp(`<url>\\s*<loc>${address}</loc>.*?</url>`, "s"), "")
}
// Otherwise the text home page is titled with the name twice.
edit("index.html", /<title>[^<]*<\/title>/, "<title>Plain site | Ryan Riley Puzon</title>")
