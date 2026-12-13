---
type: ADR
status: accepted
date: 2026-12-13
summary: A preset names at most one group, written as a field, and the box draws each group as a folder over a run the list already holds; tags or several groups each would need a different box.
---

# A preset has one group

## Context

Patterns' five fabrics were kept together only by their place in the list.
Andrei, in #375: "maybe we could give presets tags and allow preset
organisation by that. or a naming structure that display automatically grouped
together. say burba.fabric and plaid.fabric would both be grouped as fabrics."

The kit steps through presets in one order: the box draws them in the order
`presets.ts` lists them, and the arrow keys, a swipe in the reel, `preset(n)`
and `[data-preset]` all count in it (`presetGroupFault`, in `kit/preset.ts`).

## Decision

**`Preset` has an optional `group`, one name** (`kit/controls.ts`). The box
draws a run of presets with the same group as one folder: the name as a heading
in capitals, the presets indented under it (the `presetColumnItems` loop in
`kit/controls.ts`). The kit sorts nothing. A group's presets are written
together in the list, so the folder sits where its run is and the arrows go
down the box in the order it is drawn. `presetGroupFault` refuses a group split
in two and an empty name, and capitals and spaces at either end do not make a
name a different group (`presetGroupKey`); the unit test runs it on every
piece. Andrei: "group names would have to be case-insensitive and cannot be
empty."

**More than one group per preset is ruled out by the box, not by the type.**
A preset in two groups would need to be drawn in two folders, or the list
filtered by a group chosen first, and either way the one order the arrows step
through stops being the order on screen. Andrei, when this record was asked
for: "yes to decision record of one group per preset - anything else requires
a different ui".

## Considered Options

- **Tags, several per preset, and a filter.** What #375 first asked for.
  Andrei, on seeing the folders proposed: "we could show them as a list and
  allow filtering by tag or group, but that's not something i want to start
  with yet. we need to see a few other groups to understand how to do it."
  That box is the different UI the decision names; adding tags means building
  it, not widening `group`.
- **A group in the label, `burba.fabric`.** The label is the name shown and the
  name `experiment.preset()` takes, so a group written into it would show in
  the box and change the name a call uses. A field keeps both as they were.
- **A group read off a control's value**, Andrei's "maybe we don't even need
  to specify the grouping and it can be worked out by a value on a control.
  i.e. all tartans together." It would draw both groups there are:
  `mode: "tartan"` marks exactly patterns' six fabrics, and `atFrame: "both"`
  exactly artdeco's five frames (checked on 87a6e3e). Not taken because a name per
  preset needs nothing new in the kit beyond the field, and he did not want to
  "overcomplicate things too much" before more groups exist. One group per
  preset holds either way, since a control has one value at a time.
