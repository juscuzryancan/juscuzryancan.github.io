// The constants in each section's equation that the list items change. The equations themselves are
// in journey-flow.tsx and journey-ribbons.tsx. Must not import three.

import type { Picks } from "@/lib/journey"

type Pair = [number, number]

/** The two adjustable constants of each chapter's equation. Chapters without a list keep theirs. */
export function constants({ job, project, skill }: Picks): Pair[] {
  const pick = <T,>(values: T[], i: number) => values[i % values.length]
  const julia: Pair[] = [[-0.8, 0.156], [-0.4, 0.6], [0.285, 0.01], [-0.123, 0.745]]
  const plate: Pair[] = [[2, 5], [3, 7], [1, 4], [4, 7], [2, 7], [5, 8], [1, 6], [3, 8]]
  return [
    [0, 0], // Mandelbrot
    [28, 0], // Lorenz
    pick(julia, job),
    skill ? pick(plate, skill.ring * 3 + skill.item + 1) : [3, 5], // Chladni
    [pick([3.5, 2.8, 4.3, 3.1, 3.9, 2.5], project), 0], // Aizawa
    [137.508, 0], // golden angle
  ]
}

/** What each chapter's shape is called, as labelled on the page. */
export const NAMES = ["Mandelbrot set", "Lorenz attractor", "Julia set", "Chladni figure", "Aizawa attractor", "Golden-angle spiral"]
