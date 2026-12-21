#!/usr/bin/env bash
# Shared strict Bash helper library for Jinux build scripts.

set -Eeuo pipefail

# shellcheck disable=SC2034
JINUX_SCRIPT_LIB_LOADED=1

log_info() {
  printf '[INFO]  %s\n' "$*"
}

log_warn() {
  printf '[WARN]  %s\n' "$*" >&2
}

log_error() {
  printf '[ERROR] %s\n' "$*" >&2
}

jinux_err_trap() {
  local exit_code=$?
  local line_no=${1:-unknown}
  log_error "Command failed (exit ${exit_code}) at ${BASH_SOURCE[1]:-${0}}:${line_no}: ${BASH_COMMAND}"
  exit "${exit_code}"
}
trap 'jinux_err_trap "$LINENO"' ERR

require_cmd() {
  local cmd=$1
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    log_error "Required command not found in PATH: ${cmd}"
    return 1
  fi
}

require_non_root() {
  if [[ "$(id -u)" -eq 0 ]]; then
    log_error "Refusing to run as root (UID 0). Use a dedicated non-root build user."
    return 1
  fi
}

verify_sha256() {
  local file_path=$1
  local expected_hex=$2
  require_cmd sha256sum

  if [[ ! -f "${file_path}" ]]; then
    log_error "File does not exist for checksum verification: ${file_path}"
    return 1
  fi
  if [[ ! "${expected_hex}" =~ ^[a-f0-9]{64}$ ]]; then
    log_error "Invalid SHA-256 digest format: ${expected_hex}"
    return 1
  fi

  local actual_hex
  actual_hex="$(sha256sum "${file_path}" | awk '{print $1}')"
  if [[ "${actual_hex}" != "${expected_hex}" ]]; then
    log_error "SHA-256 mismatch for ${file_path}: expected ${expected_hex}, got ${actual_hex}"
    return 1
  fi
  log_info "SHA-256 verified: ${file_path}"
}
