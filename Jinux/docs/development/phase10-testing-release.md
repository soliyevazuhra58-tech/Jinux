# Phase 10 — Testing & Release (`Jinux 0.1.0-alpha`)

Phase 10 completes all planned repository tooling, automated security auditing, QEMU UEFI boot test harnessing, architecture isolation checks, and release manifest generation for **Jinux Linux Distribution `0.1.0-alpha`**.

## Components Added

- **`tests/qemu-boot-test.sh`** — Dry-run-default QEMU UEFI boot smoke-test runner for `x86_64` (`q35` + `OVMF_CODE.fd`) and `aarch64` (`virt` + `AAVMF_CODE.fd` / `QEMU_EFI.fd`). Checks emulator binary, firmware, and `.img` file; refuses `--execute` with exit code `2` when prerequisites are missing.
- **`tests/security-audit.py`** — Automated Python stdlib audit verifying hardened OpenSSH defaults, `sshd.service` disabled by default preset, zero hardcoded secrets/passwords, strict Bash error-handling headers, zero world-writable files, strict `UNPINNED` SHA-256 policy (no all-zero placeholders), and dual-architecture isolation.
- **`scripts/release-manifest.py`** — Deterministic SHA-256 source manifest generator (`releases/jinux-0.1.0-alpha-manifest.json` with `--write`) including honest `artifacts` status for unbuilt `.img` binaries.
- **`jbuild test`** (`jbuild/src/testing.py`) — Orchestrates `--suite all|unit|security|arch|qemu`, `--arch all|x86_64|aarch64`, `--json`, and `--execute`. All planned JBuild commands are now implemented.
- **`releases/RELEASE_NOTES-0.1.0-alpha.md`** — Honest release notes distinguishing implemented source infrastructure from pending off-host compilation and QEMU boot verification.

## Off-Host Execution Checklist (Full Release Build)

On a prepared Ubuntu/Debian x86_64 or ARM64 Linux host with all LFS host packages installed:

1. Verify upstream tarballs via GPG and pin real SHA-256 digests in `build/common/*-sources.json` and `packages/**/*.json`.
2. Build Phases 2–5 sequentially for each target architecture (`x86_64` and `aarch64`).
3. Build signed `.jpk` packages via `packages/build-package.sh` and generate a signed JPM repository index.
4. Assemble bootable images with `jbuild image --arch <arch> --execute`.
5. Run real QEMU UEFI boot verification:
   ```bash
   ./tests/qemu-boot-test.sh --arch x86_64 --execute
   ./tests/qemu-boot-test.sh --arch aarch64 --execute
   ```
6. Regenerate the final release manifest and verify `.sha256` files before tagging `v0.1.0-alpha`.
