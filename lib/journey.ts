// The page is a row of chapters. Each holds still for a while, then the scene rebuilds itself
// into the next one, over `travel` screens of scrolling. Home first has `dive` screens in which its
// fractal moves to the middle of the screen and is zoomed into. Shared by the page text and the 3D scene.

export const CHAPTERS = [
  { id: "home", name: "Home", hold: 0.3, dive: 2.4, travel: 1.5 },
  { id: "about", name: "About", hold: 0.6, dive: 0, travel: 1.5 },
  { id: "experience", name: "Experience", hold: 0.4, dive: 0, travel: 1.5 },
  { id: "skills", name: "Skills", hold: 0.4, dive: 0, travel: 1.5 },
  { id: "projects", name: "Projects", hold: 0.4, dive: 0, travel: 1.5 },
  { id: "contact", name: "Contact", hold: 0.2, dive: 0, travel: 1.5 },
] as const

/** Screens scrolled when each chapter begins. */
export const STARTS = CHAPTERS.map((_, i) =>
  CHAPTERS.slice(0, i).reduce((sum, c) => sum + c.hold + c.dive + c.travel, 0),
)

const last = CHAPTERS.length - 1
/** Height of the whole page in screens; the last chapter keeps one screen to rest on. */
const TOTAL = STARTS[last] + CHAPTERS[last].hold + 1

/**
 * Pixels per screen, measured from the page itself. window.innerHeight changes as a phone's
 * address bar slides away, which would put the text and the scene out of step.
 */
export const screenHeight = () =>
  (document.getElementById("journey")?.offsetHeight ?? window.innerHeight * TOTAL) / TOTAL

/** The zoom on Home: from the whole Mandelbrot set into its seahorse valley. */
export const DIVE = { from: [-0.6, 0], to: [-0.743644, 0.131826], depth: 80 } as const

/** Where we are: the chapter, how far through it, its dive and the change to the next (each 0-1). */
export function locate(screens: number) {
  let chapter = 0
  while (chapter < CHAPTERS.length - 1 && screens >= STARTS[chapter + 1]) chapter++
  const into = screens - STARTS[chapter]
  const { hold, dive, travel } = CHAPTERS[chapter]
  return {
    chapter,
    sub: Math.min(1, Math.max(0, into / hold)),
    dive: dive ? Math.min(1, Math.max(0, (into - hold) / dive)) : 0,
    change: chapter === last ? 0 : Math.min(1, Math.max(0, (into - hold - dive) / travel)),
  }
}

/** The skill picked from the list: its ring (category), and which of `count` items on it. */
export type Pick = { ring: number; item: number; count: number } | null

/** What is open in each list. */
export type Picks = { skill: Pick; job: number; project: number }

/** Id of the button the scene keeps over the lit plate on the Home sphere. It opens the shooting range. */
export const TARGET = "target"

/** One beat of the 404 alarm, shared by the page's flashing and the scene. */
export const ALARM_SECONDS = 1.25
