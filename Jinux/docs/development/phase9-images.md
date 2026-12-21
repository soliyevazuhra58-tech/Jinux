# Phase 9 — Bootable Images & CLI Installer

Phase 9 implements GPT UEFI disk image assembly and the safe CLI target installer for **Jinux 0.1.0-alpha** (`x86_64` and `aarch64`).

## Disk Layout
- **Partition Table:** GPT
- **Partition 1 (`ESP`):** `512 MiB` FAT32 (`LABEL=JINUX_EFI`), removable UEFI binary at `/EFI/BOOT/BOOTX64.EFI` (`x86_64`) or `/EFI/BOOT/BOOTAA64.EFI` (`aarch64`).
- **Partition 2 (`JINUX_ROOT`):** Remaining space `ext4` (`LABEL=JINUX_ROOT`) containing the verified Jinux root filesystem.

## Implemented Assets
- `build/common/image/make-uefi-image.sh` — builds `releases/<arch>/jinux-0.1.0-alpha-<arch>.img` and `.sha256` (dry-run default; strict Phase 2–5 stamp & tool gating on `--execute`).
- `build/x86_64/image.sh` & `build/aarch64/image.sh` — architecture entrypoints.
- `installer/jinux-install.sh` — safe CLI installer (dry-run default, requires `--apply --confirm-erase`, refuses active root disk, verifies `ID="jinux"` rootfs, zero hardcoded passwords).
- `jbuild/src/image.py` — wired to `jbuild image --arch <x86_64|aarch64> [--size-mb N] [--dry-run|--json|--execute]`.

## Usage
```bash
./jbuild/jbuild image --arch x86_64 --dry-run
./jbuild/jbuild image --arch aarch64 --dry-run
./jbuild/jbuild image --arch x86_64 --json
```

## Pending Execution Requirements
Assembling actual `.img` binaries requires completing Phases 2–5 on a prepared Linux build host with `parted`, `mkfs.vfat`, `mkfs.ext4`, `losetup`, `grub-install`, and loop-mount capability (`CAP_SYS_ADMIN`). No bootable `.img` binaries are fabricated inside this container.
