#!/usr/bin/env bash
# Names without a port for the previews running on this machine.
#
#   preview.sh up PORT [BRIDGE_PORT]   name this worktree's, and print the address
#   preview.sh tidy                    take away the names whose preview has gone
#
# scripts/preview.ts runs the first. The bridge's sidecar runs the second once
# its preview has stopped, and so does every `up`, for one that died with the
# machine. The bay's web proxy passes the name on to the port here, so the files
# stay where they are built and a rebuild shows at once.
#
# Whose a name is, and whether its preview still runs, is read from its section on
# the proxy and from the port in it, never from a record kept here.
set -euo pipefail
cd "$(dirname "$0")/../.."
. scripts/bay/lib.sh
die() { printf 'bay: %s\n' "$*" >&2; exit 1; }

# The first line of a section: this, the port, " in " and the worktree.
mark="# andrei.md: a preview on $(hostname -s), port "

# Whether the preview a section was made for is still the one on its port. All
# three: a crash leaves the record, and another preview may have the port since.
runs() { # PORT WORKTREE
  local pid port
  read -r pid port < <(jq -r '"\(.pid) \(.port)"' "$2/.astro/preview.json" 2>/dev/null) &&
    [ "$port" = "$1" ] && kill -0 "$pid" 2>/dev/null && (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

# `site` removes or replaces only for the code of what is there, so this makes
# the code from the section it has just seen to be the one meant.
code_of() { # PAGE FIRST_LINE
  local section
  section=$(ssh_ "$web" site show "$1" 2>/dev/null) && [ "$(head -n 1 <<< "$section")" = "$2" ] &&
    sha256sum <<< "$section" | cut -c 1-8
}

take_away() { # PAGE FIRST_LINE
  local code
  code=$(code_of "$1" "$2") && ssh_ "$web" site remove "$1" "$code" >/dev/null
}

# One at a time on this machine, from looking to changing. A preview that restarts
# has the same section as before, so a tidy that saw it down would otherwise take
# away the name it has just come back to.
exec 9>"${XDG_RUNTIME_DIR:-/tmp}/andrei-md-preview-names.lock"
flock -w 15 9 || die "another preview has been getting its name for 15 seconds"

# Where the proxy sees this machine, then PAGE.caddy:FIRST_LINE for each name.
seen=$(ssh_ "$web" "echo \"\${SSH_CONNECTION%% *}\"; cd /etc/caddy/sites && grep -s -H -m 1 -F '$mark' *.caddy || true") ||
  die "could not reach the web proxy at home"
mapfile -t rows <<< "$seen"
me=${rows[0]}

page=""
if [ "${1-}" = up ]; then
  port=${2:?up needs a port} bridge=${3-}
  # A checkout on no branch is named for its folder.
  page=$(preview_page_of "$(name_of "$(git symbolic-ref --short -q HEAD || basename "$PWD")")")
elif [ "${1-}" != tidy ]; then
  die "up PORT [BRIDGE_PORT], or tidy"
fi

held="" # this page's first line, when it is there already
for row in "${rows[@]:1}"; do
  its_page=${row%%.caddy:*} line=${row#*.caddy:}
  its_port=${line#"$mark"} its_port=${its_port%% *} its_tree=${line#* in /}
  its_tree=/$its_tree
  if [ -n "$page" ] && [ "$its_page" = "$page" ]; then
    [ "$its_tree" = "$PWD" ] || ! runs "$its_port" "$its_tree" ||
      die "https://$(address_of "$page") is the preview in $its_tree"
    held=$line
  elif { [ -n "$page" ] && [ "$its_tree" = "$PWD" ]; } || ! runs "$its_port" "$its_tree"; then
    # A worktree has one preview, so its other name is from the branch before.
    take_away "$its_page" "$line" || true
  fi
done
[ -n "$page" ] || exit 0

# Astro refuses a name it does not know, and always knows localhost.
section="$mark$port in $PWD
http://$(address_of "$page") {${bridge:+
	handle /event {
		reverse_proxy $me:$bridge
	\}}
	handle {
		reverse_proxy $me:$port {
			header_up Host localhost
		}
	}
}"
# Not when it is there already: every `site add` closes the WebSockets of every
# site on the bay.
if [ "$(ssh_ "$web" site show "$page" 2>/dev/null)" != "$section" ]; then
  code=""
  if [ -n "$held" ]; then code=$(code_of "$page" "$held") || die "https://$(address_of "$page") changed hands just now"; fi
  ssh_ "$web" site add "$page" ${code:+"$code"} <<< "$section" >/dev/null
fi
exec 9>&-
curl -fsS --max-time 10 -o /dev/null "https://$(address_of "$page")/"
echo "https://$(address_of "$page")"
