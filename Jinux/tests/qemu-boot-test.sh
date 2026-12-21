#!/usr/bin/env bash
# Phase 10 QEMU UEFI boot smoke-test harness for Jinux Linux Distribution.
# Dry-run by default. Never simulates or fakes a boot success.

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"
VERSION="$(tr -d '[:space:]' < "${REPO_ROOT}/VERSION")"

ARCH="x86_64"
IMAGE_PATH=""
MEMORY_MB="2048"
CPUS="2"
TIMEOUT_SEC="90"
EXECUTE=0
JSON_OUT=0

usage() {
  cat <<'EOF'
Usage: qemu-boot-test.sh [options]

Options:
  --arch x86_64|aarch64   Target architecture (default: x86_64)
  --image PATH            Path to bootable .img file
  --memory MB             Guest memory in MiB (default: 2048)
  --cpus N                Guest vCPU count (default: 2)
  --timeout SEC           Boot console timeout seconds (default: 90)
  --execute               Launch QEMU (refuses with exit 2 if prereqs missing)
  --json                  Print structured readiness plan as JSON
  -h, --help              Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --arch) ARCH="${2:-}"; shift 2 ;;
    --image) IMAGE_PATH="${2:-}"; shift 2 ;;
    --memory) MEMORY_MB="${2:-}"; shift 2 ;;
    --cpus) CPUS="${2:-}"; shift 2 ;;
    --timeout) TIMEOUT_SEC="${2:-}"; shift 2 ;;
    --execute) EXECUTE=1; shift ;;
    --json) JSON_OUT=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "[qemu-boot-test] Unknown argument: $1" >&2; exit 2 ;;
  esac
done

case "${ARCH}" in
  x86_64)
    QEMU_BIN="qemu-system-x86_64"
    MACHINE_ARGS=(-machine q35 -cpu qemu64)
    FIRMWARE_CANDIDATES=(
      "/usr/share/OVMF/OVMF_CODE.fd"
      "/usr/share/OVMF/OVMF_CODE_4M.fd"
      "/usr/share/edk2/ovmf/OVMF_CODE.fd"
    )
    ;;
  aarch64)
    QEMU_BIN="qemu-system-aarch64"
    MACHINE_ARGS=(-machine virt -cpu cortex-a57)
    FIRMWARE_CANDIDATES=(
      "/usr/share/AAVMF/AAVMF_CODE.fd"
      "/usr/share/qemu-efi-aarch64/QEMU_EFI.fd"
      "/usr/share/edk2/aarch64/QEMU_EFI.fd"
    )
    ;;
  *)
    echo "[qemu-boot-test] Unsupported architecture: ${ARCH}" >&2
    exit 2
    ;;
esac

if [[ -z "${IMAGE_PATH}" ]]; then
  IMAGE_PATH="${REPO_ROOT}/releases/${ARCH}/jinux-${VERSION}-${ARCH}.img"
fi

if [[ ! "${MEMORY_MB}" =~ ^[0-9]+$ || ! "${CPUS}" =~ ^[0-9]+$ || ! "${TIMEOUT_SEC}" =~ ^[0-9]+$ ]]; then
  echo "[qemu-boot-test] --memory, --cpus, and --timeout must be positive integers." >&2
  exit 2
fi

QEMU_FOUND=0
QEMU_PATH=""
if command -v "${QEMU_BIN}" >/dev/null 2>&1; then
  QEMU_FOUND=1
  QEMU_PATH="$(command -v "${QEMU_BIN}")"
fi

FW_FOUND=0
FW_PATH=""
for candidate in "${FIRMWARE_CANDIDATES[@]}"; do
  if [[ -f "${candidate}" ]]; then
    FW_FOUND=1
    FW_PATH="${candidate}"
    break
  fi
done

IMG_FOUND=0
if [[ -f "${IMAGE_PATH}" ]]; then
  IMG_FOUND=1
fi

REL_IMAGE="${IMAGE_PATH#"${REPO_ROOT}/"}"
READY=0
if [[ ${QEMU_FOUND} -eq 1 && ${FW_FOUND} -eq 1 && ${IMG_FOUND} -eq 1 ]]; then
  READY=1
fi

if [[ ${JSON_OUT} -eq 1 ]]; then
  python3 - "${ARCH}" "${QEMU_BIN}" "${QEMU_FOUND}" "${QEMU_PATH}" "${FW_FOUND}" "${FW_PATH}" "${REL_IMAGE}" "${IMG_FOUND}" "${READY}" "${MEMORY_MB}" "${CPUS}" "${TIMEOUT_SEC}" <<'PY'
import json, sys
arch, qbin, qfound, qpath, fwfound, fwpath, img, imgfound, ready, mem, cpus, to = sys.argv[1:]
blockers = []
if qfound != "1":
    blockers.append(f"Missing emulator binary: {qbin}")
if fwfound != "1":
    blockers.append(f"Missing UEFI firmware for {arch} (OVMF/AAVMF)")
if imgfound != "1":
    blockers.append(f"Missing bootable disk image: {img}")
print(json.dumps({
    "arch": arch,
    "qemu_binary": qbin,
    "qemu_found": qfound == "1",
    "qemu_path": qpath or None,
    "firmware_found": fwfound == "1",
    "firmware_path": fwpath or None,
    "image_path": img,
    "image_found": imgfound == "1",
    "memory_mb": int(mem),
    "cpus": int(cpus),
    "timeout_sec": int(to),
    "ready_to_boot": ready == "1",
    "blockers": blockers,
}, indent=2))
PY
  exit 0
fi

echo "[qemu-boot-test] Arch=${ARCH} Image=${REL_IMAGE}"
echo "  QEMU binary : ${QEMU_BIN} ($([[ ${QEMU_FOUND} -eq 1 ]] && echo "found: ${QEMU_PATH}" || echo "MISSING"))"
echo "  UEFI FW     : $([[ ${FW_FOUND} -eq 1 ]] && echo "found: ${FW_PATH}" || echo "MISSING")"
echo "  Disk image  : $([[ ${IMG_FOUND} -eq 1 ]] && echo "present" || echo "MISSING")"
echo "  Guest spec  : ${CPUS} vCPU, ${MEMORY_MB} MiB RAM, ${TIMEOUT_SEC}s serial timeout"

if [[ ${EXECUTE} -eq 0 ]]; then
  if [[ ${READY} -eq 1 ]]; then
    echo "  Status      : READY (re-run with --execute to launch QEMU)"
  else
    echo "  Status      : BLOCKED (dry-run only; prerequisites missing)"
  fi
  exit 0
fi

if [[ ${READY} -ne 1 ]]; then
  echo "[qemu-boot-test] Refusing to execute: missing QEMU binary, UEFI firmware, or disk image." >&2
  exit 2
fi

LOG_FILE="$(mktemp -t jinux-qemu-${ARCH}-XXXXXX.log)"
trap 'rm -f "${LOG_FILE}"' EXIT

timeout "${TIMEOUT_SEC}" "${QEMU_BIN}" \
  "${MACHINE_ARGS[@]}" \
  -m "${MEMORY_MB}" \
  -smp "${CPUS}" \
  -nographic \
  -no-reboot \
  -drive "if=pflash,format=raw,readonly=on,file=${FW_PATH}" \
  -drive "file=${IMAGE_PATH},format=raw,if=virtio" \
  -serial stdio >"${LOG_FILE}" 2>&1 || true

if grep -Eq "Jinux.*login:|Reached target .*Multi-User" "${LOG_FILE}"; then
  echo "[qemu-boot-test] PASS: observed Jinux boot marker on serial console."
  exit 0
fi

echo "[qemu-boot-test] FAIL: did not observe expected Jinux login or systemd marker." >&2
tail -n 40 "${LOG_FILE}" >&2 || true
exit 1
