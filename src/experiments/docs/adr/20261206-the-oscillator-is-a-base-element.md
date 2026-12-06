---
type: ADR
status: accepted
date: 2026-12-06
summary: Kaleidoscope's oscillators move out unchanged, the values to the section's `oscillator.ts` and the bank's and routes' controls to the kit's `kit/oscillators.ts`, hoisted at the first piece on Andrei's word rather than at the third copy; the piece keeps its voices, its keys and which of its layers turn a route off.
---

# The oscillator is a base element

## Context

Andrei, 2026-11-23 (#363): "synthesiser oscillators that can be used on
multiple controls … so we can build more advanced experiments with oscillator
as a base element that doesn't need rediscovery." The issue's survey found
something oscillator-shaped in every piece except Art Deco, with nothing
shared and nothing routable. Kaleidoscope built the first version as something
Andrei could drive. It has a bank of three oscillators, each a shape, period
and spread. It also has seven routes: controls that can follow an oscillator
in place of their slider, each saying how many copies run. #365 merged it, and
on 2026-12-06 he asked for it to be generalised for other pieces.

## Decision

**Hoisted at the first piece, on the owner's word.** The section's rule is to
hoist at the third copy (`20260829-the-third-copy-moves-to-the-kit.md`). That
rule guards against an abstraction guessed from one or two examples. Here the
abstraction was asked for, and its shape was driven before anything moved. The
issue held the move back until then.

**Split by the layer test, which needs no browser to apply.**

- `src/experiments/oscillator.ts`, section level: shapes, `oscValue`,
  `shortestPeriod`, `between`, the bank's settings as an `Osc` (`bankOsc`),
  the sources, the tracks and the address slots. The art reads it every frame,
  and a piece must not take the chrome to do that.
- `src/experiments/kit/oscillators.ts`, the control surface: the shape icon,
  the bank's three controls per oscillator under `osc <n>` (so each is a box),
  a route's source dropdown, and `oscRoutes`, which tells the panel which
  oscillators are live.

**A family of factories over the kit's existing kinds, not a new `kind`.** The
bank is a choice and two sliders, and a route's source is a `select` choice, so
`createControls` already renders all of them. A new kind would need its own
renderer and CSS, and would change the panel. The factories change nothing a
visitor sees. They follow `timescaleControl`'s contract: each is called as
`/* @__PURE__ */ f(...)`, one element at a time and never spread, so the
panel's hints stay out of runners.

**A naming convention carries the routing.** Oscillator `n` is
`osc<n>Shape`, `osc<n>Period` and `osc<n>Spread`. A route is `<name>By` (the
source), `<name>Per` (its copies, where `scene` is one) and, where it reads at
a moment, `<name>When` (`live` or `birth`). These are kaleidoscope's keys as it
shipped them, so no address moved.

**The piece keeps what only it knows**: its voices and their words, how it
keys an element's copy, which of its layers turn a route off, its hints, and
where each route sits among its controls.

Kaleidoscope adopted it with nothing moved. A dump of every control (each
hint, option, format and `inert` over 1836 scenes: every preset under 68 route variants), its
defaults, tracks, registry, every variant's address and round trip, every
route's `oscOf`, and 108 growths to 10 s came out byte for byte the same before
and after. Changing one word in a kit hint changed the dump.

## Considered Options

- **A new control kind in `controls.ts`**, one row per oscillator. It would be
  tidier to declare, but it changes the rendered panel and needs Andrei's eyes,
  and the existing kinds already render the bank as he approved it.
- **Everything in `kit/`.** The art would then import the chrome to read a
  value each frame, which is the inversion the layer test exists to prevent.

## Consequences

- **Still kaleidoscope's, and not yet the kit's**: the gate (a built-in square
  wave whose on-time is integrated), the per-route `When`/`Per` choice controls
  (their options and hints are in the piece's words), and events such as gusts
  and renewal timers, which #363 keeps out of the first version.
- **Adopting it in another piece is visible**, so each adoption waits for
  Andrei's preview. No piece is rewritten just to adopt it.
- **`oscSlots` is in every adopting piece's address.** Changing it moves those
  addresses, and `tests/unit/oscillator.test.ts` and the address snapshots fail
  when it does.
