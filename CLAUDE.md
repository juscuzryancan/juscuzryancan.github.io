# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` - Start the development server
- `npm run build` - Build the static site into `out/`

There is no test suite; changes are checked by hand in the browser. ESLint isn't set up, and the build ignores TypeScript errors (see `next.config.mjs`), so run `npx tsc --noEmit` to catch them.

## What this is

Ryan Riley Puzon's portfolio: one 3D page built with Next.js 15 (static export), React 19, TypeScript, Tailwind CSS, three.js and React Three Fiber. Pushing to `main` deploys it to GitHub Pages through `.github/workflows/nextjs.yml`. No server runs in production.

## How it works

About 1,000 hexagonal steel plates form a different structure for each section, and break apart and rebuild as the visitor scrolls between them.

- `lib/content.ts` - Everything the site says: jobs, projects, skills, links. Edit content here only; both versions of the page read it.
- `lib/journey.ts` - The sections ("chapters"): their order, how many screens each holds for, and `locate()`, which turns scroll position into a chapter and progress.
- `components/journey-page.tsx` - Text and navigation of the 3D site.
- `components/journey-scene.tsx` - The 3D scene: structures (`STRUCTURES`), camera (`SHOTS`), lights (`LIGHTS`), the steel shader and the flock. Those three lists have one entry per chapter, in order, plus a last one for the 404 alarm.
- `components/journey-finish.tsx` - The camera effects over the scene: glow, lens distortion and blur. They and the color (`HUES`) build up between sections and settle before text appears.
- `components/scene-host.tsx` - Keeps one scene alive across pages, so moving between them animates instead of cutting. Pages choose what it shows with `useScene`.
- `hooks/use-settle.ts` - Smooths mouse wheels (Lenis), and glides to a section when scrolling stops between two.
- `components/alert-page.tsx` - The 404 page, a red alert version of the same scene.
- `components/basic-page.tsx` - The same content as plain HTML, without 3D.
- `components/three-d-provider.tsx` and `hooks/use-device-tier.ts` - Decide who gets 3D, and at what quality.
- `components/steel.tsx` - Shared font, link and heading styles.

## Things to keep true

- **The basic page must always work.** It is what visitors get without a capable GPU, with reduced motion, on data saver, or if 3D fails, and it is what search engines read. It must be readable before scripts load.
- **Only `journey-scene.tsx`, and `journey-finish.tsx` which it loads, may import three.js.** They are loaded on demand, so devices that get the basic page never download it.
- **Measure scroll with `screenHeight()`**, not `window.innerHeight`, which changes as a phone's address bar hides.
- **Adding a chapter** means adding to `CHAPTERS`, `content` in `journey-page.tsx`, a section in `basic-page.tsx`, and an entry in `STRUCTURES`, `SHOTS` and `LIGHTS` (and moving `ALERT`).
- **Clicking a list item stays in place**: a small animation in that section, no scrolling.
- **Meet WCAG AA.** Text needs 4.5:1 contrast (3:1 when large) against the brightest plates that pass behind it, so keep the dark backings. Never mark state by color alone, and keep the "Pause motion" button working: anything that moves by itself must use `world.time` or stop under `html.paused`.
- **Keep the 404 flashing under three times a second**; faster red flashing can trigger seizures.

## Look

Dark, serious, nearly monochrome steel with thin amber accents and JetBrains Mono. Not playful or cartoonish.
