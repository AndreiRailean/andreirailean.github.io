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
revision="$(git describe --always --dirty --abbrev=12 --exclude='*') $(date -Iseconds)"
ssh_() { ssh -o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new "$@"; }

ssh_ "$guest" true # before the build, so an unreachable guest costs nothing
pnpm run build

ssh_ "$guest" 'set -e
  command -v caddy >/dev/null || {
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -yqq --no-install-recommends caddy >/dev/null
  }
  rm -rf /srv/site.new
  mkdir /srv/site.new'
tar -c --owner=0 --group=0 -C dist . | ssh_ "$guest" 'tar -x -C /srv/site.new'

# The new files arrive whole beside the old ones, then take their place.
# shellcheck disable=SC2016 # $said is the guest shell's
ssh_ "$guest" 'set -e
  cat > /etc/caddy/Caddyfile.new
  said=$(caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile.new 2>&1) || { echo "$said" >&2; exit 1; }
  chmod 755 /srv/site.new
  rm -rf /srv/site.old
  if [ -e /srv/site ]; then mv /srv/site /srv/site.old; fi
  mv /srv/site.new /srv/site
  rm -rf /srv/site.old
  if ! cmp -s /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile; then
    cp /etc/caddy/Caddyfile.new /etc/caddy/Caddyfile
    systemctl restart caddy
  fi
  rm /etc/caddy/Caddyfile.new
  systemctl is-active caddy >/dev/null' < scripts/bay/Caddyfile
ssh_ "$guest" 'cat > /srv/REVISION' <<< "$revision"

ssh_ "$web" site add andrei < scripts/bay/site.caddy

# What a browser gets, against what was built.
curl -fsS --max-time 20 "$url/" | cmp - dist/index.html
echo "$url serves $revision"
