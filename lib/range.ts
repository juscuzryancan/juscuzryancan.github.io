// The shooting range hidden behind the lit plates on the Home sphere. The page (shooting-range.tsx)
// writes what the player does here and the scene (journey-range.tsx) plays it out every frame,
// too often to go through React. Must not import three.

export const ROUND_SECONDS = 45

export const range = {
  /** Whether this device can play. The plates only light up if so. */
  available: false,
  playing: false,
  /** The clock waits for the first shot. */
  started: false,
  /** Goes up with every round, so the scene knows to set up a new one. */
  round: 0,
  left: ROUND_SECONDS,
  hits: 0,
  misses: 0,

  // The player's hands.
  yaw: 0,
  pitch: 0,
  keys: new Set<string>(),
  trigger: false,
  /** A press too short to span a frame still fires. */
  pressed: false,
  aiming: false,

  /** Called by the scene when a shot lands or misses, or time runs out. */
  changed: (_hit: boolean) => {},
}

export function newRound() {
  Object.assign(range, { round: range.round + 1, started: false, left: ROUND_SECONDS, hits: 0, misses: 0, yaw: 0, pitch: 0 })
  letGo()
}

/** Drop every key and button, as when the mouse is released. */
export function letGo() {
  range.keys.clear()
  range.trigger = range.pressed = range.aiming = false
}

/** Hide the cursor and hand the mouse to the game. Only works straight from a click. Escape gives it back. */
export async function takeMouse() {
  const root = document.documentElement
  try {
    // Without the system's acceleration, where the browser can.
    await root.requestPointerLock({ unadjustedMovement: true })
  } catch {
    await root.requestPointerLock()
  }
}

/** Needs a mouse to aim and a keyboard to move: no phones or tablets. */
export const canPlay = () =>
  window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 64em)").matches &&
  "requestPointerLock" in document.documentElement &&
  // iPads call themselves Macs, but Macs have no touch screen.
  !(/Mac|iPad|iPhone/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) &&
  !/Android/.test(navigator.userAgent)
