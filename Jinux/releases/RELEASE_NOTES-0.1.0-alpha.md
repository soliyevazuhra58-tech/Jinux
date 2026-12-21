# Jinux Linux Distribution — `0.1.0-alpha` Release Notes

- **Version:** `0.1.0-alpha`
- **Status:** Source infrastructure complete across Phases 1–10 (off-host LFS compilation & QEMU boot pending)
- **Target Architectures:** `x86_64`, `aarch64` (ARM64)
- **Interface:** CLI / Terminal only (no graphical desktop environment)

## Implemented in Repository (`0.1.0-alpha`)

1. **Foundation & Multi-Arch Build System (`JBuild`):** Full repository layout, isolated `x86_64` / `aarch64` configurations, host diagnostics (`jbuild doctor`), reproducible settings, and complete CLI (`init`, `configure`, `doctor`, `status`, `toolchain`, `temp-system`, `build base|kernel|system`, `image`, `clean`, `test`).
2. **LFS 12.2 Build Pipelines (Phases 2–5):** Cross toolchain scripts (5 steps), temporary system scripts (17 steps), base system & Linux `6.10.5` kernel scripts, `systemd` presets, `nftables` defaults, hardened OpenSSH (`PermitRootLogin no`, `PasswordAuthentication no`, disabled by default), and UEFI GRUB templates.
3. **Jinux Package Manager (`JPM`):** Python stdlib + OpenSSL Ed25519 engine with deterministic `.jpk` archives, verify-before-extract unpacker, SQLite WAL database, topological dependency solver, bidirectional conflict checks, signed repo sync, and atomic backup/rollback across 16 CLI subcommands.
4. **Jinux System Utilities:** `jinfo`, `jsetup`, `jservice`, `jupdate`, `jdoctor`, `jlogs`, `jusers`, and `jnetwork` with shared safe execution helpers and consistent `--json` support.
5. **Software Ecosystem:** 12 curated BLFS 12.2-aligned recipes across `base`, `development`, `networking`, and `server` with cycle-free dependency validation and strict pre-flight `.jpk` build checks.
6. **Bootable Image & Installer Scripts:** GPT UEFI image builder (`512 MiB` FAT32 ESP + `ext4` root) for both architectures and guarded CLI target installer (`installer/jinux-install.sh`).
7. **Verification & Security Tooling:** Unified test suite (`tests/run_tests.sh`), automated security audit (`tests/security-audit.py`), QEMU UEFI boot harness (`tests/qemu-boot-test.sh`), and deterministic SHA-256 source manifest generator (`scripts/release-manifest.py`).

## Explicitly Pending (Not Claimed Completed)

- Upstream tarball GPG verification & SHA-256 pinning (currently marked `UNPINNED` under strict policy; zero fabricated digests).
- Compilation of GCC/Binutils/glibc/Linux kernel/systemd and signed `.jpk` binary packages on a full LFS-ready Linux build host.
- Assembly of `releases/x86_64/jinux-0.1.0-alpha-x86_64.img` and `releases/aarch64/jinux-0.1.0-alpha-aarch64.img`.
- Live QEMU UEFI boot execution (requires QEMU binaries, OVMF/AAVMF firmware, and compiled disk images).
