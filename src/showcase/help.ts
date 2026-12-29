/**
 * What the wall answers to, for the overlay `?` opens. Data only.
 *
 * `viewer.ts` is what acts on a key or a parameter, and this is what tells
 * somebody it exists. `tests/unit/showcase-help.test.ts` reads both and fails
 * when either has one the other does not. It knows a parameter by `params.get`
 * and a key by its `case`, so a new one is read the same way.
 */

import { PLAY_MS } from "@/showcase/viewer"

/** `keys` are `KeyboardEvent.key` values, so the check can compare them with the viewer's. */
export type KeyRow = { keys: readonly string[]; does: string }

export const KEYS: readonly KeyRow[] = [
  { keys: ["ArrowDown", "ArrowRight", "j", "PageDown"], does: "Next scene" },
  { keys: ["ArrowUp", "ArrowLeft", "k", "PageUp"], does: "Previous scene" },
  { keys: [" "], does: "Hold the scene, or let it run" },
  { keys: ["f"], does: "Fullscreen, and keep the screen awake" },
  { keys: ["Home"], does: "First scene" },
  { keys: ["End"], does: "Last scene" },
  { keys: ["?"], does: "This list" },
]

const NAMES: Record<string, string> = {
  ArrowDown: "↓",
  ArrowUp: "↑",
  ArrowRight: "→",
  ArrowLeft: "←",
  PageDown: "PgDn",
  PageUp: "PgUp",
  " ": "Space",
}

/** What is printed on the key. */
export const keyName = (key: string): string => NAMES[key] ?? key

/** `mouse` rows are left out on a touch screen, where the control they name is hidden. */
export type PointerRow = { how: string; does: string; mouse?: boolean }

export const POINTER: readonly PointerRow[] = [
  { how: "Swipe or scroll", does: "Next and previous scene" },
  { how: "Tap or click", does: "Hold the scene, or let it run" },
  { how: "frame button", does: "Show the scene as a 4:5 card", mouse: true },
]

/** `query` is a whole working query, because the overlay links to it. */
export type AddressRow = { query: string; does: string }

export const ADDRESS: readonly AddressRow[] = [
  { query: "?shuffle", does: "Random order, starting anywhere" },
  { query: "?play", does: `Move on by itself, every ${PLAY_MS / 1000} seconds` },
  { query: "?play=45", does: "The same, every 45 seconds" },
  { query: "?play=20-45", does: "The same, at a random 20 to 45 seconds" },
  { query: "?shuffle&seed=7", does: "The same random order every time" },
  { query: "?idle=0", does: "Keep the controls on screen" },
  { query: "?idle=1", does: "Keep the controls hidden" },
  { query: "?play=20-45&shuffle", does: "For a screen left running" },
]
