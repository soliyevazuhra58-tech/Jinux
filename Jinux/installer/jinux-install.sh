#!/usr/bin/env bash
# Jinux CLI Target Installer (Phase 9)
# Safe by default: dry-run unless BOTH --apply and --confirm-erase are passed.
# Never hardcodes passwords or SSH keys.

set -Eeuo pipefail

TARGET_DISK=""
ARCH=""
SOURCE_ROOTFS=""
HOSTNAME="jinux"
TIMEZONE="UTC"
APPLY=0
CONFIRM_ERASE=0

usage() {
  cat <<'EOF'
Usage: jinux-install.sh --disk <device> --arch <x86_64|aarch64> --rootfs <path> [options]

Options:
  --hostname <name>   System hostname (default: jinux)
  --timezone <tz>     IANA timezone (default: UTC)
  --apply             Actually partition, format, and copy rootfs
  --confirm-erase     Explicit acknowledgement that --disk will be erased
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --disk) TARGET_DISK=${2:-}; shift 2 ;;
    --arch) ARCH=${2:-}; shift 2 ;;
    --rootfs) SOURCE_ROOTFS=${2:-}; shift 2 ;;
    --hostname) HOSTNAME=${2:-}; shift 2 ;;
    --timezone) TIMEZONE=${2:-}; shift 2 ;;
    --apply) APPLY=1; shift ;;
    --confirm-erase) CONFIRM_ERASE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "[jinux-install] Unknown option: $1" >&2; usage; exit 2 ;;
  esac
done

if [[ -z "${TARGET_DISK}" || -z "${ARCH}" || -z "${SOURCE_ROOTFS}" ]]; then
  usage
  exit 2
fi

if [[ "${ARCH}" != "x86_64" && "${ARCH}" != "aarch64" ]]; then
  echo "[jinux-install] Error: --arch must be x86_64 or aarch64." >&2
  exit 2
fi

if [[ ! "${HOSTNAME}" =~ ^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$ ]]; then
  echo "[jinux-install] Error: invalid hostname '${HOSTNAME}'." >&2
  exit 2
fi

# Guard against targeting the currently mounted root device.
if command -v findmnt >/dev/null 2>&1; then
  ROOT_SRC="$(findmnt -n -o SOURCE / 2>/dev/null || true)"
  if [[ -n "${ROOT_SRC}" && "${ROOT_SRC}" == "${TARGET_DISK}"* ]]; then
    echo "[jinux-install] Refusing to target active root disk '${ROOT_SRC}'." >&2
    exit 2
  fi
fi

if [[ "${APPLY}" -eq 0 || "${CONFIRM_ERASE}" -eq 0 ]]; then
  echo "[jinux-install --dry-run] Installation plan:"
  echo "  Target disk   : ${TARGET_DISK}"
  echo "  Architecture  : ${ARCH}"
  echo "  Source rootfs : ${SOURCE_ROOTFS}"
  echo "  Layout        : GPT (512 MiB FAT32 ESP + ext4 JINUX_ROOT)"
  echo "  Hostname      : ${HOSTNAME}"
  echo "  Timezone      : ${TIMEZONE}"
  echo "  Credentials   : Interactive setup only (no hardcoded passwords)"
  echo "Pass BOTH --apply and --confirm-erase to execute."
  exit 0
fi

if [[ ! -d "${SOURCE_ROOTFS}" ]]; then
  echo "[jinux-install] Error: source rootfs directory missing: ${SOURCE_ROOTFS}" >&2
  exit 2
fi

if [[ ! -f "${SOURCE_ROOTFS}/etc/os-release" ]] || ! grep -q '^ID="jinux"' "${SOURCE_ROOTFS}/etc/os-release"; then
  echo "[jinux-install] Error: source rootfs does not declare ID=\"jinux\" in /etc/os-release." >&2
  exit 2
fi

if [[ ! -b "${TARGET_DISK}" ]]; then
  echo "[jinux-install] Error: '${TARGET_DISK}' is not a block device." >&2
  exit 2
fi

for cmd in parted mkfs.vfat mkfs.ext4 mount umount grub-install; do
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "[jinux-install] Error: required tool '${cmd}' is not installed." >&2
    exit 2
  fi
done

echo "[jinux-install] Partitioning ${TARGET_DISK} (GPT UEFI)..."
parted -s "${TARGET_DISK}" mklabel gpt
parted -s "${TARGET_DISK}" mkpart ESP fat32 1MiB 513MiB
parted -s "${TARGET_DISK}" set 1 esp on
parted -s "${TARGET_DISK}" mkpart JINUX_ROOT ext4 513MiB 100%

if [[ "${TARGET_DISK}" == *nvme* || "${TARGET_DISK}" == *loop* || "${TARGET_DISK}" == *mmcblk* ]]; then
  ESP_PART="${TARGET_DISK}p1"
  ROOT_PART="${TARGET_DISK}p2"
else
  ESP_PART="${TARGET_DISK}1"
  ROOT_PART="${TARGET_DISK}2"
fi

mkfs.vfat -F32 -n JINUX_EFI "${ESP_PART}"
mkfs.ext4 -F -L JINUX_ROOT "${ROOT_PART}"

MNT="$(mktemp -d /tmp/jinux-install-XXXXXX)"
trap 'umount "${MNT}/boot/efi" 2>/dev/null || true; umount "${MNT}" 2>/dev/null || true; rm -rf -- "${MNT}"' EXIT

mount "${ROOT_PART}" "${MNT}"
mkdir -p "${MNT}/boot/efi"
mount "${ESP_PART}" "${MNT}/boot/efi"

cp -a "${SOURCE_ROOTFS}/." "${MNT}/"
echo "${HOSTNAME}" > "${MNT}/etc/hostname"
ln -sf "/usr/share/zoneinfo/${TIMEZONE}" "${MNT}/etc/localtime"

if [[ "${ARCH}" == "x86_64" ]]; then
  GRUB_FMT="x86_64-efi"
else
  GRUB_FMT="arm64-efi"
fi

grub-install --target="${GRUB_FMT}" --efi-directory="${MNT}/boot/efi" --boot-directory="${MNT}/boot" --removable

echo "[jinux-install] Base installation complete."
echo "[jinux-install] NEXT STEP: chroot ${MNT} passwd (and install SSH public keys before enabling sshd.service)."
