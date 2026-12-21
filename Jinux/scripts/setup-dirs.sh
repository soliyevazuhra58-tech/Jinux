#!/usr/bin/env bash
# Creates isolated Jinux build workspace directories without touching host system paths.

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"
# shellcheck source=lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"

ARCH="${1:-all}"

require_non_root

create_arch_dirs() {
  local arch=$1
  case "${arch}" in
    x86_64|aarch64) ;;
    *)
      log_error "Unsupported architecture '${arch}'. Use x86_64, aarch64, or all."
      exit 1
      ;;
  esac

  mkdir -p -m 0755 \
    "${REPO_ROOT}/build/work/${arch}/sources" \
    "${REPO_ROOT}/build/work/${arch}/toolchain" \
    "${REPO_ROOT}/build/work/${arch}/obj" \
    "${REPO_ROOT}/build/out/${arch}" \
    "${REPO_ROOT}/rootfs/staging/${arch}"
  log_info "Prepared workspace directories for ${arch}"
}

mkdir -p -m 0755 "${REPO_ROOT}/build/logs"

if [[ "${ARCH}" == "all" ]]; then
  create_arch_dirs x86_64
  create_arch_dirs aarch64
else
  create_arch_dirs "${ARCH}"
fi
