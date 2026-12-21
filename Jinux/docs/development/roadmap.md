# Jinux Development Roadmap

Follow these phases strictly in order. Do not advance until the current phase passes its verification tests and receives approval.

## Phase 1: Project Foundation (Implemented)
- [x] Full repository structure and governance docs (`README.md`, `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `VERSION`)
- [x] Architecture, multi-arch, Ubuntu host, Termux ARM64, and JPM design documentation
- [x] Target configurations (`build/x86_64/arch.conf`, `build/aarch64/arch.conf`) and shared config (`build/common/`)
- [x] Kernel, `systemd`, and `nftables` configuration templates
- [x] Python stdlib `JBuild` foundation (`init`, `configure`, `doctor`, `status`)
- [x] Bash helper library (`scripts/lib/common.sh`), host checker (`scripts/check-host.sh`), workspace setup, and safe downloader skeleton
- [x] JPM `.jpk` specification, repository JSON Schema, and manifest validator module
- [x] Automated test suite (`tests/run_tests.sh`)

## Phase 2: Cross Toolchain (Scripts & Orchestrator Implemented — Compile Requires Full Host)
- [x] LFS 12.2 Ch. 5 source manifest (`build/common/toolchain-sources.json`) with strict SHA-256 pinning policy
- [x] Shared toolchain helper library (`build/common/toolchain/lib.sh`) with stamp tracking and SHA-256 verification
- [x] Real executable scripts for Binutils Pass 1, GCC Pass 1 (with GMP/MPFR/MPC + `limits.h`), Linux API headers, `glibc` (with `readelf` link check), and `libstdc++`
- [x] Target entry runners (`build/x86_64/toolchain.sh`, `build/aarch64/toolchain.sh`)
- [x] `jbuild toolchain plan|verify-env|build` and `jbuild clean` commands with strict pre-flight gating
- [x] Phase 2 documentation (`docs/development/phase2-cross-toolchain.md`) and unit tests
- [ ] Pin verified upstream SHA-256 digests after GPG verification on a connected Linux host
- [ ] Execute full cross-toolchain compilation for `x86_64` and `aarch64` on a complete Ubuntu/Debian host

## Phase 3: Temporary System (Scripts & Orchestrator Implemented — Requires Phase 2 Compile)
- [x] LFS 12.2 Ch. 6 source manifest (`build/common/temp-system-sources.json`) with strict SHA-256 policy
- [x] Shared helper enforcing Phase 2 completion stamps (`build/common/temp-system/lib.sh`)
- [x] All 17 cross-build scripts (`01-m4.sh` through `17-gcc-pass2.sh`) plus `x86_64` / `aarch64` entry runners
- [x] `jbuild temp-system plan|verify-env|build` CLI orchestration with strict pre-flight gating
- [x] Phase 3 documentation (`docs/development/phase3-temp-system.md`) and unit tests
- [ ] Execute Phase 2 + Phase 3 compilation on a prepared Ubuntu/Debian host with pinned SHA-256 digests

## Phase 4: Jinux Base System (Scripts & Orchestrator Implemented — Requires Phase 3 Compile)
- [x] Phase 4 source manifest (`build/common/base-system-sources.json`) with strict SHA-256 policy
- [x] Merged-`/usr` FHS & Jinux `/etc` identity generator (`01-fhs-layout.sh`)
- [x] Dry-run-default virtual kernel FS mount/teardown scripts (`02-prepare-chroot.sh`, `02b-teardown-chroot.sh`)
- [x] Linux `6.10.5` kernel build recipe merging `configs/kernel/<arch>.config.template` (`03-kernel.sh`)
- [x] Ch. 8 native hardened toolchain & core userland scripts with `ID="jinux"` chroot guard (`04`, `05`)
- [x] Honest rootfs verification script (`06-base-verify.sh`) and `x86_64`/`aarch64` runners
- [x] `jbuild build base` and `jbuild build kernel` CLI orchestration with strict pre-flight gating
- [x] Phase 4 documentation (`docs/development/phase4-base-system.md`) and unit tests
- [ ] Compile kernel and base rootfs on a full host after Phase 2 & Phase 3 stamps complete

## Phase 5: System Initialization (Scripts & Orchestrator Implemented — Requires Phase 4 Compile)
- [x] Phase 5 source manifest (`build/common/system-init-sources.json`) with strict SHA-256 policy
- [x] `systemd` default preset (`init/systemd/90-jinux-default.preset`), hardened `init/ssh/sshd_config`, and UEFI GRUB templates (`init/grub/grub-{x86_64,aarch64}.cfg.template`)
- [x] Chroot-guarded build scripts (`01-systemd.sh` through `05-bootloader-grub.sh`), verification script (`06-system-verify.sh`), and `x86_64`/`aarch64` runners
- [x] `jbuild build system` CLI orchestration with strict Phase 2/3/4 stamp and checksum gating
- [x] Phase 5 documentation (`docs/development/phase5-system-init.md`) and unit tests
- [ ] Pin verified SHA-256 digests and execute inside Jinux chroot after Phases 2–4 complete

## Phase 6: JPM Package Manager (Implemented)
- [x] Deterministic `.jpk` archive builder & hardened verify-before-extract unpacker (`jpm/src/archive.py`)
- [x] Real OpenSSL Ed25519 keygen, signing, and verification (`jpm/src/crypto.py`)
- [x] SQLite package database, file ownership table, repo metadata store, and transaction log (`jpm/src/database.py`)
- [x] Version comparison, topological dependency resolver, cycle detection, and bidirectional conflict checker (`jpm/src/version.py`, `jpm/src/resolver.py`)
- [x] Atomic transaction engine with backup snapshots and rollback (`jpm/src/engine.py`)
- [x] Executable CLI `jpm/jpm` supporting `init`, `status`, `keygen`, `build`, `verify`, `repo-index`, `update`, `upgrade`, `install`, `remove`, `search`, `info`, `list`, `clean`, `history`, `rollback`
- [x] Phase 6 documentation (`docs/development/phase6-jpm.md`) and end-to-end engine unit tests (`jpm/tests/test_jpm_engine.py`)

## Phase 7: Jinux System Utilities (Implemented)
- [x] Shared safe CLI helper library (`utilities/lib/common.py`) with strict regex validators and list-arg execution
- [x] Original CLI utilities: `jinfo`, `jsetup`, `jservice`, `jupdate`, `jdoctor`, `jlogs`, `jusers`, `jnetwork`
- [x] Consistent `--json` output, dry-run defaults for mutating operations, and zero hardcoded credentials
- [x] Phase 7 documentation (`docs/development/phase7-utilities.md`) and unit tests (`utilities/tests/test_utilities.py`)

## Phase 8: Software Ecosystem (Recipes & Validator Implemented — Compile Requires Full Host)
- [x] Canonical catalog (`packages/catalog.json`) with 12 BLFS 12.2-aligned recipes across `base`, `development`, `networking`, and `server`
- [x] Recipe & dependency-cycle validator (`packages/validate_recipes.py`) and strict non-root `.jpk` pre-flight builder (`packages/build-package.sh`)
- [x] Phase 8 documentation (`docs/development/phase8-ecosystem.md`) and catalog unit tests (`packages/tests/test_recipes.py`)
- [ ] Pin verified upstream SHA-256 digests and compile signed `.jpk` packages on a connected Linux host

## Phase 9: Bootable Images (Approved — Assembly Requires Full Host)
- [x] GPT UEFI disk image builder (`build/common/image/make-uefi-image.sh`) and target runners (`build/{x86_64,aarch64}/image.sh`)
- [x] Safe CLI target installer (`installer/jinux-install.sh`) with dry-run default and active-root protection
- [x] `jbuild image` CLI orchestration with Phase 2–5 stamp & host tool gating (`jbuild/src/image.py`)
- [x] Phase 9 documentation (`docs/development/phase9-images.md`) and unit tests (`jbuild/tests/test_image.py`)
- [ ] Assemble real `.img` artifacts & `.sha256` checksums on a host with completed Phase 2–5 outputs and loop-mount support

## Phase 10: Testing & Release (Implemented — Off-Host QEMU Boot Pending)
- [x] QEMU UEFI boot smoke-test harness (`tests/qemu-boot-test.sh`) with honest prerequisite gating
- [x] Automated security & repository hygiene audit (`tests/security-audit.py`)
- [x] Deterministic SHA-256 source release manifest generator (`scripts/release-manifest.py`)
- [x] `jbuild test` CLI orchestration (`jbuild/src/testing.py`) completing all planned JBuild commands
- [x] Release documentation (`docs/development/phase10-testing-release.md`, `releases/RELEASE_NOTES-0.1.0-alpha.md`) and tests (`jbuild/tests/test_release_phase10.py`)
- [ ] Execute live QEMU UEFI boot tests for `x86_64` and `aarch64` once compiled `.img` binaries exist

