#!/usr/bin/env bash
# Take down the copies at home whose branch has merged.
#
# .githooks/post-merge runs this, so a copy goes when its branch's merge reaches
# a checkout here, and so does every deploy. Merged means that GitHub has a pull
# request from that branch, merged after the copy was put up: a branch that was
# never pushed, or that goes on after a merge, keeps its copy.
# shellcheck disable=SC2015 # `a && b || c` does c when either fails, as meant
set -euo pipefail
cd "$(dirname "$0")/../.."
. scripts/bay/lib.sh
say() { printf 'bay: %s\n' "$*" >&2; }

list=$(ssh_ "$guest" "cd $copies && for d in */; do
  printf '%s\t%s\t%s\t%s\n' \"\${d%/}\" \"\$(cat \"\$d/page\")\" \"\$(cat \"\$d/at\")\" \"\$(cat \"\$d/branch\")\"
done" 2>/dev/null) || { say "could not reach the copies at home, so merged ones may still be up"; exit 1; }

mapfile -t rows <<< "$list"
failed=0
for row in "${rows[@]}"; do
  IFS=$'\t' read -r host page at branch <<< "$row"
  [ -n "$branch" ] && [ "$branch" != main ] || continue
  prs=$(gh pr list --state merged --head "$branch" --json mergedAt,isCrossRepository) &&
    merged=$(jq --argjson at "$at" 'any(.[]; (.isCrossRepository | not) and (.mergedAt | fromdateiso8601) > $at)' <<< "$prs") ||
    { say "could not tell whether $branch has merged, so https://$host stays"; failed=1; continue; }
  [ "$merged" = true ] || continue

  # Unless it was put up again since the list was made.
  hold || { failed=1; continue; }
  now=$(ssh_ "$guest" "cat $copies/$host/at 2>/dev/null || true") || { failed=1; continue; }
  [ "$now" = "$at" ] || continue

  # The section first: a run cut off here leaves the folder, which the next one
  # finds again. `site` wants the code of what is there, so look before using it.
  if section=$(ssh_ "$web" site show "$page" 2>/dev/null); then
    [ "$(head -n 1 <<< "$section")" = "$(section_of x | head -n 1)" ] ||
      { say "$page on the web proxy is not this repo's, so it stays"; failed=1; continue; }
    ssh_ "$web" site remove "$page" "$(sha256sum <<< "$section" | cut -c 1-8)" >/dev/null || { failed=1; continue; }
  fi
  ssh_ "$guest" "rm -rf $copies/$host" || { failed=1; continue; }
  say "$branch has merged, so its copy at https://$host is gone"
done
exit "$failed"
