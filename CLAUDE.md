# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` - Start the development server
- `npm run build` - Build the static site into `out/`, including the text version in `out/text/`
- `npm run text` - Rebuild the text version for the dev server, at http://localhost:3000/text/ (run it again after edits)

There is no test suite; changes are checked by hand in the browser. ESLint isn't set up, and the build ignores TypeScript errors (see `next.config.mjs`), so run `npx tsc --noEmit` to catch them.

## What this is

Ryan Riley Puzon's portfolio: one 3D page built with Next.js 15 (static export), React 19, TypeScript, Tailwind CSS, three.js and React Three Fiber. Pushing to `main` deploys it to GitHub Pages through `.github/workflows/nextjs.yml`. No server runs in production.

## How it works

Up to 262,000 points of light each obey an equation, a different one for each section (Mandelbrot set, Lorenz attractor, Julia sets, Chladni figures, Aizawa attractor, golden-angle spiral), and pour from one into the next as the visitor scrolls.

- `lib/content.ts` - Everything the site says: jobs, projects, skills, links. Edit content here only; both versions of the page read it.
- `lib/journey.ts` - The sections ("chapters"): their order, how many screens each holds for (and Home's zoom into the Mandelbrot set, `DIVE`), and `locate()`, which turns scroll position into a chapter and progress.
- `components/journey-page.tsx` - Text and navigation of the 3D site.
- `components/journey-flow.tsx` - The 3D scene: the equations (`FIELDS`), camera (`SHOTS`) and colors (`PALETTES`), one per chapter in order, plus a last one for the 404 alarm. The simulation runs on the graphics card.
- `lib/equations.ts` and `components/journey-ribbons.tsx` - The constants in each equation that list items change, and the ribbons of light that trace them. An equation is written in both `FIELDS` and `velocity` (ribbons): keep them in step.
- `components/journey-arena.tsx` and `journey-plates.ts` - The shooting range's arena of hex plates, built on the first visit.
- `journey-scene.tsx`, `journey-finish.tsx`, `journey-road.tsx` and `journey-serpent.ts` - The earlier scene made of plates. Nothing loads it now.
- `components/scene-host.tsx` - Keeps one scene alive across pages, so moving between them animates instead of cutting. Pages choose what it shows with `useScene`.
- `hooks/use-settle.ts` - Smooths mouse wheels (Lenis), and glides to a section when scrolling stops between two.
- `components/alert-page.tsx` - The 404 page, a red alert version of the same scene.
- `components/shooting-range.tsx`, `components/journey-range.tsx` and `lib/range.ts` - The easter egg: a knot of amber light beside the Home shape open a first-person shooting range. In that order: its controls and readouts, its 3D, and the state they share. Desktop only (`canPlay`).
- `components/basic-page.tsx` - The same content as plain HTML, without 3D.
- `text/` and `scripts/build-text.mjs` - The text version and blog at `/text/`, built with Quartz (downloaded at a pinned commit into `.quartz-app/`). Posts go in `text/content/blog/`; the portfolio pages there are generated from `lib/content.ts`.
- `lib/view.ts` - Sends reduced motion, short screens and weak devices from the front page to `/text/`, unless the visitor chose 3D; if 3D can't run or fails, always. Never crawlers. Production only.
- `components/three-d-provider.tsx` and `hooks/use-device-tier.ts` - Decide who gets 3D, and at what quality.
- `components/steel.tsx` - Shared font, link and heading styles.

## Things to keep true

- **The basic page must always work.** It is what search engines read, what visitors without scripts get, and what is left for those who choose 3D despite reduced motion or a short screen. It must be readable before scripts load. Visitors without a capable GPU, with reduced motion, on data saver, or where 3D fails are sent on to `/text/`.
- **Only the `journey-` files may import three.js**, apart from `journey-page.tsx`. They are loaded on demand, so devices that don't get 3D never download it.
- **Measure scroll with `screenHeight()`**, not `window.innerHeight`, which changes as a phone's address bar hides.
- **Adding a chapter** means adding to `CHAPTERS`, `content` in `journey-page.tsx`, a section in `basic-page.tsx`, and a system in `FIELDS` with entries in `SHOTS` and `PALETTES` (and moving `ALERT`).
- **Clicking a list item stays in place**: a small animation in that section, no scrolling.
- **Meet WCAG 2.2 AA** everywhere except where listed under Accessibility.

## Accessibility

The target is WCAG 2.2 AA, for both versions of the site. Check new work against this:

- **Contrast**: text needs 4.5:1 (3:1 when large) against the brightest plates that pass behind it, so keep the dark backings. Controls and focus rings need 3:1.
- **Not by color alone**: pair every color cue with text, an underline, a shape or an ARIA state.
- **Keyboard**: everything that can be clicked is a real button or link, in a sensible order, with a visible focus ring. Focus never lands on something off screen, and never gets stuck.
- **Screen readers**: controls have names that make sense alone ("Live demo of Virtual Traders"), headings and landmarks are in order, decoration is `aria-hidden`, and changes that matter are announced.
- **Motion**: there is no pause button, by choice; the "Go to plain site" link in the nav leads to the still version. `prefers-reduced-motion` gets the text version, or the basic page if they chose 3D.
- **Size and zoom**: aim for 44px targets and never go under 24px. Text must still fit at 200% zoom.

Exceptions, for the fun parts:

- **The 3D scene** is decoration. It can be anything, as long as everything it says is also in the text.
- **The shooting range** needs a mouse and runs against the clock, because aiming is the point. It may skip keyboard play and extra time, but nothing else on the site may depend on it, and its menus still follow the rules above.

Never an exception:

- **Flashing**: nothing large flashes more than three times a second, red above all; it can trigger seizures. This is why the 404 pulses slowly, and why the rifle's muzzle flash is small and doesn't light up the arena.
- **A way out**: Escape always releases the mouse and leads back to the site.
- **The basic page** takes no exceptions.

## Look

Dark and serious. The scene is mathematical equations drawn in light, each section in its own two colors; the text is JetBrains Mono with thin amber accents. Not playful or cartoonish.
