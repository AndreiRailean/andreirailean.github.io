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
import {
  CLOCK_RATE,
  LATTICES,
  MODES,
  type Harmony,
  type Settings,
  type SettKind,
} from "@/experiments/patterns/settings"

export type Rgb = [number, number, number]

/** Inks in a palette. Layer `i` starts at ink `2i`, so three layers reach all five. */
export const INKS = 5
/** Where "one hue and an accent" puts its accent among the inks. */
const ACCENT = 3
/** The tartan sett's stripe count the shader can hold. */
const MAX_STRIPES = 12
/** Harmonics in a shape's outline. */
const HARMONICS = 5
/**
 * The drift offsets are wrapped at this many repeats, which every mode's
 * pattern repeats within — two-ink alternation (2), twill up to 3 over (6), the
 * sett's mirror (2), and the per-line phase, written as a twelfth of a turn.
 * Wrapping keeps float precision; wrapping at a multiple keeps it seamless.
 */
const WRAP = 12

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

// ---------------------------------------------------------------- shaders

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uRes;
uniform float uDpr;
uniform int uMode;
uniform float uScale;
uniform float uAngle;
uniform float uWeight;
uniform int uCross;
uniform int uStripes;
uniform float uThread;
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
uniform vec2 uSett[${MAX_STRIPES}];
uniform vec2 uShape[${HARMONICS}];
uniform int uLattice;
uniform float uVary;
uniform int uUpper;
uniform int uZigzag;
uniform int uMirror;

out vec4 outColor;

const float TAU = 6.28318530718;
const float PI = 3.14159265359;
// A per-repeat phase that comes round every ${WRAP} repeats, so wrapping the drift is seamless.
const float STEP = TAU * 5.0 / ${WRAP}.0;

vec3 ink(int i) { return uInks[i % ${INKS}]; }

vec2 rot(vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

// Each mode returns premultiplied colour and coverage.

// A sine, or a triangle wave through the same peaks.
float wave(float phase) {
  return uZigzag == 1 ? asin(sin(phase)) * 2.0 / PI : sin(phase);
}

vec4 lines(vec2 q, int base, float t) {
  vec4 o = vec4(0.0);
  for (int k = 0; k < 3; k++) {
    if (k >= uCross) break;
    float a = float(k) * PI / float(uCross);
    vec2 n = vec2(cos(a), sin(a));
    vec2 tg = vec2(-n.y, n.x);
    float along = dot(q, tg);
    float s = dot(q, n) + uWobble * 0.35 * wave(along * PI + float(k) * 1.7 + uMorph * t * TAU * 0.25);
    float idx = floor(s);
    float w = clamp(uWeight * (1.0 + uMorph * 0.9 * sin(t * TAU * 0.2 + idx * STEP + float(k) * 2.1)), 0.0, 0.98);
    float d = abs(fract(s) - 0.5);
    float aa = fwidth(s);
    float c = 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, d);
    vec3 col = ink(base + 2 * k + int(mod(idx, 2.0)));
    o = o * (1.0 - c) + vec4(col * c, c);
  }
  return o;
}

vec4 weave(vec2 q, int base, float t) {
  vec2 cell = floor(q);
  vec2 f = fract(q) - 0.5;
  float wx = clamp(uWeight * (1.0 + uMorph * 0.6 * sin(t * TAU * 0.15 + cell.x * STEP)), 0.02, 1.0);
  float wy = clamp(uWeight * (1.0 + uMorph * 0.6 * sin(t * TAU * 0.15 + cell.y * STEP + 1.3)), 0.02, 1.0);
  vec2 aa = fwidth(q);
  float cWarp = 1.0 - smoothstep(wx * 0.5 - aa.x, wx * 0.5 + aa.x, abs(f.x));
  float cWeft = 1.0 - smoothstep(wy * 0.5 - aa.y, wy * 0.5 + aa.y, abs(f.y));
  float n = float(uCross);
  bool warpOver = mod(cell.x + cell.y, 2.0 * n) < n;
  // Rounded across its width, as a ribbon is.
  float sWarp = 0.72 + 0.28 * cos(PI * clamp(f.x / wx, -0.5, 0.5));
  float sWeft = 0.72 + 0.28 * cos(PI * clamp(f.y / wy, -0.5, 0.5));
  vec3 warpInk = ink(base + int(mod(cell.x, 2.0))) * sWarp;
  vec3 weftInk = ink(base + 2 + int(mod(cell.y, 2.0))) * sWeft;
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

// The widths arrive already breathing and summing to 1, from settAt.
vec3 stripe(float x, int base) {
  // Half a sett is one repeat; the other half is its mirror. Even stripes do not mirror.
  float pos = mod(x, 2.0);
  if (uMirror == 0) pos = fract(x);
  else if (pos > 1.0) pos = 2.0 - pos;
  float acc = 0.0;
  int c = 0;
  for (int k = 0; k < ${MAX_STRIPES}; k++) {
    if (k >= uStripes) break;
    acc += uSett[k].x;
    c = int(uSett[k].y);
    if (pos <= acc) break;
  }
  return c >= ${INKS} ? uGround : ink(base + c);
}

vec4 tartan(vec2 q, float s, int base) {
  vec3 warp = stripe(q.x, base);
  vec3 weft = stripe(q.y, base);
  float th = uThread / s;
  vec2 tc = floor(q / th);
  vec2 tf = fract(q / th) - 0.5;
  // 2/2 twill: a thread shows for two crossings and hides for two, one step on per row.
  bool warpShows = mod(tc.x + tc.y, 4.0) < 2.0;
  float shade = 0.88 + 0.12 * cos(PI * (warpShows ? tf.x : tf.y));
  vec3 woven = (warpShows ? warp : weft) * shade;
  // Below a couple of device pixels a thread cannot be drawn; the eye mixes warp and weft.
  vec3 mixed = (warp + weft) * 0.5 * 0.94;
  return vec4(mix(mixed, woven, smoothstep(1.0, 2.5, uThread * uDpr)), 1.0);
}

// The outline at this moment arrives from shapeAt: an amplitude and a phase per harmonic.
float outline(float th) {
  float r = 0.0;
  for (int k = 0; k < ${HARMONICS}; k++) r += uShape[k].x * sin(float(k + 1) * th + uShape[k].y);
  return clamp(r, -0.8, 1.0);
}

float hash(vec2 c) {
  return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
}

vec4 blobs(vec2 q, int base) {
  // Brick and hex offset every other row by half a cell; hex also closes the rows up.
  float rh = uLattice == 2 ? 0.8660254 : 1.0;
  float offset = uLattice == 0 ? 0.0 : 0.5;
  float aa = length(fwidth(q));
  float cy0 = floor(q.y / rh);
  float cov = 0.0;
  float best = -1e9;
  vec3 col = vec3(0.0);
  // The same shape in every cell; a large one reaches into its neighbours and joins them.
  for (int j = -1; j <= 1; j++) {
    float cy = cy0 + float(j);
    float ox = offset * mod(cy, 2.0);
    float cx0 = floor(q.x - ox);
    for (int i = -1; i <= 1; i++) {
      float cx = cx0 + float(i);
      vec2 d = q - vec2(cx + 0.5 + ox, (cy + 0.5) * rh);
      float r = length(d);
      float spin = uVary * (hash(vec2(cx, cy)) - 0.5) * TAU;
      float size = 1.0 + uVary * 0.3 * (hash(vec2(cy, cx) + 7.0) - 0.5);
      float R = uWeight * 0.5 * size * (1.0 + uWobble * 0.9 * outline(atan(d.y, d.x) + spin));
      float c = 1.0 - smoothstep(R - aa, R + aa, r);
      cov = max(cov, c);
      if (R - r > best) {
        best = R - r;
        // Square: a two-ink checker. Brick and hex: three inks, no two neighbours alike.
        int which = uLattice == 0 ? int(mod(cx + cy, 2.0)) : int(mod(cx - floor(cy / 2.0) - cy, 3.0));
        col = ink(base + which);
      }
    }
  }
  return vec4(col * cov, cov);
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
    else if (mode == 2) o = tartan(q, s, base);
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
    "uWeight",
    "uCross",
    "uStripes",
    "uThread",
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
    "uSett",
    "uShape",
    "uLattice",
    "uVary",
    "uUpper",
    "uZigzag",
    "uMirror",
  ] as const
  const at = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<
    (typeof names)[number],
    WebGLUniformLocation | null
  >

  let settings = initial
  let width = 0
  let height = 0
  let dpr = 1
  /** The evolve clock: seconds of shape-change, at `evolve`'s rate. */
  let time = 0
  /** Degrees the harmony has turned. */
  let turn = 0
  /** Each layer's drift, in its own repeats, wrapped at `WRAP`. */
  const drift: [number, number][] = [
    [0, 0],
    [0, 0],
    [0, 0],
  ]
  const settOf = (s: Settings) => sett(s.seed, s.stripes, s.sett, s.harmony === "accent")
  let stripes = settOf(settings)
  let harmonics = shape(settings.seed)
  let current = palette(settings, turn)

  const loop = steadyLoop({ clamp: 0.1, step: (dt) => advance(dt * settings.timescale * CLOCK_RATE), draw })

  function advance(seconds: number) {
    time += seconds * settings.evolve
    turn = (turn + seconds * settings.spin) % 360
    for (let i = 0; i < 3; i++) {
      const repeat = settings.scale * settings.ratio ** i
      const step = (settings.drift * seconds) / repeat
      const d = drift[i]!
      d[0] = (((d[0] + Math.cos(HEADINGS[i]!) * step) % WRAP) + WRAP) % WRAP
      d[1] = (((d[1] + Math.sin(HEADINGS[i]!) * step) % WRAP) + WRAP) % WRAP
    }
  }

  function size() {
    ;({ width, height, dpr } = fitCanvas(canvas))
    offscreen.width = canvas.width
    offscreen.height = canvas.height
  }

  function draw() {
    current = palette(settings, turn)
    gl.viewport(0, 0, offscreen.width, offscreen.height)
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.uniform2f(at.uRes, width, height)
    gl.uniform1f(at.uDpr, dpr)
    gl.uniform1i(at.uMode, MODES.indexOf(settings.mode))
    gl.uniform1f(at.uScale, settings.scale)
    gl.uniform1f(at.uAngle, settings.angle)
    gl.uniform1f(at.uWeight, settings.weight)
    gl.uniform1i(at.uCross, settings.cross)
    gl.uniform1i(at.uStripes, Math.min(MAX_STRIPES, stripes.length))
    gl.uniform1f(at.uThread, settings.thread)
    gl.uniform1f(at.uWobble, settings.wobble)
    gl.uniform1i(at.uLayers, settings.layers)
    gl.uniform1f(at.uRatio, settings.ratio)
    gl.uniform1f(at.uShift, settings.shift)
    gl.uniform1f(at.uTurn, settings.turn)
    gl.uniform1f(at.uVeil, settings.veil)
    gl.uniform1f(at.uMorph, settings.morph)
    gl.uniform1f(at.uTime, time)
    gl.uniform2fv(at.uDrift, drift.flat())
    gl.uniform3fv(at.uInks, current.inks.flat())
    gl.uniform3fv(at.uGround, current.ground)
    const settData = new Float32Array(MAX_STRIPES * 2)
    settAt(stripes, settings.morph, time).forEach((s, k) => {
      settData[2 * k] = s.width
      settData[2 * k + 1] = s.ink
    })
    gl.uniform2fv(at.uSett, settData)
    gl.uniform2fv(
      at.uShape,
      shapeAt(harmonics, settings.morph, time).flatMap((h) => [h.amp, h.phase]),
    )
    gl.uniform1i(at.uLattice, LATTICES.indexOf(settings.lattice))
    gl.uniform1f(at.uVary, settings.vary)
    gl.uniform1i(at.uUpper, settings.upper === "same" ? -1 : MODES.indexOf(settings.upper))
    gl.uniform1i(at.uZigzag, settings.wave === "zigzag" ? 1 : 0)
    gl.uniform1i(at.uMirror, settings.sett === "even" ? 0 : 1)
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
        clock: { evolve: time, turn, drift: drift.map((d) => d.map((v) => Math.round(v * 1000) / 1000)) },
        palette: { ground: hex(current.ground), inks: current.inks.map(hex) },
        sett: stripes,
        measured: measure(),
      }
    },
  }
}
