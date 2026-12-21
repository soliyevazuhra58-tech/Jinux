#!/usr/bin/env bash
# Phase 1 safe source fetcher framework.
# Refuses to download unverified tarballs unless an explicit SHA-256 digest is provided.

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"

usage() {
  cat <<'EOF'
Usage: fetch-sources.sh <url> <expected-sha256> <dest-dir>

Downloads an upstream tarball safely into a temporary file, verifies its
SHA-256 digest strictly before moving it into <dest-dir>.
Automated manifest fetching will be wired in Phase 2 once upstream digests are pinned.
EOF
}

if [[ "${#}" -ne 3 ]]; then
  usage >&2
  exit 1
fi

URL=$1
EXPECTED_SHA256=$2
DEST_DIR=$3

require_non_root
require_cmd curl
require_cmd sha256sum

if [[ "${URL}" != https://* ]]; then
  log_error "Only HTTPS source URLs are permitted: ${URL}"
  exit 1
fi

if [[ ! "${EXPECTED_SHA256}" =~ ^[a-f0-9]{64}$ ]]; then
  log_error "Expected SHA-256 must be 64 lowercase hexadecimal characters."
  exit 1
fi

mkdir -p "${DEST_DIR}"
FILENAME="$(basename -- "${URL}")"
TMP_FILE="$(mktemp "${DEST_DIR}/.${FILENAME}.XXXXXX")"
cleanup() { rm -f -- "${TMP_FILE}"; }
trap cleanup EXIT

log_info "Downloading ${URL}"
curl --fail --location --proto '=https' --tlsv1.2 --output "${TMP_FILE}" "${URL}"

verify_sha256 "${TMP_FILE}" "${EXPECTED_SHA256}"
mv -- "${TMP_FILE}" "${DEST_DIR}/${FILENAME}"
trap - EXIT
log_info "Stored verified source archive: ${DEST_DIR}/${FILENAME}"
