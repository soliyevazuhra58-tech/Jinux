# Jinux Architecture Overview

Jinux (`0.1.0-alpha`) is an independent, CLI-first Linux distribution built from source following **Linux From Scratch (LFS)** methodology and extended selectively via **Beyond Linux From Scratch (BLFS)** for networking, SSH, and developer tooling.

## System Layers

1. **Boot & Firmware Layer (Phase 5 & Phase 9)**
   - **x86_64:** UEFI firmware → GRUB 2 (`grub-x86_64-efi`) → Linux kernel (`bzImage`) → `systemd` PID 1.
   - **ARM64 (AArch64):** UEFI firmware (EDK2 / QEMU AAVMF) → GRUB 2 ARM64 EFI (`grub-arm64-efi`) or `systemd-boot` → Linux kernel (`Image`) → `systemd` PID 1. (Optional U-Boot integration for SBC hardware is out of scope for `0.1.0-alpha`.)
   - **Secure Boot Considerations:** Kernel and bootloader binaries are structured so PE/COFF EFI stubs can be signed in later releases (`sbsigntool` / MOK keys) without changing the partition layout.

2. **Kernel & API Layer (Phase 2 & Phase 4)**
   - Upstream Linux LTS kernel built with architecture-specific configs (`configs/kernel/x86_64.config.template`, `configs/kernel/aarch64.config.template`).
   - Linux API headers installed prior to glibc compilation.
   - Default root filesystem: `ext4`, EFI System Partition: `vfat` (FAT32).

3. **Core Userland & Toolchain (Phase 2–4)**
   - GNU Binutils, GCC, GNU C Library (`glibc`), GNU Coreutils, Bash, Make, `sed`, `gawk`, `grep`, `tar`, `xz`.
   - Separate cross-toolchain targets: `x86_64-jinux-linux-gnu` and `aarch64-jinux-linux-gnu`.

4. **System Management Layer (Phase 5)**
   - `systemd` (init, `journald`, `resolved`, `networkd`, `udevd`).
   - `util-linux`, `procps-ng`, `shadow`, `e2fsprogs`, `kmod`, `iproute2`, `nftables`, `OpenSSH`.

5. **Package Management & Utilities (Phase 6–7)**
   - **JPM (`.jpk`):** Signed archive format with mandatory SHA-256 verification, dependency graph checks, conflict detection, and rollback staging.
   - **Jinux CLI Utilities:** `jinfo`, `jsetup`, `jservice`, `jupdate`, `jdoctor`, `jlogs`, `jusers`, `jnetwork`.

6. **Build Orchestration (`JBuild`)**
   - Written in Python 3.10+ (standard library only) so orchestration runs identically on Ubuntu x86_64 and ARM64 hosts without installing external Python packages.
   - Executes modular, architecture-aware Bash recipes under `build/`.

## Design Principles

- **Minimal:** No graphical stack, display server, or bloat in `0.1.0-alpha`.
- **Reproducible:** Fixed `LC_ALL=POSIX`, `TZ=UTC`, `SOURCE_DATE_EPOCH`, and explicit target JSON config snapshots.
- **Least Privilege:** Non-root build workspace by default; untrusted source builds never execute as UID 0.
- **FHS Compliant:** Follows the Filesystem Hierarchy Standard (`/usr`-merged layout compatible with modern LFS + systemd).

## Current Phase Scope

This document describes the complete target architecture. As of **Phase 1**, only the repository structure, configuration schemas, `JBuild` foundation (`init`, `configure`, `doctor`, `status`), host verification scripts, JPM spec validator, and documentation are implemented.
