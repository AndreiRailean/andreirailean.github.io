#!/usr/bin/env bash
# Bring the main copy at home up to origin/main, without keeping the caller.
#
# .githooks/post-merge runs this after every merge here. The work goes on in the
# background, in a checkout of its own, since the main one has no build tools
# installed. A run that fails leaves the old copy up. The next merge says so,
# and tries again.
set -euo pipefail
cd "$(dirname "$0")/../.."
. scripts/bay/lib.sh
# A hook is told which checkout it runs in, and git would believe that over the
# folder it is called from, in the other checkout too.
# shellcheck disable=SC2046 # one name to a word
unset $(git rev-parse --local-env-vars)

git=$(cd "$(git rev-parse --git-common-dir)" && pwd)
log=$git/bay-main.log failed=$git/bay-main.failed.log
finished="the main copy is at"
exec 8>"$git/bay-main.lock"

if [ "${1-}" != run ]; then
  # Nobody holds the lock, so whatever wrote the log has ended, killed or not.
  if flock -n 8 && [ -e "$log" ] && ! grep -q "^$finished" "$log"; then
    mv "$log" "$failed"
    echo "bay: the last update of the main copy at home failed, so it may be behind. Trying again now. What went wrong is in $failed" >&2
  fi
  exec 8>&-
  # Detached from the output as well: whoever reads git's waits for it to close.
  setsid nice "$PWD/scripts/bay/follow.sh" run </dev/null >/dev/null 2>&1 &
  exit 0
fi

# Wait for a run already going, then look again: it may have started too early
# to take in this merge. The checkout this was started from can go meanwhile.
flock 8
exec >"$log" 2>&1
cd "$git"
work=${XDG_CACHE_HOME:-$HOME/.cache}/andrei.md-bay-$(printf %s "$git" | sha256sum | cut -c 1-8)
clean() {
  [ ! -e "$work" ] || git worktree remove --force "$work" || rm -rf "$work"
  git worktree prune
}
trap clean EXIT

for _ in 1 2 3 4 5; do
  git fetch -q origin main
  want=$(git rev-parse --short=12 origin/main)
  up=$(curl -fsS --max-time 20 "https://$(host_of "")/REVISION") || up=
  if [ "${up%% *}" = "$want" ]; then
    echo "$finished $want"
    exit 0
  fi
  clean
  git worktree add -q --detach "$work" origin/main
  # Main can move on while this builds. Then it is worth another go, and
  # otherwise the same commit would only fail again.
  (cd "$work" && pnpm install --frozen-lockfile && pnpm run bay main) 8>&- || {
    git fetch -q origin main
    [ "$(git rev-parse --short=12 origin/main)" != "$want" ] || exit 1
  }
done
echo "bay: gave up: https://$(host_of "") still does not serve $want"
exit 1
