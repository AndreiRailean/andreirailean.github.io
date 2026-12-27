# Shared by the scripts here: where the copies at home and the previews live.
# shellcheck shell=bash
# shellcheck disable=SC2034 # the scripts that source this use its variables

# The addresses, and the only code that knows them. A copy's name is empty for
# the main one, or what name_of makes of its branch. The guest takes the folder
# from whatever address it is asked for, so it needs no change when these do.
# The proxy and the home gateway in front of it, in the `machines` repo, pass on
# only NAME.bay.siter.au: another domain has to be let through there as well.
address_of() { echo "$1.bay.siter.au"; }
host_of() { address_of "$(page_of "$1")"; }

# What a copy's section is called on the bay's web proxy.
page_of() { echo "andrei${1:+-$1}"; }

# The same for a preview running on this machine. name_of never starts with
# dev-, so it is no copy's.
preview_page_of() { echo "andrei-dev-$1"; }

# A branch as part of a hostname: at most 50 characters of a-z, 0-9 and dashes.
# Two branches can come out the same; deploy.sh refuses the second.
name_of() {
  local name
  name=$(printf %s "$1" | LC_ALL=C tr '[:upper:]' '[:lower:]' | LC_ALL=C tr -cs 'a-z0-9' '-')
  name=${name#-} name=${name%-}
  if [ -z "$name" ] || [ ${#name} -gt 50 ]; then
    name=${name:0:43}
    name=${name%-}${name:+-}$(printf %s "$1" | sha256sum | cut -c 1-6)
  fi
  case $name in dev-*) name=x-$name ;; esac
  echo "$name"
}

# A copy's section on the web proxy.
section_of() {
  cat <<SECTION
# andrei.md: a copy of the site for Andrei to open at home. scripts/bay/deploy.sh in that repo puts it here
http://$(host_of "$1") {
	reverse_proxy andrei-md.bay.os1.siter.au:80
}
SECTION
}

guest="root@${GUEST:-andrei-md.bay.os1.siter.au}"
web=root@web.bay.os1.siter.au

# On the guest, one folder per address: site/ is what it serves, branch whose it
# is, page its section on the proxy, at when it was made, in epoch seconds.
copies=/var/lib/bay-copies

# One deploy or sweep at a time from the moment it changes what is up, across
# every worktree of this clone. A folder and its section on the proxy are two
# machines' state, and a sweep between a deploy's two steps would leave one of
# them. Builds stay outside it.
hold() {
  exec 9>"$(git rev-parse --git-common-dir)/bay.lock"
  flock -w 120 9 || { echo "bay: another deploy or sweep has been at it for two minutes" >&2; return 1; }
}
release() { exec 9>&-; }

# Gives up on a machine that goes silent after 45 seconds, not the system's two hours.
ssh_() {
  ssh -o BatchMode=yes -o ConnectTimeout=5 -o ServerAliveInterval=15 -o ServerAliveCountMax=3 \
    -o StrictHostKeyChecking=accept-new "$@"
}
