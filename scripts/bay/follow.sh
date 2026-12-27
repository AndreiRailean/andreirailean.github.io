#!/usr/bin/env bash
# Bring the main copy at home up to origin/main, without keeping the caller.
#
# .githooks/post-merge runs this after every merge here. The work goes on in the
# background, in a checkout of its own, since the main one has no build tools
# installed. A run that fails leaves the copy as it is. The next merge says so,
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
# The commit of the last deploy that got to its end. The copy itself cannot
# tell: it shows the new commit from the moment its files are in place, and a
# deploy can still fail after that.
deployed=$git/bay-main.deployed
finished="the main copy is at"
exec 8>"$git/bay-main.lock"

# Only for whoever holds the lock: then whatever wrote the log has ended, killed
# or not.
keep_failure() {
  [ -e "$log" ] && ! grep -q "^$finished" "$log" && mv "$log" "$failed"
}

if [ "${1-}" != run ]; then
  if flock -n 8 && keep_failure; then
    echo "bay: the last update of the main copy at home failed, so it may be behind. Trying again now. The end of $failed says what went wrong" >&2
  fi
  exec 8>&-
  # Detached from the output as well: whoever reads git's waits for it to close.
  # Its first line says that it needs this checkout no more, which can be
  # deleted as soon as the merge returns.
  { setsid nice "$PWD/scripts/bay/follow.sh" run </dev/null 2>/dev/null & } | read -r _ ||
    echo "bay: could not start updating the main copy at home" >&2
  exit 0
fi

cd "$git"
echo started
# Wait for a run already going, then look again: it may have started too early
# to take in this merge.
flock 8
keep_failure || true
exec >"$log" 2>&1
work=${XDG_CACHE_HOME:-$HOME/.cache}/andrei.md-bay-$(printf %s "$git" | sha256sum | cut -c 1-8)
# Forced twice: a run killed while git was making the checkout leaves it locked.
# And never `git worktree prune`, which forgets other sessions' worktrees too.
clean() {
  rm -rf "$work"
  git worktree remove --force --force "$work" 2>/dev/null || true
}
trap clean EXIT

# Each step has a limit, since a run that hangs holds up all later ones, and
# looks from outside like one still going. None gets the lock, or a process
# that one leaves behind would keep it.
main_now() {
  timeout -k 10 60 git fetch -q origin main 8>&-
  git rev-parse --short=12 origin/main
}

want=$(main_now)
for _ in 1 2 3 4 5; do
  up=$(curl -fsS --max-time 20 "https://$(host_of "")/REVISION") || up=
  if [ "${up%% *}" = "$want" ] && [ "$(cat "$deployed" 2>/dev/null)" = "$want" ]; then
    echo "$finished $want"
    exit 0
  fi
  clean
  git worktree add -q --detach "$work" "$want"
  code=0
  (cd "$work" && timeout -k 10 600 sh -c 'pnpm install --frozen-lockfile && pnpm run bay main') 8>&- || code=$?
  [ "$code" != 0 ] || echo "$want" >"$deployed"
  # Main can move on while this builds. Then it is worth another go, and
  # otherwise the same commit would only fail again.
  now=$(main_now)
  if [ "$now" = "$want" ]; then
    case $code in
    0) ;;
    # Somebody ran `pnpm run bay main` meanwhile, and sees how that ended.
    4) echo "$finished $want, or will be: a later deploy took over" && exit 0 ;;
    *) exit 1 ;;
    esac
  fi
  want=$now
done
echo "bay: gave up: https://$(host_of "") still does not serve $want"
exit 1
