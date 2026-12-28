# The copies at home

Copies of the site stand on the home network, for Andrei to open at home:

| Copy          | Address                            | Put up or updated by  |
| ------------- | ---------------------------------- | --------------------- |
| `main`        | https://andrei.bay.siter.au        | itself, after a merge |
| Each branch's | `https://andrei-NAME.bay.siter.au` | `pnpm run bay`        |

`NAME` is the branch in lower case with dashes for everything else:
`feat/new-piece` is at `andrei-feat-new-piece`. The command prints the address.

None of them is the public site, https://www.andrei.md, which GitHub Pages
deploys from `main`. **A branch's copy does not follow its branch**: it shows what
was last put there until somebody runs the command again.

**Working on something is what the preview is for** (`/preview`). It rebuilds
faster, and its pages post what is on screen to `pnpm run bridge`. A copy has no
bridge: it is a production build, served from another machine. Put one up when
Andrei asks for something to stay up.

## Putting one up

```bash
pnpm run bay        # this branch, uncommitted changes and all
pnpm run bay main   # main: from a clean worktree at origin/main
```

It runs the full `pnpm run build`, swaps the files in, and fails unless this very
deploy then comes back over HTTPS. The build rewrites `dist/`, so a preview under
review in the same worktree goes blank for a few seconds and loses its bridge.

**Sessions can do this at once.** A copy records its branch, and only that branch
can replace it. Two branches whose names come out the same (`a/b` and `a-b`) are
one address: the second is refused, so rename its branch and run it again. Once it
has a pull request, leave the name and use the preview: the clean-up finds a merge
by the branch's name. The main copy takes nothing but `origin/main`.

What a copy holds, as a commit and the time it was put there, is at `/REVISION`:

```bash
curl https://andrei.bay.siter.au/REVISION
```

`-dirty` after the commit means the checkout had uncommitted or untracked files.

## How the main copy follows `main`

`.githooks/post-merge` starts `scripts/bay/follow.sh` when a checkout here takes in
`main`, which `pr-land` does right after merging. It runs in the background, in a
checkout of its own that it removes, and the copy is up to date about half a
minute later. `pnpm run bay main` is for when that has failed.

- **A merge made on GitHub shows once a checkout here merges `main`.** A rebase does
  not start it, nor does a merge whose conflicts were settled with `git commit`: git
  runs this hook for neither.
- **A failed update leaves the old copy up, and the next merge here says so** and
  tries again. What the last run printed is in `bay-main.log` in the clone's `.git`
  folder, and the last failure in `bay-main.failed.log`. Read the end of them: a
  build prints megabytes.
- **An update counts once its deploy got to the end**, which `bay-main.deployed` in
  the same folder records. The commit at `/REVISION` changes earlier than that.
- **Taking the main copy down means taking that line out of the hook too**, or the
  next merge puts it back.

## When one goes

**A branch's copy goes once its pull request has merged.** `.githooks/post-merge`
runs `scripts/bay/sweep.sh` when a checkout here takes in `main`, which `pr-land`
does right after merging, and every deploy runs it too. A branch that was never
pushed, or whose pull request was closed unmerged, keeps its copy.

The main copy and the container are permanent. A clean-up or a wrap-up leaves them
alone and does not offer to remove them.

## What they are made of

- **One hosting container, `andrei-md`**, on `bay01`, the Proxmox host at home. Caddy in
  it serves the folder named for the address it is asked for, in
  `/var/lib/bay-copies`. It holds nothing that is not built from this repo, so it
  has no backup, and Proxmox protects it against being destroyed. The `bay` skill
  has the commands and rules for the host.
- **It hosts finished files and runs nothing of a copy's.** Each copy is built,
  with its branch's own dependencies, before it gets there, so copies share only
  Caddy and the disk and cannot clash over versions. Anything that needs a process
  of its own (a server, a database, a package installed) gets a container of its
  own, never a place in this one.
- **A section for each on the bay's web proxy**, which gives it the HTTPS
  address. The scripts put it there and take it away.
- **The addresses are made in `scripts/bay/lib.sh`** and nowhere else in the code.
  Its comment says what else a new domain needs.

Visits to them do not count in Google Analytics: only www.andrei.md loads it. To
test the integration on a copy or a preview, add `?analytics=1` to the address. It
then reports to the real property, for that page load.

## A preview's name

`pnpm run preview` uses the same web proxy, and nothing else here: the preview
stays on the machine that built it, and `https://andrei-dev-BRANCH.bay.siter.au`
passes visits on to its port, and what the page posts to its bridge.
`scripts/bay/preview.sh` puts the section there and takes it away.

The name goes about thirty seconds after its preview stops, by the bridge's
sidecar. One left by a machine that went down goes with the next `pnpm run preview`
there.

## Making the container again

If `~/.claude/skills/bay/bin/bay list` shows no `andrei-md`:

```bash
bay=~/.claude/skills/bay/bin/bay
$bay create andrei-md --cores 1 --memory 512 --disk 4 \
  --for "andrei.md: the copies of the site at https://andrei.bay.siter.au and https://andrei-BRANCH.bay.siter.au, for Andrei to open at home. docs/agents/bay.md in that repo has the rest" \
  --until "never. It is permanent: do not destroy it, clean it up or suggest either"
$bay api PUT /nodes/bay01-os1/lxc/ID/config -d onboot=1 -d protection=1
ssh-keygen -R andrei-md.bay.os1.siter.au   # the old guest's host key
pnpm run bay main
```

`create` prints the `ID`. The container's name takes about a minute to reach DNS;
until then the script cannot reach it, and the pages answer 502. Each branch then
puts its own copy up again.
