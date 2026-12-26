#!/usr/bin/env bash
# Build this checkout and put it on the home copy, https://andrei.bay.siter.au.
#
#   pnpm run bay
#
# Run it again to update the copy. What it serves is whatever this checkout
# holds, so be on origin/main unless Andrei asked for something else.
# docs/agents/bay.md says what the copy is and how to make its guest again.
#
# GUEST=ADDRESS uses that address, for a guest whose name is not in DNS yet.
set -euo pipefail
cd "$(dirname "$0")/../.."

guest="root@${GUEST:-andrei-md.bay.os1.siter.au}"
web=root@web.bay.os1.siter.au
url=https://andrei.bay.siter.au
ssh_() { ssh -o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new "$@"; }

git fetch -q origin main
behind=$(git rev-list --count HEAD..origin/main)
[ "$behind" = 0 ] || echo "note: this checkout is $behind commits behind origin/main" >&2

# Untracked files are built too, so they count as uncommitted: `git describe
# --dirty` would call such a build clean.
revision=$(git rev-parse --short=12 HEAD)
[ -z "$(git status --porcelain)" ] || revision+=-dirty
revision+=" $(date -Iseconds) $$"

ssh_ "$guest" true # before the build, so an unreachable guest costs nothing
pnpm run build

ssh_ "$guest" 'command -v caddy >/dev/null || {
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq && apt-get install -yqq --no-install-recommends caddy >/dev/null
}'

# A folder of its own, so two deploys at once cannot write into each other's.
new=$(ssh_ "$guest" 'mktemp -d /srv/site.XXXXXX')
case $new in /srv/site.??????) ;; *) echo "unexpected upload folder: $new" >&2; exit 1 ;; esac
trap 'ssh_ "$guest" "rm -rf $new $new.Caddyfile $new.old"' EXIT
tar -c --owner=0 --group=0 -C dist . | ssh_ "$guest" "tar -x -C $new && chmod 755 $new"
ssh_ "$guest" "cat > $new/REVISION" <<< "$revision"
ssh_ "$guest" "cat > $new.Caddyfile" < scripts/bay/Caddyfile

# The new files arrive whole beside the old ones, then take their place. Caddy
# restarts every time, which also brings back one that had stopped.
ssh_ "$guest" "flock /srv/.deploy sh -s $new" <<'GUEST'
set -e
said=$(caddy validate --adapter caddyfile --config "$1.Caddyfile" 2>&1) || { echo "$said" >&2; exit 1; }
if [ -e /srv/site ]; then mv /srv/site "$1.old"; fi
mv "$1" /srv/site
cp "$1.Caddyfile" /etc/caddy/Caddyfile
systemctl restart caddy || { systemctl status caddy --no-pager >&2; exit 1; }
GUEST

ssh_ "$web" site add andrei < scripts/bay/site.caddy

# What a browser gets. The revision is this run's alone, so an older copy, or
# another deploy that landed after this one, does not pass for it.
served=$(curl -fsS --max-time 20 "$url/REVISION")
if [ "$served" != "$revision" ]; then
  echo "$url serves '$served', not this deploy, '$revision'" >&2
  exit 1
fi
curl -fsS --max-time 20 "$url/" | cmp - dist/index.html
echo "$url serves $revision"
