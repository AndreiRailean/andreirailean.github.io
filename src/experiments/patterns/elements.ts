/**
 * The shapes' geometry: one list a frame of every shape on screen and every
 * link between two of them, worked out once on the CPU and drawn from.
 *
 * **Why a list rather than a search per pixel.** The shapes sit on a lattice
 * and every one of them follows the same oscillators, so each frame has one
 * answer to where each shape is, how big, how present and which ink. Working
 * that out here, once, means a link is drawn between two entries of the same
 * list as the shapes it joins: it cannot disagree with them. A fragment shader
 * searching the cells round each of 24 million pixels for the shapes that
 * might reach it worked the same answer out again per pixel, and drew lattice
 * at 3.5 fps on a 3304x1813 @2x window.
 */
import { waveAt, type OscShape } from "@/experiments/oscillator"
import type { Lattice } from "@/experiments/patterns/settings"

/** How an element route runs: one value for the scene, one copy per ink, or one per shape. */
export type ElementRoute = {
  voice: 0 | 1 | 2
  /** The scene's value, when voice is 0. */
  value: number
  osc: { shape: OscShape; period: number; spread: number } | null
  /** The two ends the oscillator swings between. */
  ends: [number, number]
}

/** How a layer's lattice meets the screen: q = rot(p, -angle) / scale + origin, p in css px from the centre. */
export type View = {
  width: number
  height: number
  /** Css px a repeat. */
  scale: number
  /** Radians. */
  angle: number
  origin: [number, number]
}

export type Look = {
  lattice: Lattice
  vary: number
  links: number
  /** Whether the shapes turn as they evolve, as gears do: polygon, star and flower. */
  gears: boolean
  morph: number
  /** The evolve clock. */
  time: number
  /** The oscillators' clock. */
  oscTime: number
  presence: ElementRoute
  weight: ElementRoute
  /** The least of the pattern that stays; 0 lets it go. */
  hold: number
  /** The weight a whole shape has. */
  full: number
  /** How far an outline reaches beyond its radius at most. */
  reach: number
}

/** Floats a shape takes: centre x, y (from the view's origin), radius, turn, presence, ink. */
export const SHAPE_FLOATS = 6
/** Floats a link takes: two ends, each x, y, half-width, presence, ink. */
export const LINK_FLOATS = 10

/** More shapes than this in a layer are not laid out: cells that small are under a couple of pixels. */
export const MOST_SHAPES = 200_000

export type Elements = {
  shapes: Float32Array
  shapeCount: number
  links: Float32Array
  linkCount: number
  /** Whether the layer was too fine to lay out. */
  tooFine: boolean
}

const TAU = Math.PI * 2

/** A cell's draw `salt`, 0 to 1. */
export function hash(a: number, b: number, salt: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

const mod = (a: number, n: number) => ((a % n) + n) % n
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Which ink a cell's shape takes. Square: a two-ink checker. Brick and hex: three inks, no two neighbours alike. */
export function inkOf(lattice: Lattice, cx: number, cy: number): number {
  return lattice === "square" ? mod(cx + cy, 2) : mod(cx - Math.floor(cy / 2) - cy, 3)
}

/** Ink classes a lattice colours in. */
export const classesOf = (lattice: Lattice) => (lattice === "square" ? 2 : 3)

/** A route's value for one shape: its ink `cls` of `classes`, at cell (cx, cy). */
export function voiced(route: ElementRoute, cls: number, classes: number, cx: number, cy: number, t: number): number {
  if (route.voice === 0 || !route.osc) return route.value
  let phase: number
  let stray: number
  let key: number
  if (route.voice === 1) {
    // Per ink: each class a fixed step round the cycle from the next, so they take turns.
    phase = cls / classes
    key = cls + 1
    stray = 2 * hash(key, 17, 0) - 1
  } else {
    phase = hash(cx, cy, 31)
    stray = 2 * hash(cx, cy, 57) - 1
    key = Math.floor(hash(cx, cy, 91) * 997) + 1
  }
  const { shape, period, spread } = route.osc
  const p = Math.max(0.05, period * (1 + Math.min(0.95, spread) * stray))
  const [from, to] = route.ends
  return from + (to - from) * waveAt(shape, t / p + phase, key)
}

/**
 * A shape's presence and weight, lifted so the pattern never goes blank: the
 * most visible ink is never let below `hold`. Presence and weight each move
 * the same share of the way to whole, the share chosen so their product is
 * the target exactly; raising either one alone overshot a set that was whole
 * in one and gone in the other, and one frame in thirty changed 4.9% of the
 * ink. Per shape voices are not held: there is no one most visible set.
 */
export function shown(look: Look, cls: number, classes: number, cx: number, cy: number): [number, number] {
  const t = look.oscTime
  const p = clamp01(voiced(look.presence, cls, classes, cx, cy, t))
  const w = voiced(look.weight, cls, classes, cx, cy, t)
  if (look.hold <= 0 || look.presence.voice === 2 || look.weight.voice === 2) return [p, w]
  const full = Math.max(look.full, 1e-4)
  const vis: number[] = []
  let m = 0
  for (let k = 0; k < classes; k++) {
    const pk = clamp01(voiced(look.presence, k, classes, cx, cy, t))
    const wk = clamp01(voiced(look.weight, k, classes, cx, cy, t) / full)
    vis.push(pk * wk)
    m = Math.max(m, pk * wk)
  }
  if (m >= look.hold) return [p, w]
  // A softmax share of the shortfall, so the lift moves smoothly from one ink to the next.
  const SHARE = 4
  const den = vis.reduce((s, v) => s + Math.exp(SHARE * (v - m)), 0)
  const rel = clamp01(w / full)
  const target = p * rel + ((look.hold - m) * Math.exp(SHARE * (p * rel - m))) / den
  const qa = (1 - p) * (1 - rel)
  const qb = p * (1 - rel) + rel * (1 - p)
  const qc = p * rel - target
  let sh = qa > 1e-5 ? (-qb + Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc))) / (2 * qa) : -qc / Math.max(qb, 1e-5)
  sh = clamp01(sh)
  return [p + (1 - p) * sh, (rel + (1 - rel) * sh) * full]
}

// ---------------------------------------------------------------- strands
//
// Lines and ribbons are drawn per pixel, but which line a pixel is on is all
// the shader needs to know: every line follows the same oscillators, so each
// frame has one answer to how present and how wide each one is. A fragment
// shader working that out again for every pixel, up to eight times over for a
// stepped line, drew wavy at 1.7 fps in a software renderer at 1280x900. The
// answers are worked out here once a frame, and the shader looks them up.

/**
 * Lines or ribbons one family's table holds. The finest a layer gets is a
 * 2 css px repeat (scale 8, ratio 0.5, third layer), so this covers a window
 * 4096 css px across; past that, strands beyond the last take its values.
 */
export const MOST_STRANDS = 2048

/** How a family's strands swell as the pattern evolves: depth and rate of the swell, its phase, and the widths it stays between. */
export type Swell = { depth: number; rate: number; phase: number; least: number; most: number }

/** A family of strands: the direction it counts across, how far a strand's index can stray from its line's, and how it swells. */
export type Family = { across: [number, number]; slack: number; swell: Swell }

/** A swell's per-strand phase comes round every 12 strands, 5/12 of a turn apart. */
const SWELL_STEP = (TAU * 5) / 12

/**
 * The whole indices a family takes across the screen: every `floor(dot(q,
 * across) + δ)` with |δ| ≤ slack, for q anywhere on screen. The shader clamps
 * to it, so a span that falls short draws the edge strand where another
 * belonged.
 */
export function strandSpan(view: View, family: Family): { lo: number; count: number } {
  const [ox, oy] = view.origin
  const c = Math.cos(-view.angle)
  const s = Math.sin(-view.angle)
  let min = Infinity
  let max = -Infinity
  for (const [px, py] of [
    [-view.width / 2, -view.height / 2],
    [view.width / 2, -view.height / 2],
    [-view.width / 2, view.height / 2],
    [view.width / 2, view.height / 2],
  ] as const) {
    const qx = (c * px - s * py) / view.scale + ox
    const qy = (s * px + c * py) / view.scale + oy
    const d = qx * family.across[0] + qy * family.across[1]
    min = Math.min(min, d)
    max = Math.max(max, d)
  }
  const lo = Math.floor(min - family.slack)
  return { lo, count: Math.min(MOST_STRANDS, Math.floor(max + family.slack) - lo + 1) }
}

/**
 * Each strand of a family on screen, as presence then width, two floats a
 * strand from `lo`. A strand's ink class is its parity, so alternate lines
 * take turns as the inks of a lattice do; `family` keys its copies apart
 * from another family's.
 */
export function strands(look: Look, view: View, family: number, of: Family, into: Float32Array) {
  const span = strandSpan(view, of)
  const perStrand = look.presence.voice === 2 || look.weight.voice === 2
  const byInk = perStrand ? [] : [shown(look, 0, 2, 0, 0), shown(look, 1, 2, 0, 0)]
  const { depth, rate, phase, least, most } = of.swell
  for (let j = 0; j < span.count; j++) {
    const idx = span.lo + j
    const parity = mod(idx, 2)
    const [p, w] = perStrand ? shown(look, parity, 2, idx, family) : byInk[parity]!
    const swell = 1 + look.morph * depth * Math.sin(look.time * TAU * rate + mod(idx, 12) * SWELL_STEP + phase)
    into[j * 2] = p
    into[j * 2 + 1] = Math.min(most, Math.max(least, w * swell))
  }
  return span
}

type Node = { x: number; y: number; ink: number; p: number; hw: number }

/**
 * Every shape whose reach meets the screen, and every link between two
 * neighbours: right along the row, and up to the one above on a square
 * lattice or the two above on brick and hex.
 */
export function layOut(look: Look, view: View, into?: Elements): Elements {
  const hex = look.lattice === "hex"
  const rh = hex ? Math.sqrt(3) / 2 : 1
  const offset = look.lattice === "square" ? 0 : 0.5
  const classes = classesOf(look.lattice)
  const perShape = look.presence.voice === 2 || look.weight.voice === 2
  // Unless a shape runs its own copy, what shows depends on its ink alone.
  const byInk = perShape ? [] : Array.from({ length: classes }, (_, k) => shown(look, k, classes, 0, 0))

  // The screen's corners in lattice space, and a margin a shape at its widest reaches across.
  const c = Math.cos(-view.angle)
  const s = Math.sin(-view.angle)
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [px, py] of [
    [-view.width / 2, -view.height / 2],
    [view.width / 2, -view.height / 2],
    [-view.width / 2, view.height / 2],
    [view.width / 2, view.height / 2],
  ] as const) {
    const qx = (c * px - s * py) / view.scale
    const qy = (s * px + c * py) / view.scale
    minX = Math.min(minX, qx)
    maxX = Math.max(maxX, qx)
    minY = Math.min(minY, qy)
    maxY = Math.max(maxY, qy)
  }
  const margin = 2
  const [ox0, oy0] = view.origin
  const cy0 = Math.floor((minY + oy0) / rh) - margin
  const cy1 = Math.floor((maxY + oy0) / rh) + margin
  const columns = Math.ceil(maxX - minX) + 2 * margin + 2
  const estimate = (cy1 - cy0 + 1) * columns
  const out = into ?? {
    shapes: new Float32Array(0),
    shapeCount: 0,
    links: new Float32Array(0),
    linkCount: 0,
    tooFine: false,
  }
  out.shapeCount = 0
  out.linkCount = 0
  out.tooFine = estimate > MOST_SHAPES
  if (out.tooFine) return out
  if (out.shapes.length < estimate * SHAPE_FLOATS) out.shapes = new Float32Array(estimate * SHAPE_FLOATS)
  if (look.links > 0 && out.links.length < estimate * 3 * LINK_FLOATS) {
    out.links = new Float32Array(estimate * 3 * LINK_FLOATS)
  }

  const rows: { start: number; nodes: Node[] }[] = []
  for (let cy = cy0; cy <= cy1; cy++) {
    const ox = offset * mod(cy, 2)
    const start = Math.floor(minX + ox0 - ox) - margin
    const end = Math.floor(maxX + ox0 - ox) + margin
    const nodes: Node[] = []
    for (let cx = start; cx <= end; cx++) {
      const ink = inkOf(look.lattice, cx, cy)
      const size = 1 + look.vary * 0.3 * (hash(cx, cy, 7) - 0.5)
      let spin = look.vary * (hash(cx, cy, 3) - 0.5) * TAU
      // Geometric shapes turn as they evolve, neighbours turning opposite ways, as gears do.
      if (look.gears) spin += (ink === 1 ? -1 : 1) * look.morph * look.time * 0.6
      const [p, w] = perShape ? shown(look, ink, classes, cx, cy) : byInk[ink]!
      // Relative to the view's origin, so the floats the GPU gets stay small however far the lattice drifts.
      const x = cx + 0.5 + ox - ox0
      const y = (cy + 0.5) * rh - oy0
      const radius = w * 0.5 * size
      nodes.push({ x, y, ink, p, hw: look.links * 0.25 * w * size })
      if (p > 0 && radius > 0) {
        const o = out.shapeCount++ * SHAPE_FLOATS
        out.shapes[o] = x
        out.shapes[o + 1] = y
        out.shapes[o + 2] = radius
        out.shapes[o + 3] = spin
        out.shapes[o + 4] = p
        out.shapes[o + 5] = ink
      }
    }
    rows.push({ start, nodes })
  }

  if (look.links <= 0) return out
  const link = (a: Node, b: Node) => {
    if ((a.p <= 0 || a.hw <= 0) && (b.p <= 0 || b.hw <= 0)) return
    const o = out.linkCount++ * LINK_FLOATS
    const l = out.links
    l[o] = a.x
    l[o + 1] = a.y
    l[o + 2] = a.hw
    l[o + 3] = a.p
    l[o + 4] = a.ink
    l[o + 5] = b.x
    l[o + 6] = b.y
    l[o + 7] = b.hw
    l[o + 8] = b.p
    l[o + 9] = b.ink
  }
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]!
    const above = rows[r + 1]
    const cy = cy0 + r
    row.nodes.forEach((a, i) => {
      const right = row.nodes[i + 1]
      if (right) link(a, right)
      if (!above) return
      const cx = row.start + i
      const ox = offset * mod(cy, 2)
      const oxAbove = offset * mod(cy + 1, 2)
      // The column above: straight up on a square lattice, half a cell either side otherwise.
      const ups = offset === 0 ? [cx + 0.5 + ox] : [cx + ox, cx + 1 + ox]
      for (const ux of ups) {
        const b = above.nodes[Math.round(ux - 0.5 - oxAbove) - above.start]
        if (b) link(a, b)
      }
    })
  }
  return out
}
