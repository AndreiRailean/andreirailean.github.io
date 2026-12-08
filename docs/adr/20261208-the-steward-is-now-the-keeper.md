---
type: ADR
status: accepted
date: 2026-12-08
summary: The role that tends the shared surface is renamed from steward to keeper, because Claude Code's own bundled /steward command (a pull-request watcher) shadows the repo's skill of that name; older records keep the old word.
---

# The steward is now the keeper

## Context

The role defined in `docs/agents/keeper.md` was invoked as `/steward`, from
`.claude/skills/steward/`. Claude Code later shipped a bundled command of the
same name that watches the current branch's pull request, and a bundled command
wins over a project skill: typing `/steward` printed the bundled command's usage
and never loaded this repo's skill. The role had no way in.

## Decision

The role, its skill, its doc and its triage label are renamed to **keeper**:
`/keeper`, `.claude/skills/keeper/`, `docs/agents/keeper.md`, and the GitHub
label `keeper`, which the monthly `outdated.yml` files its issue under. Andrei
chose the name; nothing in Claude Code, its plugins or the user's skills used
it.

Records are append-only, so ADRs written before today keep "steward", file
names included (`20260901-prompting-is-the-stewards-trigger.md`,
`20260912-the-stewards-scope-is-a-property.md`). They describe this role. So do
`seed.md` files, which quote Andrei verbatim, and old issues and comments.

## Consequences

`melting` has a setting called `keeper`, the chance its timekeeper is there in
any one cycle, and `git grep keeper` finds it beside the role. The two are in
different contexts and the setting is part of published scene URLs, so it keeps
its name.

The skill's description still answers to "steward", so a session asked to
steward the repo finds `/keeper`. Typing `/steward` reaches the bundled command,
not this role.
