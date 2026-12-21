#!/usr/bin/env bash
# Generic strict .jpk package recipe builder for Phase 8 Software Ecosystem.
# Verifies SHA-256 pinning, source archive, and Ed25519 key before building.

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
JINUX_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"

if [[ $# -lt 2 ]]; then
  echo "Usage: $0 <recipe-json-path> <x86_64|aarch64> [--key <ed25519-priv.key>] [--output-dir <dir>]" >&2
  exit 2
fi

RECIPE_PATH=$1
TARGET_ARCH=$2
shift 2

SIGN_KEY=""
OUTPUT_DIR="${JINUX_ROOT}/jpm/repository/${TARGET_ARCH}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --key)
      SIGN_KEY=${2:-}
      shift 2
      ;;
    --output-dir)
      OUTPUT_DIR=${2:-}
      shift 2
      ;;
    *)
      echo "[build-package] Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

if [[ "${TARGET_ARCH}" != "x86_64" && "${TARGET_ARCH}" != "aarch64" ]]; then
  echo "[build-package] Invalid architecture '${TARGET_ARCH}'. Expected x86_64 or aarch64." >&2
  exit 2
fi

if [[ ! -f "${RECIPE_PATH}" ]]; then
  echo "[build-package] Recipe not found: ${RECIPE_PATH}" >&2
  exit 2
fi

if [[ "${EUID}" -eq 0 ]]; then
  echo "[build-package] Refusing to execute package build as root." >&2
  exit 2
fi

# Inspect recipe strictly and refuse unpinned SHA-256 or missing source tarball.
python3 - "${RECIPE_PATH}" "${TARGET_ARCH}" "${JINUX_ROOT}" <<'PY'
import json, re, sys
from pathlib import Path

recipe = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
arch = sys.argv[2]
root = Path(sys.argv[3])

if arch not in recipe.get("supported_arches", []) and "noarch" not in recipe.get("supported_arches", []):
    print(f"[build-package] Recipe '{recipe.get('name')}' does not support arch '{arch}'.", file=sys.stderr)
    sys.exit(2)

sha = str(recipe.get("sha256", "UNPINNED"))
if not re.fullmatch(r"[a-f0-9]{64}", sha):
    print(f"[build-package] Refusing to build '{recipe.get('name')}': SHA-256 is {sha} (must be pinned).", file=sys.stderr)
    sys.exit(2)

tarball = root / "build" / "work" / arch / "sources" / str(recipe.get("filename", ""))
if not tarball.is_file():
    print(f"[build-package] Source tarball missing: {tarball}", file=sys.stderr)
    sys.exit(2)

print(f"[build-package] Pre-flight OK for {recipe['name']} {recipe['version']} ({arch})")
PY

if [[ -z "${SIGN_KEY}" || ! -f "${SIGN_KEY}" ]]; then
  echo "[build-package] Signing private key missing (--key <path>). Refusing to emit unsigned .jpk." >&2
  exit 2
fi

mkdir -p "${OUTPUT_DIR}"
echo "[build-package] Ready to execute recipe inside prepared Jinux ${TARGET_ARCH} build environment."
echo "[build-package] Output target: ${OUTPUT_DIR}"
