#!/usr/bin/env bash
# LFS-aligned host system verification script for Jinux (Phase 1).
# Read-only: inspects tools without modifying the host system.

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"

export LC_ALL=C

missing=0
check_tool() {
  local cmd=$1
  local flag=$2
  local label=$3
  if command -v "${cmd}" >/dev/null 2>&1; then
    local ver
    ver="$("${cmd}" "${flag}" 2>&1 | head -n 1 || true)"
    printf '[OK]   %-18s %s\n' "${label}" "${ver}"
  else
    printf '[MISS] %-18s (not found)\n' "${label}"
    missing=$((missing + 1))
  fi
}

log_info "Jinux Host System Check (Phase 1)"
printf 'Kernel: %s\n' "$(uname -srm)"

if [[ "$(id -u)" -eq 0 ]]; then
  log_warn "Running as root (UID 0). Switch to a non-root user before building."
fi

if [[ -n "${TERMUX_VERSION:-}" || "${PREFIX:-}" == *"com.termux"* ]]; then
  log_warn "Termux ARM64 detected: use docs/installation/termux-arm64.md for constraints."
fi

if [[ -e /bin/sh ]]; then
  sh_target="$(readlink -f /bin/sh || true)"
  if [[ "${sh_target}" == */bash ]]; then
    printf '[OK]   %-18s %s\n' "/bin/sh" "-> ${sh_target}"
  else
    log_warn "/bin/sh points to ${sh_target}; LFS requires /bin/sh -> bash"
  fi
fi

echo
check_tool bash --version "GNU Bash"
check_tool ld --version "GNU Binutils"
check_tool bison --version "Bison"
check_tool diff --version "Diffutils"
check_tool find --version "Findutils"
check_tool gawk --version "GNU Awk"
check_tool gcc --version "GCC"
check_tool g++ --version "G++"
check_tool grep --version "Grep"
check_tool gzip --version "Gzip"
check_tool m4 --version "M4"
check_tool make --version "GNU Make"
check_tool patch --version "Patch"
check_tool perl -V:version "Perl"
check_tool python3 --version "Python 3"
check_tool sed --version "GNU Sed"
check_tool tar --version "GNU Tar"
check_tool makeinfo --version "Texinfo"
check_tool xz --version "XZ Utils"
check_tool sha256sum --version "sha256sum"

echo
if [[ "${missing}" -eq 0 ]]; then
  log_info "All core LFS host tools are present."
else
  log_warn "${missing} core LFS host tool(s) missing. See docs/installation/ubuntu-host.md."
fi
