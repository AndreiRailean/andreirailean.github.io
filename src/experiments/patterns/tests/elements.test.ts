import { describe, expect, it } from "vitest"
import {
  layOut,
  LINK_FLOATS,
  MOST_STRANDS,
  SHAPE_FLOATS,
  shown,
  strands,
  strandSpan,
  voiced,
  type ElementRoute,
  type Elements,
  type Family,
  type Look,
  type View,
} from "@/experiments/patterns/elements"
import type { Lattice } from "@/experiments/patterns/settings"

/**
 * The shapes' geometry: one list a frame, from which both the shapes and the
 * links between them are drawn, so a link cannot disagree with the shapes it
 * joins.
 */

const still = (value: number): ElementRoute => ({ voice: 0, value, osc: null, ends: [value, value] })
const perInk = (from: number, to: number, period = 4): ElementRoute => ({
  voice: 1,
  value: from,
  osc: { shape: "sine", period, spread: 0 },
  ends: [from, to],
})
const perShape = (from: number, to: number): ElementRoute => ({
  voice: 2,
  value: from,
  osc: { shape: "sine", period: 4, spread: 0.5 },
  ends: [from, to],
})

const look = (patch: Partial<Look> = {}): Look => ({
  lattice: "square",
  vary: 0,
  links: 0.5,
  gears: false,
  morph: 0,
  time: 0,
  oscTime: 1.3,
  presence: still(1),
  weight: still(0.6),
  hold: 0,
  full: 0.6,
  reach: 1,
  ...patch,
})
const view = (patch: Partial<View> = {}): View => ({
  width: 600,
  height: 400,
  scale: 50,
  angle: 0.3,
  origin: [0, 0],
  ...patch,
})

function shapesOf(e: Elements) {
  return Array.from({ length: e.shapeCount }, (_, i) => {
    const s = e.shapes.subarray(i * SHAPE_FLOATS, (i + 1) * SHAPE_FLOATS)
    return { x: s[0]!, y: s[1]!, radius: s[2]!, p: s[4]!, ink: s[5]! }
  })
}

function linksOf(e: Elements) {
  return Array.from({ length: e.linkCount }, (_, i) => {
    const l = e.links.subarray(i * LINK_FLOATS, (i + 1) * LINK_FLOATS)
    return {
      a: { x: l[0]!, y: l[1]!, hw: l[2]!, p: l[3]!, ink: l[4]! },
      b: { x: l[5]!, y: l[6]!, hw: l[7]!, p: l[8]!, ink: l[9]! },
    }
  })
}

const LATTICES: Lattice[] = ["square", "brick", "hex"]
const key = (x: number, y: number) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`

describe("patterns' shapes and links", () => {
  for (const lattice of LATTICES) {
    it(`draws every link on ${lattice} between two shapes of the same list, each end with that shape's presence and ink`, () => {
      // Presence swinging per ink, so the inks differ and a link end taking the wrong shape's would show.
      const e = layOut(look({ lattice, presence: perInk(0.2, 1), weight: perInk(0.3, 0.9, 7) }), view())
      const shapes = new Map(shapesOf(e).map((s) => [key(s.x, s.y), s]))
      expect(e.linkCount).toBeGreaterThan(100)
      for (const { a, b } of linksOf(e)) {
        for (const end of [a, b]) {
          const shape = shapes.get(key(end.x, end.y))
          expect(shape).toBeDefined()
          expect(end.p).toBeCloseTo(shape!.p, 6)
          expect(end.ink).toBe(shape!.ink)
          // Its half-width follows its shape's size: links times half the shape's radius.
          expect(end.hw).toBeCloseTo(0.5 * 0.5 * shape!.radius, 5)
        }
      }
    })
  }

  it("joins only neighbours: four round each shape on a square lattice, six on brick and hex", () => {
    const expected: Record<Lattice, { degree: number; lengths: number[] }> = {
      square: { degree: 4, lengths: [1] },
      brick: { degree: 6, lengths: [1, Math.sqrt(1.25)] },
      hex: { degree: 6, lengths: [1] },
    }
    for (const lattice of LATTICES) {
      const e = layOut(look({ lattice }), view({ angle: 0 }))
      const degree = new Map<string, number>()
      for (const { a, b } of linksOf(e)) {
        const length = Math.hypot(b.x - a.x, b.y - a.y)
        expect(expected[lattice].lengths.some((l) => Math.abs(l - length) < 1e-4)).toBe(true)
        for (const end of [a, b]) degree.set(key(end.x, end.y), (degree.get(key(end.x, end.y)) ?? 0) + 1)
      }
      // A shape well inside the laid out region has all its neighbours laid out too.
      const inner = shapesOf(e).filter((s) => Math.abs(s.x) < 3 && Math.abs(s.y) < 3)
      expect(inner.length).toBeGreaterThan(4)
      for (const s of inner) expect(degree.get(key(s.x, s.y))).toBe(expected[lattice].degree)
    }
  })

  it("lays out a shape wherever the screen is, however the layer is turned", () => {
    for (const angle of [0, 0.7, 2]) {
      const v = view({ angle })
      const e = layOut(look({ lattice: "hex" }), v)
      const centres = shapesOf(e)
      // The screen's corners, in lattice space relative to the origin.
      for (const [px, py] of [
        [-300, -200],
        [300, -200],
        [-300, 200],
        [300, 200],
        [0, 0],
      ]) {
        const c = Math.cos(-angle)
        const s = Math.sin(-angle)
        const qx = (c * px! - s * py!) / v.scale
        const qy = (s * px! + c * py!) / v.scale
        const nearest = Math.min(...centres.map((k) => Math.hypot(k.x - qx, k.y - qy)))
        expect(nearest).toBeLessThan(0.6)
      }
    }
  })

  it("keeps the numbers it hands the GPU small however far the lattice has drifted", () => {
    const e = layOut(look(), view({ origin: [123456.25, -98765.5] }))
    for (const s of shapesOf(e)) {
      expect(Math.abs(s.x)).toBeLessThan(12)
      expect(Math.abs(s.y)).toBeLessThan(12)
    }
  })

  it("lays out no links at links 0, and nothing at all for a layer too fine to draw", () => {
    expect(layOut(look({ links: 0 }), view()).linkCount).toBe(0)
    const fine = layOut(look(), view({ scale: 0.5 }))
    expect(fine.tooFine).toBe(true)
    expect(fine.shapeCount).toBe(0)
  })

  it("leaves out a shape that has faded or shrunk to nothing", () => {
    // Square, two inks half a cycle apart: at t = 0 ink 0 is at 0 and gone.
    const gone = layOut(look({ presence: perInk(0, 1), oscTime: 0 }), view())
    expect(new Set(shapesOf(gone).map((s) => s.ink))).toEqual(new Set([1]))
  })

  it("takes the inks in turn when a route runs one copy per ink", () => {
    const route = perInk(0, 1, 4)
    for (const t of [0, 0.7, 1.9, 3.3]) {
      expect(voiced(route, 0, 2, 0, 0, t)).toBeCloseTo(voiced(route, 1, 2, 0, 0, t + 2), 9)
      // Each ink a third of a cycle on from the one before: ink 1 is where ink 0 will be a third of a period later.
      expect(voiced(route, 1, 3, 0, 0, t)).toBeCloseTo(voiced(route, 0, 3, 0, 0, t + 4 / 3), 9)
      expect(voiced(route, 2, 3, 0, 0, t)).toBeCloseTo(voiced(route, 0, 3, 0, 0, t + 8 / 3), 9)
    }
  })

  it("gives each shape its own copy when a route runs per shape, the same copy every frame", () => {
    const route = perShape(0, 1)
    const values = [0, 1, 2, 3, 4, 5].map((cx) => voiced(route, 0, 2, cx, 0, 2.5))
    expect(new Set(values.map((v) => v.toFixed(6))).size).toBeGreaterThan(4)
    expect(voiced(route, 0, 2, 3, 0, 2.5)).toBe(values[3])
  })

  it("holds the pattern off blank: the inks together never show less than hold", () => {
    const hold = 0.3
    for (const t of [0, 0.5, 1, 1.5, 2, 3]) {
      // Both routes swinging to nothing, out of step.
      const l = look({ presence: perInk(0, 1, 3), weight: perInk(0, 0.6, 5), hold, oscTime: t })
      const vis = [0, 1].map((k) => {
        const [p, w] = shown(l, k, 2, 0, 0)
        return p * Math.min(1, w / l.full)
      })
      expect(vis[0]! + vis[1]!).toBeGreaterThanOrEqual(hold - 1e-9)
    }
  })
})

/**
 * Lines and ribbons: each strand's presence and width worked out once a frame,
 * which the shader looks up by the strand a pixel is on. A pixel whose strand
 * falls outside the table is drawn with the edge strand's values instead.
 */
describe("patterns' strands", () => {
  const swell = { depth: 0.9, rate: 0.2, phase: 0, least: 0, most: 0.98 }
  const family = (across: [number, number], slack: number): Family => ({ across, slack, swell })

  it("holds every strand a pixel can be on, however the layer is turned or has drifted", () => {
    for (const v of [view(), view({ angle: 2.1, origin: [123.4, -56.7] }), view({ scale: 9, angle: -0.8 })]) {
      for (const f of [
        family([1, 0], 0),
        family([0, 1], 0),
        family([Math.cos(1), Math.sin(1)], 0.35),
        family([0.6, 0.8], 1),
      ]) {
        const { lo, count } = strandSpan(v, f)
        const c = Math.cos(-v.angle)
        const s = Math.sin(-v.angle)
        let least = Infinity
        let most = -Infinity
        for (let x = -v.width / 2; x <= v.width / 2; x += v.width / 40) {
          for (let y = -v.height / 2; y <= v.height / 2; y += v.height / 40) {
            const qx = (c * x - s * y) / v.scale + v.origin[0]
            const qy = (s * x + c * y) / v.scale + v.origin[1]
            const d = qx * f.across[0] + qy * f.across[1]
            for (const stray of [-f.slack, 0, f.slack]) {
              least = Math.min(least, Math.floor(d + stray))
              most = Math.max(most, Math.floor(d + stray))
            }
          }
        }
        expect(least).toBeGreaterThanOrEqual(lo)
        expect(most).toBeLessThan(lo + count)
        // And no wider than the screen needs: the grid's corners are the screen's.
        expect(count).toBeLessThanOrEqual(most - least + 1)
      }
    }
  })

  it("stops at its table's width for a layer finer than a strand can be drawn", () => {
    expect(strandSpan(view({ scale: 0.1 }), family([1, 0], 0)).count).toBe(MOST_STRANDS)
  })

  it("gives each strand its ink's presence and width, alternate strands the other ink", () => {
    const l = look({ presence: perInk(0, 1), weight: perInk(0.2, 0.8), full: 0.8 })
    const into = new Float32Array(MOST_STRANDS * 2)
    const { lo, count } = strands(l, view(), 0, family([1, 0], 0), into)
    expect(count).toBeGreaterThan(4)
    for (let j = 0; j < count; j++) {
      const [p, w] = shown(l, (((lo + j) % 2) + 2) % 2, 2, 0, 0)
      expect(into[j * 2]).toBeCloseTo(p, 6)
      expect(into[j * 2 + 1]).toBeCloseTo(Math.min(0.98, w), 6)
    }
    expect(into[0]).not.toBeCloseTo(into[2]!, 3)
  })

  it("swells each strand on its own phase, coming round every twelve, inside its least and most", () => {
    const l = look({ morph: 1, time: 0.7, weight: still(0.9), full: 0.9 })
    const into = new Float32Array(MOST_STRANDS * 2)
    const { count } = strands(l, view({ scale: 10 }), 0, family([1, 0], 0), into)
    const widths = Array.from({ length: count }, (_, j) => into[j * 2 + 1]!)
    expect(new Set(widths.slice(0, 12).map((w) => w.toFixed(4))).size).toBeGreaterThan(6)
    for (let j = 0; j + 12 < count; j++) expect(widths[j + 12]).toBeCloseTo(widths[j]!, 5)
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...widths)).toBeLessThanOrEqual(Math.fround(0.98))
  })

  it("gives each strand its own copy when a route runs per strand, apart from the same strand of another family", () => {
    const l = look({ presence: perShape(0, 1) })
    const a = new Float32Array(MOST_STRANDS * 2)
    const b = new Float32Array(MOST_STRANDS * 2)
    const spanA = strands(l, view({ angle: 0 }), 0, family([1, 0], 0), a)
    const spanB = strands(l, view({ angle: 0 }), 1, family([1, 0], 0), b)
    expect(spanB).toEqual(spanA)
    const presences = Array.from({ length: spanA.count }, (_, j) => a[j * 2]!)
    expect(new Set(presences.map((p) => p.toFixed(3))).size).toBeGreaterThan(spanA.count / 2)
    expect(presences.filter((p, j) => Math.abs(p - b[j * 2]!) > 1e-3).length).toBeGreaterThan(spanA.count / 2)
  })
})
