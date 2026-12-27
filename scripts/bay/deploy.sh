#!/usr/bin/env bash
# Build this checkout and put it up at home.
#
#   pnpm run bay        this branch, at an address of its own, next to main's
#   pnpm run bay main   main, at https://andrei.bay.siter.au
#
# Run it again to update the copy. A branch's copy goes by itself once the
# branch has merged (sweep.sh). docs/agents/bay.md says what the copies are and
# how to make their guest again.
#
# GUEST=ADDRESS uses that address, for a guest whose name is not in DNS yet.
# shellcheck disable=SC2015,SC2016 # `a && b || die` dies on either; quoted text runs on the guest
set -euo pipefail
cd "$(dirname "$0")/../.."
. scripts/bay/lib.sh
die() { printf 'bay: %s\n' "$*" >&2; exit 1; }
# Not another name picked here: a page at an address nobody expected is easy to
# take for the wrong branch. A pull request ties its branch to its name.
way_out="if this branch has no pull request yet, rename it (git branch -m NEW) and run this again; otherwise show it with pnpm run preview"

git fetch -q origin main
head=$(git rev-parse HEAD)
# Untracked files are built too, so they count: `git describe --dirty` would
# call such a build clean.
dirty=$(git status --porcelain)
case ${1-} in
main)
  [ "$head" = "$(git rev-parse origin/main)" ] && [ -z "$dirty" ] ||
    die "the main copy takes origin/main as it is, and this checkout differs from it. For this branch's own copy: pnpm run bay"
  branch=main name=
  ;;
"")
  branch=$(git symbolic-ref --short -q HEAD) && [ "$branch" != main ] ||
    die "this checkout is on no branch of its own. For the main copy: pnpm run bay main"
  # Such a copy would show nothing new, and one put up after its branch has
  # merged would never go.
  [ -n "$dirty" ] || ! git merge-base --is-ancestor "$head" origin/main ||
    die "everything on $branch is in main already"
  name=$(name_of "$branch")
  ;;
*) die "only 'main' or nothing goes after pnpm run bay" ;;
esac
host=$(host_of "$name") page=$(page_of "$name")
revision="$(git rev-parse --short=12 HEAD)${dirty:+-dirty} $(date -Iseconds) $$"
at=$(date +%s)

if [ "$branch" = main ]; then
  ssh_ "$guest" "mkdir -p $copies"'
    command -v caddy >/dev/null || {
      export DEBIAN_FRONTEND=noninteractive
      apt-get update -qq && apt-get install -yqq --no-install-recommends caddy >/dev/null
    }'
else
  # Before the build, so that a refusal costs nothing. Asked again at the swap.
  owner=$(ssh_ "$guest" "test -d $copies || { echo 'bay: the guest is not set up: run pnpm run bay main first' >&2; exit 1; }
    cat $copies/$host/branch 2>/dev/null || true")
  [ -z "$owner" ] || [ "$owner" = "$branch" ] || die "$host is the copy of the branch $owner, so nothing was changed. Its name makes the same address as this one's: $way_out"
fi
pnpm run build

# A folder of its own, so two deploys at once cannot write into each other's.
new=$(ssh_ "$guest" "mktemp -d $copies/.new.XXXXXX")
case $new in "$copies"/.new.??????) ;; *) die "unexpected upload folder: $new" ;; esac
trap 'ssh_ "$guest" "rm -rf $new $new.old"' EXIT
tar -c --owner=0 --group=0 -C dist . | ssh_ "$guest" "mkdir $new/site && tar -x -C $new/site && chmod 755 $new $new/site"
ssh_ "$guest" "cat > $new/site/REVISION" <<< "$revision"
ssh_ "$guest" "cat > $new/branch" <<< "$branch"
ssh_ "$guest" "echo $page > $new/page && echo $at > $new/at"

# The new files arrive whole beside the old ones, then take their place. Not an
# older build's, though: main can move on, and go up, while one is building.
hold
ssh_ "$guest" "flock $copies sh -s $new $copies/$host" <<'GUEST' || { code=$?; [ "$code" != 3 ] || die "$way_out"; exit "$code"; }
set -e
if [ -e "$2" ]; then
  cmp -s "$1/branch" "$2/branch" || {
    echo "bay: this address is now the copy of the branch $(cat "$2/branch"), so nothing was changed" >&2
    exit 3
  }
  [ "$(cat "$1/at")" -ge "$(cat "$2/at")" ] || {
    echo "bay: a deploy that started after this one is already up, so nothing was changed" >&2
    exit 4 # follow.sh tells this from a failure
  }
  mv "$2" "$1.old"
fi
mv "$1" "$2"
GUEST

# Only main sets how the guest serves, so that a branch's version of that cannot
# take the other copies down. A branch just starts a Caddy that has stopped.
if [ "$branch" = main ]; then
  ssh_ "$guest" 'cat > /etc/caddy/Caddyfile.new' < scripts/bay/Caddyfile
  ssh_ "$guest" 'set -e
    said=$(caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile.new 2>&1) || { echo "$said" >&2; exit 1; }
    mv /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile
    systemctl reload-or-restart caddy || systemctl restart caddy || { systemctl status caddy --no-pager >&2; exit 1; }
    # The first version of this script, in a checkout that has not merged main
    # since, puts its own Caddyfile here and takes every branch copy down. It
    # works in /srv, and stops before changing anything when there is none.
    rm -rf /srv'
else
  ssh_ "$guest" 'systemctl is-active -q caddy || systemctl restart caddy || { systemctl status caddy --no-pager >&2; exit 1; }'
fi

# Not when it is there already: every `site add` closes the WebSockets of every
# site on the bay.
section=$(section_of "$name")
[ "$(ssh_ "$web" site show "$page" 2>/dev/null)" = "$section" ] || ssh_ "$web" site add "$page" <<< "$section"
release

# Before the check: a branch that merged while this was building goes here.
scripts/bay/sweep.sh || true

# What a browser gets. The revision is this run's alone, so an older copy, or
# another deploy that landed after this one, does not pass for it.
served=$(curl -fsS --max-time 20 "https://$host/REVISION") || served=nothing
[ "$served" = "$revision" ] || die "https://$host serves '$served', not this deploy, '$revision'"
curl -fsS --max-time 20 "https://$host/" | cmp - dist/index.html
echo "https://$host serves $revision"
