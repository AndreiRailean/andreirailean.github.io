# The copy at home

A copy of the site stands at **https://andrei.bay.siter.au**, for Andrei to open
at home. It answers only on the home network. The public site is
https://www.andrei.md, which GitHub Pages deploys from `main`; the two share
nothing but the source.

**It does not follow `main`.** It shows what was last put there until somebody
runs the script again.

## Updating it

From a worktree on `origin/main`, or on the branch Andrei asked to see there with
`origin/main` merged in:

```bash
git fetch origin && git merge origin/main
pnpm install
pnpm run bay
```

It runs the full `pnpm run build`, swaps the files on the guest, and fails unless
this very deploy then comes back over HTTPS. The build rewrites `dist/`, so run
it in a worktree with no preview under review.

What is on it now, as a commit and the time it was put there:

```bash
curl https://andrei.bay.siter.au/REVISION
```

`-dirty` after the commit means the checkout had uncommitted or untracked files.

## What it is made of

- **A container, `andrei-md`**, on `bay01`, the Proxmox host at home. Caddy in it
  serves `/srv/site`. It holds nothing that is not built from this repo, so it
  has no backup. The `bay` skill has the commands and rules for the host.
- **A section on the bay's web proxy**, `scripts/bay/site.caddy`, which gives it
  the HTTPS address. The script puts it there.

It is meant to stay, and is protected in Proxmox against being destroyed.
Taking it down is Andrei's call.

Visits to it count in the live site's Google Analytics, as visits to a preview
do: both are production builds.

## Making it again

If `~/.claude/skills/bay/bin/bay list` shows no `andrei-md`:

```bash
bay=~/.claude/skills/bay/bin/bay
$bay create andrei-md --cores 1 --memory 512 --disk 4 \
  --for "andrei.md: the copy of the site at https://andrei.bay.siter.au, for Andrei to open at home. Update it with 'pnpm run bay' in that repo; docs/agents/bay.md there has the rest" \
  --until "Andrei no longer wants a copy at home. It is meant to stay, so ask him first"
$bay api PUT /nodes/bay01-os1/lxc/ID/config -d onboot=1 -d protection=1
ssh-keygen -R andrei-md.bay.os1.siter.au   # the old guest's host key
pnpm run bay
```

`create` prints the `ID`. The guest's name takes about a minute to reach DNS;
until then the script cannot reach it, and the page answers 502.
