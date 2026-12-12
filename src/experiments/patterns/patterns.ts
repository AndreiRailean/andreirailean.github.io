/**
 * Repeating patterns, drawn per pixel by a fragment shader and copied onto the
 * piece's 2d canvas.
 *
 * **Why WebGL into a 2d canvas rather than WebGL on the page.** A pattern is a
 * function of position, which is a shader's shape; on a 2d context the same
 * picture at 3360x1739 @2x would be tens of millions of path operations a
 * frame. But every reader of a piece — the wiring spec's `litPixels`, the
 * poster capture, `measure()` below — asks the canvas for a 2d context, and a
 * canvas that has handed out a webgl2 context returns null for one. So the
 * shader draws into an offscreen canvas and each frame is `drawImage`d across,
 * which keeps the piece a 2d canvas to everything outside this file.
 *
 * **The palette is chosen here, on the CPU, as a colour harmony in OKLCH** —
 * hues turned about one hue by fixed angles, with lightness spread across the
 * inks — and handed to the shader as five inks and a ground. The shader only
 * decides which ink each pixel takes.
 */

import { wrapHue } from "@/experiments/simulation/colour"
import { context2d, fitCanvas } from "@/experiments/simulation/canvas"
import { steadyLoop } from "@/experiments/simulation/loop"
import { hashSeed, makeRng } from "@/experiments/random"
import { bankOsc, between, OSC_SHAPES, oscValue } from "@/experiments/oscillator"
import {
  CLOCK_RATE,
  FORMS,
  LATTICES,
  MODES,
  type Harmony,
  type Mode,
  type Settings,
  type SettKind,
  type Source,
  type Voice,
  WAVES,
} from "@/experiments/patterns/settings"

export type Rgb = [number, number, number]

/** Inks in a palette. Layer `i` starts at ink `2i`, so three layers reach all five. */
export const INKS = 5
/** Where "one hue and an accent" puts its accent among the inks. */
const ACCENT = 3
/** Harmonics in a shape's outline. */
const HARMONICS = 5

// ---------------------------------------------------------------- colour
//
// A copy of hexgrid's conversion and gamut pull. The second copy; the third
// hoists it to `simulation/colour.ts`.

/** OKLCH to sRGB 0–1, unclipped; a channel outside 0–1 is out of gamut. */
function oklchToSrgb(l: number, c: number, hDeg: number): Rgb {
  const h = (hDeg * Math.PI) / 180
  const a = c * Math.cos(h)
  const b = c * Math.sin(h)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ]
  const encode = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.sign(v) * Math.abs(v) ** (1 / 2.4) - 0.055)
  return [encode(lin[0]!), encode(lin[1]!), encode(lin[2]!)]
}

const inGamut = (rgb: Rgb) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4)

/** The most chroma up to `c` this hue shows at this lightness. */
function pull(l: number, c: number, hue: number): number {
  let lo = 0
  let hi = c
  if (inGamut(oklchToSrgb(l, c, hue))) return c
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2
    if (inGamut(oklchToSrgb(l, mid, hue))) lo = mid
    else hi = mid
  }
  return lo
}

/** The colour at this lightness and hue, as saturated as asked or as the screen allows, keeping lightness. */
function ink(l: number, c: number, hue: number): Rgb {
  const at = Math.min(0.99, Math.max(0.01, l))
  const rgb = oklchToSrgb(at, pull(at, c, hue), hue)
  return rgb.map((v) => Math.min(1, Math.max(0, v))) as Rgb
}

/** Each harmony's hues, as turns from the base hue in degrees. */
export const HUES: Record<Exclude<Harmony, "bw" | "accent">, readonly number[]> = {
  mono: [0],
  analogous: [0, -30, 30],
  complementary: [0, 180],
  split: [0, 150, 210],
  triad: [0, 120, 240],
  square: [0, 90, 180, 270],
}

/**
 * Lightness steps, in halves of `spread`, one per pass through a harmony's
 * hues: the first pass sits at `light`, the next darker, then lighter. One hue
 * takes all five passes, so it is five gradations of itself.
 */
const STEPS = [0, -1, 1, -0.5, 0.5]

export type Palette = { ground: Rgb; inks: Rgb[] }

/** The ground and the five inks, with the whole harmony turned `turn` degrees on. */
export function palette(settings: Settings, turn = 0): Palette {
  const { chroma, light, spread, ground } = settings
  const hue = wrapHue(settings.hue + turn)

  if (settings.harmony === "bw") {
    // Pure black and white at spread 0; spread steps the inks into grey.
    const on = ground === "light" ? 0.0 : 1.0
    const toward = ground === "light" ? 1 : -1
    const groundL = ground === "light" ? 1 : ground === "tint" ? 0.32 : 0
    const inks: Rgb[] = []
    for (let k = 0; k < INKS; k++) {
      const v = grey(on + toward * spread * [0, 1, 0.5, 1.5, 0.25][k]!)
      inks.push(v)
    }
    return { ground: grey(groundL), inks }
  }

  const inks: Rgb[] = []
  if (settings.harmony === "accent") {
    // Four gradations of the hue, and its opposite at the middle lightness in
    // the fourth place, which is where a second line, a weft ribbon or the
    // second layer's shapes reach it — present, never the main ink.
    for (const step of [0, -1, 1, -0.5]) inks.push(ink(light + (spread / 2) * step, chroma, hue))
    inks.splice(ACCENT, 0, ink(light, chroma, hue + 180))
    inks.length = INKS
    return { ground: groundOf(settings, hue), inks }
  }
  const hues = HUES[settings.harmony]
  for (let k = 0; k < INKS; k++) {
    const pass = Math.floor(k / hues.length)
    const h = hue + hues[k % hues.length]!
    inks.push(ink(light + (spread / 2) * STEPS[pass]!, chroma, h))
  }
  return { ground: groundOf(settings, hue), inks }
}

function groundOf({ ground, chroma }: Settings, hue: number): Rgb {
  if (ground === "dark") return ink(0.14, Math.min(0.03, chroma * 0.25), hue)
  if (ground === "light") return ink(0.96, Math.min(0.02, chroma * 0.15), hue)
  return ink(0.3, chroma * 0.7, hue)
}

/** A neutral grey at OKLCH lightness `l`, as sRGB. */
function grey(l: number): Rgb {
  const v = oklchToSrgb(Math.min(1, Math.max(0, l)), 0, 0)[0]
  const c = Math.min(1, Math.max(0, v))
  return [c, c, c]
}

export const hex = (rgb: Rgb) =>
  `#${rgb
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`

// ---------------------------------------------------------------- seeded structure

/** One stripe of a tartan sett: its share of half the sett, and its ink — 5 is the ground. */
export type Stripe = { width: number; ink: number }

/** Thread counts a sett's stripes are drawn from, as real setts are written. */
const COUNTS = [2, 4, 4, 6, 8, 8, 12, 16, 24, 32]

/**
 * Half a sett, from the seed: `count` stripes, no two neighbours the same ink.
 * Even: `count` equal stripes, the ground alternating with the inks in turn.
 */
export function sett(seed: number, count: number, kind: SettKind = "seeded", accent = false): Stripe[] {
  if (kind === "even") {
    return Array.from({ length: count }, (_, k) => ({
      width: 1 / count,
      ink: k % 2 === 0 ? INKS : Math.floor(k / 2) % INKS,
    }))
  }
  const rng = makeRng(hashSeed(seed, 1))
  const stripes: Stripe[] = []
  let previous = -1
  for (let k = 0; k < count; k++) {
    let inkIndex = Math.floor(rng() * (INKS + 1))
    if (inkIndex === previous) inkIndex = (inkIndex + 1) % (INKS + 1)
    previous = inkIndex
    const width = COUNTS[Math.floor(rng() * COUNTS.length)]!
    // An accent is a stripe here and there, so it always takes the narrowest
    // count; the width is still drawn, so the other stripes keep theirs.
    stripes.push({ width: accent && inkIndex === ACCENT ? COUNTS[0]! : width, ink: inkIndex })
  }
  // And present: half of all seeds drew no accent stripe at all. Then the
  // narrowest stripe takes it, which no neighbour can share, since none has it.
  if (accent && !stripes.some((s) => s.ink === ACCENT)) {
    const narrowest = stripes.reduce((best, s, k) => (s.width < stripes[best]!.width ? k : best), 0)
    stripes[narrowest] = { width: COUNTS[0]!, ink: ACCENT }
  }
  const total = stripes.reduce((sum, s) => sum + s.width, 0)
  return stripes.map((s) => ({ width: s.width / total, ink: s.ink }))
}

/** A shape's outline: `HARMONICS` sines round the circle, each with an amplitude, a phase and a rate. */
export type Harmonic = { amp: number; phase: number; rate: number }

/** The sett's widths at evolve time `t`, each breathing on its own phase, as shares of half the sett. */
export function settAt(stripes: Stripe[], morph: number, t: number): Stripe[] {
  const widths = stripes.map((s, k) => s.width * (1 + morph * 0.7 * Math.sin(t * Math.PI * 2 * 0.12 + k * 1.9)))
  const total = widths.reduce((sum, w) => sum + w, 0)
  return stripes.map((s, k) => ({ width: widths[k]! / total, ink: s.ink }))
}

/** Each harmonic's amplitude and phase at evolve time `t`. Morph 0 holds the seeded outline. */
export function shapeAt(harmonics: Harmonic[], morph: number, t: number): { amp: number; phase: number }[] {
  const TAU = Math.PI * 2
  return harmonics.map((h, k) => ({
    amp: h.amp * (1 + morph * 0.8 * Math.sin(t * TAU * 0.06 * (k + 1) * h.rate + h.phase * 2)),
    phase: h.phase + morph * 2.5 * Math.sin(t * TAU * 0.08 * h.rate + h.phase),
  }))
}

export function shape(seed: number): Harmonic[] {
  const rng = makeRng(hashSeed(seed, 2))
  const raw = Array.from({ length: HARMONICS }, (_, k) => ({
    amp: (0.3 + 0.7 * rng()) / (k + 1) ** 0.7,
    phase: rng() * Math.PI * 2,
    rate: (rng() < 0.5 ? -1 : 1) * (0.4 + rng()),
  }))
  const total = raw.reduce((sum, h) => sum + h.amp, 0)
  return raw.map((h) => ({ ...h, amp: h.amp / total }))
}

// ---------------------------------------------------------------- threads

/** A thread's dye: its main ink, a second ink it shares, and the second's share of it. 5 is the ground. */
export type ThreadDye = { a: number; b: number; f: number }

/**
 * Half a sett counted in threads, as cloth is: `count` threads, each dyed with
 * the stripes it lies under. A thread a stripe's edge crosses takes both inks
 * in proportion, so as a stripe widens the next thread darkens into it whole,
 * rather than the edge cutting a thread into a sliver the twill then breaks
 * into specks. That sliver is what made houndstooth look broken in motion.
 */
export function threadsOf(stripes: Stripe[], count: number): ThreadDye[] {
  const edges: number[] = []
  let acc = 0
  for (const s of stripes) edges.push((acc += s.width))
  const out: ThreadDye[] = []
  let k = 0
  for (let j = 0; j < count; j++) {
    const lo = j / count
    const hi = (j + 1) / count
    // Overlap of each stripe with [lo, hi], keeping the two largest.
    let a = -1
    let wa = 0
    let b = -1
    let wb = 0
    while (k < stripes.length - 1 && edges[k]! <= lo) k++
    for (let m = k; m < stripes.length; m++) {
      const start = m === 0 ? 0 : edges[m - 1]!
      if (start >= hi) break
      const w = Math.min(hi, edges[m]!) - Math.max(lo, start)
      if (w <= 0) continue
      const inkIndex = stripes[m]!.ink
      if (inkIndex === a) wa += w
      else if (inkIndex === b) wb += w
      else if (w > wa) {
        b = a
        wb = wa
        a = inkIndex
        wa = w
      } else if (w > wb) {
        b = inkIndex
        wb = w
      }
    }
    if (wb > wa) [a, wa, b, wb] = [b, wb, a, wa]
    out.push({ a: Math.max(0, a), b: b < 0 ? Math.max(0, a) : b, f: wa + wb > 0 ? wb / (wa + wb) : 0 })
  }
  return out
}

// ---------------------------------------------------------------- shaders

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

/** The thread texture's width; a layer's half sett wraps onto `THREAD_ROWS` rows of it. */
const THREAD_COLS = 1024
const THREAD_ROWS = 4
/** Most threads in half a sett: the largest repeat over the finest thread, with a little room. */
const MAX_THREADS = THREAD_COLS * THREAD_ROWS

/** Routes the shader runs per element: presence, then weight. */
const PRESENCE = 0
const WEIGHT = 1

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;

uniform vec2 uRes;
uniform float uDpr;
uniform int uMode;
uniform float uScale;
uniform float uAngle;
uniform int uCross;
uniform float uWobble;
uniform int uLayers;
uniform float uRatio;
uniform float uShift;
uniform float uTurn;
uniform float uVeil;
uniform float uMorph;
uniform float uTime;
uniform vec2 uDrift[3];
uniform vec3 uInks[${INKS}];
uniform vec3 uGround;
uniform vec2 uShape[${HARMONICS}];
uniform int uLattice;
uniform float uVary;
uniform int uUpper;
uniform int uWave;
uniform float uLinks;
uniform int uMirror;
uniform int uForm;
uniform float uSides;
uniform int uThreads[3];
uniform highp sampler2D uThreadTex;
uniform float uOscTime;
// Per element route — 0 presence, 1 weight: its voice (0 one value for the
// scene, 1 one copy per ink, 2 one per element), that value, the oscillator
// (shape, period, spread) and the two ends it swings between.
uniform int uVoice[2];
uniform float uScene[2];
uniform vec3 uOsc[2];
uniform vec2 uEnds[2];
// The weight a whole element has: the larger end of weight's swing, or the slider.
uniform float uWeightFull;
// The least of the pattern that stays: the most visible set of elements is never let below this.
uniform float uHold;

out vec4 outColor;

const float TAU = 6.28318530718;
const float PI = 3.14159265359;
// A per-repeat phase that comes round every 12 repeats. Indices are taken mod
// 12 before they are multiplied, because the drift is not wrapped and sin()
// of a large angle loses its precision.
const float STEP = TAU * 5.0 / 12.0;
// Cells are keyed for hashing mod this, which keeps the hash's argument small.
const float KEY = 48.0;

vec3 ink(int i) { return uInks[i % ${INKS}]; }
vec3 dye(int c, int base) { return c >= ${INKS} ? uGround : ink(base + c); }

vec2 rot(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

float hash(vec2 c) {
  return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
}

// The kit's oscillator shapes — oscillator.ts's waveAt — in order: sine,
// triangle, saw, square, random. Random eases between values drawn per cycle.
float oscWave(float shape, float x, float key) {
  float f = fract(x);
  if (shape < 0.5) return 0.5 - 0.5 * cos(TAU * f);
  if (shape < 1.5) return f < 0.5 ? 2.0 * f : 2.0 - 2.0 * f;
  if (shape < 2.5) return f;
  if (shape < 3.5) return f < 0.5 ? 0.0 : 1.0;
  float i = mod(floor(x), 4096.0);
  float e = f * f * (3.0 - 2.0 * f);
  return mix(hash(vec2(key, i)), hash(vec2(key, i + 1.0)), e);
}

// A route's value for one element: its ink class out of \`classes\`, and its key.
float voiced(int r, int cls, int classes, vec2 key) {
  int v = uVoice[r];
  if (v == 0) return uScene[r];
  vec3 o = uOsc[r];
  float phase;
  float stray;
  float k;
  if (v == 1) {
    // Per ink: each class a fixed step round the cycle from the next, so they take turns.
    phase = float(cls) / float(classes);
    k = float(cls) + 1.0;
    stray = 2.0 * hash(vec2(k, 17.0)) - 1.0;
  } else {
    phase = hash(key + 31.0);
    stray = 2.0 * hash(key + 57.0) - 1.0;
    k = floor(hash(key + 91.0) * 997.0);
  }
  float period = max(0.05, o.y * (1.0 + min(0.95, o.z) * stray));
  return mix(uEnds[r].x, uEnds[r].y, oscWave(o.x, uOscTime / period + phase, k));
}

// An element's presence and weight, lifted so the pattern never goes blank.
// Two routes on different periods drift in and out of step, and where one set
// has faded just as the other has shrunk, nothing is left: the scene seemed to
// fade out and restart. So when the most visible ink class — presence times
// weight as a share of a whole element — falls below uHold, the shortfall is
// added back, shared among the classes by a softmax of their visibility: the
// clear leader takes nearly all of it, two tied classes half each. Nothing in
// it divides by the visibility, which is what made an earlier version, which
// scaled every class by uHold over the leader's, flash as both neared nothing.
// Not for each-element copies, whose own phases never all agree.
// How sharply the shortfall goes to the leader: steeper holds the leader nearer uHold.
const float SHARE = 4.0;
vec2 shown(int cls, int classes, vec2 key) {
  float p = clamp(voiced(${PRESENCE}, cls, classes, key), 0.0, 1.0);
  float w = voiced(${WEIGHT}, cls, classes, key);
  if (uHold <= 0.0 || uVoice[0] == 2 || uVoice[1] == 2) return vec2(p, w);
  float full = max(uWeightFull, 1e-4);
  float vis[3];
  float m = 0.0;
  for (int k = 0; k < 3; k++) {
    vis[k] = 0.0;
    if (k >= classes) continue;
    float pk = clamp(voiced(${PRESENCE}, k, classes, key), 0.0, 1.0);
    float wk = clamp(voiced(${WEIGHT}, k, classes, key) / full, 0.0, 1.0);
    vis[k] = pk * wk;
    m = max(m, vis[k]);
  }
  if (m >= uHold) return vec2(p, w);
  float den = 0.0;
  for (int k = 0; k < 3; k++) {
    if (k < classes) den += exp(SHARE * (vis[k] - m));
  }
  float rel = clamp(w / full, 0.0, 1.0);
  float target = p * rel + (uHold - m) * exp(SHARE * (p * rel - m)) / den;
  // Presence and weight each move the same share s of the way to whole, s
  // chosen so their product is exactly the target. Raising either one to the
  // target's square root instead overshot a set that was whole in one and gone
  // in the other, and one frame in thirty changed 4.9% of the ink.
  float qa = (1.0 - p) * (1.0 - rel);
  float qb = p * (1.0 - rel) + rel * (1.0 - p);
  float qc = p * rel - target;
  float sh = qa > 1e-5 ? (-qb + sqrt(max(0.0, qb * qb - 4.0 * qa * qc))) / (2.0 * qa) : -qc / max(qb, 1e-5);
  sh = clamp(sh, 0.0, 1.0);
  return vec2(p + (1.0 - p) * sh, (rel + (1.0 - rel) * sh) * full);
}

// Each mode returns premultiplied colour and coverage.

// A sine, or a triangle wave through the same peaks.
float wave(float phase) {
  return uWave == 1 ? asin(sin(phase)) * 2.0 / PI : sin(phase);
}

// Distance from p to an axis-aligned segment, measured square, so a thick
// stroke along it has square ends and square corners.
float square(vec2 p, vec2 a, vec2 b) {
  vec2 e = abs(p - clamp(p, min(a, b), max(a, b)));
  return max(e.x, e.y);
}

// Distance from (x, v) to a stepped line centred on v = c: up at c + h for x
// in [0, 1), down at c - h for [1, 2), with square risers between. Measured to
// the path itself, so the risers are drawn as wide as the treads; offsetting
// the line across itself, as the smooth and zigzag waves do, would leave a gap
// at every riser.
float stepped(vec2 p, float c, float h) {
  float d = square(p, vec2(0.0, c + h), vec2(1.0, c + h));
  d = min(d, square(p, vec2(1.0, c - h), vec2(2.0, c - h)));
  d = min(d, square(p, vec2(0.0, c - h), vec2(0.0, c + h)));
  d = min(d, square(p, vec2(1.0, c - h), vec2(1.0, c + h)));
  return min(d, square(p, vec2(2.0, c - h), vec2(2.0, c + h)));
}

// One line of a family: its ink class, presence and width at this moment.
vec3 lineAt(float idx, int k, float t) {
  int parity = int(mod(idx, 2.0));
  vec2 pw = shown(parity, 2, vec2(mod(idx, KEY), float(k)));
  float w = clamp(pw.y * (1.0 + uMorph * 0.9 * sin(t * TAU * 0.2 + mod(idx, 12.0) * STEP + float(k) * 2.1)), 0.0, 0.98);
  return vec3(float(parity), pw.x, w);
}

// The stepped family: the nearest of the three lines that can reach this point.
vec4 steps(vec2 q, vec2 n, vec2 tg, int k, int base, float t) {
  float h = uWobble * 0.35;
  float phase = (float(k) * 1.7 + uMorph * t * TAU * 0.25) / PI;
  float v = dot(q, n);
  vec2 p = vec2(mod(dot(q, tg) + phase, 2.0), v);
  float aa = length(fwidth(q)) * 0.7;
  float best = 0.0;
  int cls = 0;
  for (int m = -1; m <= 1; m++) {
    float idx = floor(v) + float(m);
    vec3 line = lineAt(idx, k, t);
    float d = stepped(p, idx + 0.5, h);
    float c = (1.0 - smoothstep(line.z * 0.5 - aa, line.z * 0.5 + aa, d)) * line.y * clamp(line.z * 0.5 / aa, 0.0, 1.0);
    if (c > best) {
      best = c;
      cls = int(line.x);
    }
  }
  return vec4(ink(base + 2 * k + cls) * best, best);
}

vec4 lines(vec2 q, int base, float t) {
  vec4 o = vec4(0.0);
  for (int k = 0; k < 3; k++) {
    if (k >= uCross) break;
    float a = float(k) * PI / float(uCross);
    vec2 n = vec2(cos(a), sin(a));
    vec2 tg = vec2(-n.y, n.x);
    if (uWave == 2) {
      vec4 st = steps(q, n, tg, k, base, t);
      o = o * (1.0 - st.a) + st;
      continue;
    }
    float along = mod(dot(q, tg), 2.0);
    float s = dot(q, n) + uWobble * 0.35 * wave(along * PI + float(k) * 1.7 + uMorph * t * TAU * 0.25);
    float idx = floor(s);
    int parity = int(mod(idx, 2.0));
    vec2 key = vec2(mod(idx, KEY), float(k));
    vec2 pw = shown(parity, 2, key);
    float w0 = pw.y;
    float w = clamp(w0 * (1.0 + uMorph * 0.9 * sin(t * TAU * 0.2 + mod(idx, 12.0) * STEP + float(k) * 2.1)), 0.0, 0.98);
    float d = abs(fract(s) - 0.5);
    float aa = fwidth(s);
    // As for shapes: a line thinned to nothing takes its last hairline with it.
    float c = (1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, d)) * pw.x * clamp(w * 0.5 / aa, 0.0, 1.0);
    vec3 col = ink(base + 2 * k + parity);
    o = o * (1.0 - c) + vec4(col * c, c);
  }
  return o;
}

vec4 weave(vec2 q, int base, float t) {
  vec2 cell = floor(q);
  vec2 f = fract(q) - 0.5;
  int px = int(mod(cell.x, 2.0));
  int py = int(mod(cell.y, 2.0));
  vec2 kx = vec2(mod(cell.x, KEY), 0.0);
  vec2 ky = vec2(mod(cell.y, KEY), 1.0);
  vec2 pwx = shown(px, 2, kx);
  vec2 pwy = shown(py, 2, ky);
  float wx = clamp(pwx.y * (1.0 + uMorph * 0.6 * sin(t * TAU * 0.15 + mod(cell.x, 12.0) * STEP)), 0.02, 1.0);
  float wy = clamp(pwy.y * (1.0 + uMorph * 0.6 * sin(t * TAU * 0.15 + mod(cell.y, 12.0) * STEP + 1.3)), 0.02, 1.0);
  vec2 aa = fwidth(q);
  float cWarp = (1.0 - smoothstep(wx * 0.5 - aa.x, wx * 0.5 + aa.x, abs(f.x))) * pwx.x;
  float cWeft = (1.0 - smoothstep(wy * 0.5 - aa.y, wy * 0.5 + aa.y, abs(f.y))) * pwy.x;
  float n = float(uCross);
  bool warpOver = mod(cell.x + cell.y, 2.0 * n) < n;
  // Rounded across its width, as a ribbon is.
  float sWarp = 0.72 + 0.28 * cos(PI * clamp(f.x / wx, -0.5, 0.5));
  float sWeft = 0.72 + 0.28 * cos(PI * clamp(f.y / wy, -0.5, 0.5));
  vec3 warpInk = ink(base + px) * sWarp;
  vec3 weftInk = ink(base + 2 + py) * sWeft;
  vec3 top = warpOver ? warpInk : weftInk;
  vec3 bottom = warpOver ? weftInk : warpInk;
  float cTop = warpOver ? cWarp : cWeft;
  float cBottom = warpOver ? cWeft : cWarp;
  // The ribbon underneath darkens where it passes under the one on top.
  float gap = warpOver ? abs(f.x) - wx * 0.5 : abs(f.y) - wy * 0.5;
  bottom *= 0.55 + 0.45 * smoothstep(0.0, 0.12, gap);
  vec4 o = vec4(bottom * cBottom, cBottom);
  return o * (1.0 - cTop) + vec4(top * cTop, cTop);
}

// Thread \`t\` of a sett of \`n\` threads a half, mirrored unless the sett is even,
// dyed as threadsOf dyed it.
vec3 thread(float t, int n, int base, int layer) {
  float fn = float(n);
  float period = uMirror == 1 ? 2.0 * fn : fn;
  int j = int(mod(t, period));
  if (j >= n) j = 2 * n - 1 - j;
  vec4 d = texelFetch(uThreadTex, ivec2(j % ${THREAD_COLS}, layer * ${THREAD_ROWS} + j / ${THREAD_COLS}), 0);
  return mix(dye(int(d.r * 255.0 + 0.5), base), dye(int(d.g * 255.0 + 0.5), base), d.b);
}

vec4 tartan(vec2 q, float s, int base, int layer) {
  int n = uThreads[layer];
  vec2 tq = q * float(n);
  vec2 tc = floor(tq);
  vec2 tf = fract(tq) - 0.5;
  vec3 warp = thread(tc.x, n, base, layer);
  vec3 weft = thread(tc.y, n, base, layer);
  // 2/2 twill: a thread shows for two crossings and hides for two, one step on per row.
  bool warpShows = mod(tc.x + tc.y, 4.0) < 2.0;
  float shade = 0.88 + 0.12 * cos(PI * (warpShows ? tf.x : tf.y));
  vec3 woven = (warpShows ? warp : weft) * shade;
  // Below a couple of device pixels a thread cannot be drawn; the eye mixes warp and weft.
  vec3 mixed = (warp + weft) * 0.5 * 0.94;
  return vec4(mix(mixed, woven, smoothstep(1.0, 2.5, s / float(n) * uDpr)), 1.0);
}

// The amorphous outline at this moment arrives from shapeAt: an amplitude and a phase per harmonic.
float outline(float th) {
  float r = 0.0;
  for (int k = 0; k < ${HARMONICS}; k++) r += uShape[k].x * sin(float(k + 1) * th + uShape[k].y);
  return clamp(r, -0.8, 1.0);
}

// The same seeded harmonics, folded \`n\` times round the centre: a rosette.
float motif(float th, float n) {
  float r = 0.0;
  float total = 0.0;
  for (int k = 0; k < 3; k++) {
    r += uShape[k].x * sin(float(k + 1) * n * th + uShape[k].y);
    total += abs(uShape[k].x);
  }
  return clamp(r / max(total, 1e-3), -0.8, 1.0);
}

// A shape's radius at angle th, as a share of its cell's half-width at weight 1.
// Every geometric form has its points at 1 and goes from a circle at wobble 0
// to its sharpest at 1.
float form(float th) {
  float n = uSides;
  if (uForm == 0) return 1.0 + uWobble * 0.9 * outline(th);
  if (uForm == 1) return 1.0;
  if (uForm == 5) return 1.0 + uWobble * 0.9 * motif(th, n);
  // One point straight up.
  float a = mod(th - PI * 0.5 + PI / n, TAU / n) - PI / n;
  if (uForm == 2) return mix(1.0, cos(PI / n) / cos(a), uWobble);
  if (uForm == 3) {
    // Straight edges from a point at radius 1 to a valley; at wobble 0 the
    // valley sits on the polygon's edge, so the star is the polygon.
    float inner = mix(cos(PI / n), 0.3, uWobble);
    vec2 p1 = vec2(1.0, 0.0);
    vec2 p2 = inner * vec2(cos(PI / n), sin(PI / n));
    vec2 u = vec2(cos(abs(a)), sin(abs(a)));
    vec2 dd = p2 - p1;
    return (p1.x * p2.y - p1.y * p2.x) / (u.x * dd.y - u.y * dd.x);
  }
  // Flower: rounded petals, pinched between.
  float depth = 0.7 * uWobble;
  return 1.0 - depth + depth * abs(cos(n * a * 0.5));
}

// Which ink a cell's shape takes. Square: a two-ink checker. Brick and hex:
// three inks, no two neighbours alike.
int inkOf(float cx, float cy) {
  return uLattice == 0 ? int(mod(cx + cy, 2.0)) : int(mod(cx - floor(cy / 2.0) - cy, 3.0));
}

// Coverage of the link from shape a to shape b, each given as its centre and
// (presence, half-width, ink class): a tapered bar whose nearer end owns the
// pixel, so each half of it fades and takes the ink of its own shape.
vec2 link(vec2 q, vec2 a, vec2 b, vec3 ia, vec3 ib, float aa) {
  vec2 ba = b - a;
  float h = clamp(dot(q - a, ba) / dot(ba, ba), 0.0, 1.0);
  float r = mix(ia.y, ib.y, h);
  float d = length(q - a - ba * h) - r;
  vec3 own = h < 0.5 ? ia : ib;
  return vec2((1.0 - smoothstep(-aa, aa, d)) * own.x * clamp(r / aa, 0.0, 1.0), own.z);
}

vec4 blobs(vec2 q, int base) {
  // Brick and hex offset every other row by half a cell; hex also closes the rows up.
  float rh = uLattice == 2 ? 0.8660254 : 1.0;
  float offset = uLattice == 0 ? 0.0 : 0.5;
  int classes = uLattice == 0 ? 2 : 3;
  float aa = length(fwidth(q));
  float cy0 = floor(q.y / rh);
  // Unless an element runs its own copy, what shows depends on its ink alone:
  // work it out once per ink rather than once per shape.
  bool perInk = uVoice[0] != 2 && uVoice[1] != 2;
  vec2 byInk[3];
  for (int k = 0; k < 3; k++) byInk[k] = perInk && k < classes ? shown(k, classes, vec2(0.0)) : vec2(0.0);
  float cov = 0.0;
  float best = -1e9;
  vec3 col = vec3(0.0);
  // Each shape's centre, (presence, link half-width, ink) and row start, kept for the links.
  vec2 at[9];
  vec3 info[9];
  float x0[3];
  // The furthest any outline reaches, as a share of its radius: the blot and
  // the motif bulge out to 1 + 0.9 wobble, and every geometric form has its
  // points at 1. A shape whose reach stops short of this pixel cannot cover
  // it, so its outline is not worked out.
  float reach = (uForm == 0 || uForm == 5 ? 1.0 + 0.9 * uWobble : 1.0) * 1.001;
  // A large shape reaches into its neighbours' cells and joins them.
  for (int j = -1; j <= 1; j++) {
    float cy = cy0 + float(j);
    float ox = offset * mod(cy, 2.0);
    float cx0 = floor(q.x - ox);
    x0[j + 1] = cx0;
    for (int i = -1; i <= 1; i++) {
      float cx = cx0 + float(i);
      vec2 centre = vec2(cx + 0.5 + ox, (cy + 0.5) * rh);
      vec2 d = q - centre;
      float r = length(d);
      vec2 key = vec2(mod(cx, KEY), mod(cy, KEY));
      int which = inkOf(cx, cy);
      float size = 1.0 + uVary * 0.3 * (hash(key.yx + 7.0) - 0.5);
      vec2 pw = perInk ? byInk[which] : shown(which, classes, key);
      int n = (j + 1) * 3 + i + 1;
      at[n] = centre;
      info[n] = vec3(pw.x, uLinks * 0.25 * pw.y * size, float(which));
      // Out of reach: no coverage, and a score below any shape that has some.
      if (r > pw.y * 0.5 * size * reach + aa) continue;
      float spin = uVary * (hash(key) - 0.5) * TAU;
      float th = atan(d.y, d.x) + spin;
      // Geometric shapes turn as they evolve, neighbours turning opposite ways, as gears do.
      if (uForm >= 2 && uForm <= 4) th += (which == 1 ? -1.0 : 1.0) * uMorph * uTime * 0.6;
      float R = pw.y * 0.5 * size * form(th);
      // The last term lets a shape shrinking to nothing take its last pixel with it:
      // at R = 0 the edge's antialiasing alone would still half-cover the centre.
      float c = (1.0 - smoothstep(R - aa, R + aa, r)) * pw.x * clamp(R / aa, 0.0, 1.0);
      // The most present shape wins a pixel; where two are both whole, the one it is deeper inside.
      float score = c + 0.001 * (R - r);
      if (score > best) {
        best = score;
        col = ink(base + which);
      }
      cov = max(cov, c);
    }
  }
  vec4 shapes = vec4(col * cov, cov);
  if (uLinks <= 0.0) return shapes;
  // Links: from every shape to its neighbours on the same grid, right along the
  // row and up to the one (square) or two (brick, hex) above, among the nine
  // shapes already worked out, so a link costs no more than its distance.
  float lc = 0.0;
  int lcls = 0;
  for (int j = 0; j < 3; j++) {
    float cy = cy0 + float(j - 1);
    for (int i = 0; i < 3; i++) {
      int a = j * 3 + i;
      for (int e = 0; e < 3; e++) {
        int b;
        if (e == 0) {
          if (i == 2) continue;
          b = a + 1;
        } else {
          if (j == 2 || (uLattice == 0 && e == 2)) continue;
          // The column above: straight up on a square lattice, half a cell either side otherwise.
          float x = uLattice == 0 ? at[a].x : at[a].x + (e == 1 ? -0.5 : 0.5);
          int c = int(floor(x - 0.5 - offset * mod(cy + 1.0, 2.0) + 0.5) - x0[j + 1]) + 1;
          if (c < 0 || c > 2) continue;
          b = (j + 1) * 3 + c;
        }
        vec2 l = link(q, at[a], at[b], info[a], info[b], aa);
        if (l.x > lc) {
          lc = l.x;
          lcls = int(l.y);
        }
      }
    }
  }
  // The links lie behind the shapes they join.
  return vec4(ink(base + lcls) * lc, lc) * (1.0 - cov) + shapes;
}

void main() {
  vec2 p = gl_FragCoord.xy / uDpr - uRes * 0.5;
  vec3 colour = uGround;
  for (int i = 0; i < 3; i++) {
    if (i >= uLayers) break;
    float fi = float(i);
    float s = uScale * pow(uRatio, fi);
    vec2 q = rot(p, -radians(uAngle + uTurn * fi)) / s + uDrift[i] + vec2(uShift * fi);
    int base = 2 * i;
    int mode = i == 0 || uUpper < 0 ? uMode : uUpper;
    vec4 o;
    if (mode == 0) o = lines(q, base, uTime);
    else if (mode == 1) o = weave(q, base, uTime);
    else if (mode == 2) o = tartan(q, s, base, i);
    else o = blobs(q, base);
    float v = i == 0 ? 1.0 : uVeil;
    colour = colour * (1.0 - o.a * v) + o.rgb * v;
  }
  outColor = vec4(colour, 1.0);
}`

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`patterns: shader failed to compile\n${gl.getShaderInfoLog(shader)}`)
  }
  return shader
}

// ---------------------------------------------------------------- oscillators

/** A route's value for the whole scene at oscillator time `t`: its slider, or its oscillator between the slider and `to`. */
function sceneValue(settings: Settings, by: Source, from: number, to: number, t: number): number {
  const osc = bankOsc(settings, by, "scene")
  return osc ? between(from, to, oscValue(osc, 0, t)) : from
}

/** The values the scene's routes take at oscillator time `t`. */
export function liveAt(settings: Settings, t: number) {
  const { angle, shift, hue, weight, presence } = settings
  return {
    angle: sceneValue(settings, settings.angleBy, angle, settings.angleTo, t),
    shift: sceneValue(settings, settings.shiftBy, shift, settings.shiftTo, t),
    hue: wrapHue(sceneValue(settings, settings.hueBy, hue, settings.hueTo, t)),
    weight: sceneValue(settings, settings.weightBy, weight, settings.weightTo, t),
    presence: sceneValue(settings, settings.presenceBy, presence, settings.presenceTo, t),
  }
}

/** Each layer's pattern. */
function modeOf(settings: Settings, layer: number): Mode {
  return layer === 0 || settings.upper === "same" ? settings.mode : settings.upper
}

/** Threads in half a sett at layer `layer`: whole threads, as near the thread width asked as the repeat allows. */
export function threadCount(settings: Settings, layer: number): number {
  const repeat = settings.scale * settings.ratio ** layer
  return Math.min(MAX_THREADS, Math.max(1, Math.round(repeat / settings.thread)))
}

// ---------------------------------------------------------------- scene

/** Which way each layer drifts, in its own frame: far enough apart that no two slide together. */
const HEADINGS = [0.35, 2.45, 4.4]

export function createPatterns(canvas: HTMLCanvasElement, initial: Settings) {
  const ctx = context2d(canvas, "patterns")
  const offscreen = document.createElement("canvas")
  const maybeGl = offscreen.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: false })
  if (!maybeGl) throw new Error("patterns: no webgl2 context")
  const gl: WebGL2RenderingContext = maybeGl

  const program = gl.createProgram()!
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`patterns: program failed to link\n${gl.getProgramInfoLog(program)}`)
  }
  const vao = gl.createVertexArray()
  const names = [
    "uRes",
    "uDpr",
    "uMode",
    "uScale",
    "uAngle",
    "uCross",
    "uWobble",
    "uLayers",
    "uRatio",
    "uShift",
    "uTurn",
    "uVeil",
    "uMorph",
    "uTime",
    "uDrift",
    "uInks",
    "uGround",
    "uShape",
    "uLattice",
    "uVary",
    "uUpper",
    "uWave",
    "uLinks",
    "uMirror",
    "uForm",
    "uSides",
    "uThreads",
    "uThreadTex",
    "uOscTime",
    "uVoice",
    "uScene",
    "uOsc",
    "uEnds",
    "uWeightFull",
    "uHold",
  ] as const
  const at = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<
    (typeof names)[number],
    WebGLUniformLocation | null
  >

  // Each layer's half sett, one byte each of main ink, second ink and its share, on rows of its own.
  const threadTex = gl.createTexture()
  const threadData = new Uint8Array(THREAD_COLS * THREAD_ROWS * 3 * 4)
  gl.bindTexture(gl.TEXTURE_2D, threadTex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, THREAD_COLS, THREAD_ROWS * 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, threadData)

  let settings = initial
  let width = 0
  let height = 0
  let dpr = 1
  /** The evolve clock: seconds of shape-change, at `evolve`'s rate. */
  let time = 0
  /** The oscillators' clock, in seconds at the speed control's rate. */
  let oscTime = 0
  /** Degrees the harmony has turned. */
  let turn = 0
  /**
   * Each layer's drift, in its own repeats. Not wrapped: no one wrap suits
   * every pattern — a hex lattice repeats every √3 rows, a triangular mesh's
   * lines every √3/2 — and the shader keys and phases everything it hashes or
   * takes the sine of mod a small count, so only the position itself grows.
   * Float32 holds it to a hundredth of a repeat past an hour at full drift.
   */
  const drift: [number, number][] = [
    [0, 0],
    [0, 0],
    [0, 0],
  ]
  const settOf = (s: Settings) => sett(s.seed, s.stripes, s.sett, s.harmony === "accent")
  let stripes = settOf(settings)
  let harmonics = shape(settings.seed)
  let live = liveAt(settings, oscTime)
  let current = palette({ ...settings, hue: live.hue }, turn)
  let threads = [0, 0, 0]

  const loop = steadyLoop({ clamp: 0.1, step: (dt) => advance(dt * settings.timescale * CLOCK_RATE), draw })

  function advance(seconds: number) {
    time += seconds * settings.evolve
    oscTime += seconds
    turn = (turn + seconds * settings.spin) % 360
    for (let i = 0; i < 3; i++) {
      const repeat = settings.scale * settings.ratio ** i
      const step = (settings.drift * seconds) / repeat
      const d = drift[i]!
      d[0] += Math.cos(HEADINGS[i]!) * step
      d[1] += Math.sin(HEADINGS[i]!) * step
    }
  }

  function size() {
    ;({ width, height, dpr } = fitCanvas(canvas))
    offscreen.width = canvas.width
    offscreen.height = canvas.height
  }

  /** Dyes each tartan layer's threads for this moment, and uploads them. */
  function dyeThreads() {
    const breathing = settAt(stripes, settings.morph, time)
    threads = [0, 1, 2].map((layer) =>
      layer < settings.layers && modeOf(settings, layer) === "tartan" ? threadCount(settings, layer) : 0,
    )
    if (threads.every((n) => n === 0)) return
    threads.forEach((n, layer) => {
      if (n === 0) return
      const row = layer * THREAD_ROWS * THREAD_COLS * 4
      threadsOf(breathing, n).forEach((t, j) => {
        const o = row + j * 4
        threadData[o] = t.a
        threadData[o + 1] = t.b
        threadData[o + 2] = Math.round(t.f * 255)
      })
    })
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, threadTex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, THREAD_COLS, THREAD_ROWS * 3, gl.RGBA, gl.UNSIGNED_BYTE, threadData)
  }

  /** The two per-element routes' uniforms: presence, then weight. */
  function elementRoutes() {
    const of = (by: Source, per: Voice, from: number, to: number, value: number) => {
      const osc = bankOsc(settings, by, per)
      return {
        // One value for the scene when it follows its slider or one copy of its oscillator.
        voice: !osc || per === "scene" ? 0 : per === "ink" ? 1 : 2,
        value,
        osc: osc ? [OSC_SHAPES.indexOf(osc.shape), osc.period, osc.spread] : [0, 1, 0],
        ends: [from, to],
      }
    }
    return [
      of(settings.presenceBy, settings.presencePer, settings.presence, settings.presenceTo, live.presence),
      of(settings.weightBy, settings.weightPer, settings.weight, settings.weightTo, live.weight),
    ]
  }

  function draw() {
    live = liveAt(settings, oscTime)
    current = palette({ ...settings, hue: live.hue }, turn)
    gl.viewport(0, 0, offscreen.width, offscreen.height)
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    dyeThreads()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, threadTex)
    gl.uniform1i(at.uThreadTex, 0)
    gl.uniform1iv(at.uThreads, threads)
    gl.uniform2f(at.uRes, width, height)
    gl.uniform1f(at.uDpr, dpr)
    gl.uniform1i(at.uMode, MODES.indexOf(settings.mode))
    gl.uniform1f(at.uScale, settings.scale)
    gl.uniform1f(at.uAngle, live.angle)
    gl.uniform1i(at.uCross, settings.cross)
    gl.uniform1f(at.uWobble, settings.wobble)
    gl.uniform1i(at.uLayers, settings.layers)
    gl.uniform1f(at.uRatio, settings.ratio)
    gl.uniform1f(at.uShift, live.shift)
    gl.uniform1f(at.uTurn, settings.turn)
    gl.uniform1f(at.uVeil, settings.veil)
    gl.uniform1f(at.uMorph, settings.morph)
    gl.uniform1f(at.uTime, time)
    gl.uniform2fv(at.uDrift, drift.flat())
    gl.uniform3fv(at.uInks, current.inks.flat())
    gl.uniform3fv(at.uGround, current.ground)
    gl.uniform2fv(
      at.uShape,
      shapeAt(harmonics, settings.morph, time).flatMap((h) => [h.amp, h.phase]),
    )
    gl.uniform1i(at.uLattice, LATTICES.indexOf(settings.lattice))
    gl.uniform1f(at.uVary, settings.vary)
    gl.uniform1i(at.uUpper, settings.upper === "same" ? -1 : MODES.indexOf(settings.upper))
    gl.uniform1i(at.uWave, WAVES.indexOf(settings.wave))
    gl.uniform1f(at.uLinks, settings.links)
    gl.uniform1i(at.uMirror, settings.sett === "even" ? 0 : 1)
    gl.uniform1i(at.uForm, FORMS.indexOf(settings.form))
    gl.uniform1f(at.uSides, settings.sides)
    gl.uniform1f(at.uOscTime, oscTime)
    const routes = elementRoutes()
    gl.uniform1iv(
      at.uVoice,
      routes.map((r) => r.voice),
    )
    gl.uniform1fv(
      at.uScene,
      routes.map((r) => r.value),
    )
    gl.uniform3fv(
      at.uOsc,
      routes.flatMap((r) => r.osc),
    )
    gl.uniform2fv(
      at.uEnds,
      routes.flatMap((r) => r.ends),
    )
    gl.uniform1f(
      at.uWeightFull,
      settings.weightBy === "slider" ? settings.weight : Math.max(settings.weight, settings.weightTo),
    )
    gl.uniform1f(at.uHold, settings.hold)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(offscreen, 0, 0)
    if (settings.swatches) drawSwatches()
  }

  /** The ground and the inks as a row of squares at the foot of the frame, centred, clear of the chrome's corners. */
  function drawSwatches() {
    const side = 26
    const gap = 6
    const all = [current.ground, ...current.inks]
    const span = all.length * side + (all.length - 1) * gap
    const x0 = (width - span) / 2
    const y0 = height - side - 22
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineWidth = 1
    ctx.strokeStyle = "rgb(128 128 128 / 60%)"
    all.forEach((c, k) => {
      // The ground's swatch stands a little apart: it lies under the inks and is not one of them.
      const x = x0 + k * (side + gap) + (k > 0 ? gap : 0)
      ctx.fillStyle = hex(c)
      ctx.fillRect(x, y0, side, side)
      ctx.strokeRect(x + 0.5, y0 + 0.5, side - 1, side - 1)
    })
  }

  function onResize() {
    size()
    loop.repaint()
  }

  /**
   * What share of the frame each ink covers, read back off the canvas at a
   * coarse grid and matched to the nearest of the ground and the inks. Shading
   * and antialiasing move a pixel off its ink, so this is nearest, not exact.
   */
  function measure() {
    // Fine enough to catch a 4 css px stripe on a 1280 px frame: at 96 an accent
    // stripe that was plainly there measured as absent.
    const W = 320
    const H = Math.max(1, Math.round((W * canvas.height) / Math.max(1, canvas.width)))
    const probe = document.createElement("canvas")
    probe.width = W
    probe.height = H
    const p = probe.getContext("2d")!
    p.imageSmoothingEnabled = false
    p.drawImage(canvas, 0, 0, W, H)
    const { data } = p.getImageData(0, 0, W, H)
    const swatches = [current.ground, ...current.inks].map((c) => c.map((v) => v * 255))
    const counts = new Array<number>(swatches.length).fill(0)
    for (let i = 0; i < data.length; i += 4) {
      let best = 0
      let bestD = Infinity
      swatches.forEach((s, k) => {
        const d = (data[i]! - s[0]!) ** 2 + (data[i + 1]! - s[1]!) ** 2 + (data[i + 2]! - s[2]!) ** 2
        if (d < bestD) {
          bestD = d
          best = k
        }
      })
      counts[best]!++
    }
    const total = W * H
    const share = counts.map((n) => Math.round((n / total) * 1000) / 1000)
    return { ground: share[0]!, inks: share.slice(1), seen: share.slice(1).filter((s) => s > 0.01).length }
  }

  size()
  window.addEventListener("resize", onResize)

  return {
    start: () => loop.start(),
    stop() {
      loop.stop()
      window.removeEventListener("resize", onResize)
      gl.getExtension("WEBGL_lose_context")?.loseContext()
    },
    setPaused: (held: boolean) => loop.setHeld(held),
    setSettings(next: Settings) {
      // Both are cheap and pure in their settings; rebuilt every time rather
      // than guarded by a list of keys that would go stale.
      stripes = settOf(next)
      harmonics = shape(next.seed)
      settings = next
      loop.repaint()
    },
    settle(seconds: number) {
      advance(seconds)
      loop.repaint()
    },
    clear() {
      time = 0
      oscTime = 0
      turn = 0
      for (const d of drift) d.fill(0)
      loop.repaint()
    },
    stats() {
      return {
        mode: settings.mode,
        layers: settings.layers,
        size: { width, height, dpr },
        fps: Math.round(loop.fps()),
        clock: { evolve: time, osc: oscTime, turn, drift: drift.map((d) => d.map((v) => Math.round(v * 1000) / 1000)) },
        live,
        palette: { ground: hex(current.ground), inks: current.inks.map(hex) },
        sett: stripes,
        threads,
        measured: measure(),
      }
    },
  }
}
