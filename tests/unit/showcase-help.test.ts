import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { ADDRESS, KEYS } from "@/showcase/help"

/**
 * The help lists what the viewer answers to, all of it and nothing else.
 *
 * Read off the viewer's source, because the keys are a `switch` and the
 * parameters are `params.get` calls: there is no list to compare with, and a
 * second hand-kept one would be the same thing going stale in another place.
 */

const viewer = readFileSync(new URL("../../src/showcase/viewer.ts", import.meta.url), "utf8")
const all = (pattern: RegExp) => [...new Set([...viewer.matchAll(pattern)].map((match) => match[1]!))].sort()

/** Other spellings of a key already listed: Caps Lock, and an old name for the space bar. */
const ALIASES = ["F", "Spacebar"]

describe("the showcase help", () => {
  it("lists every address parameter the viewer reads, and no other", () => {
    const read = all(/params\.get\("([^"]+)"\)/g)
    const listed = new Set(ADDRESS.flatMap((row) => [...new URLSearchParams(row.query).keys()]))

    // By name, so a pattern that stopped matching cannot pass as an empty list.
    expect(read).toContain("shuffle")
    expect([...listed].sort()).toEqual(read)
  })

  it("lists every key the viewer answers to, and no other", () => {
    const answered = all(/case "([^"]+)":/g).filter((key) => !ALIASES.includes(key))

    expect(answered).toContain("ArrowDown")
    expect(KEYS.flatMap((row) => row.keys).sort()).toEqual(answered)
  })
})
