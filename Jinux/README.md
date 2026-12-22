# Jinux Linux Distribution

**Jinux** is an independent, minimal, CLI-first Linux distribution built from source using [Linux From Scratch (LFS)](https://www.linuxfromscratch.org/lfs/) methodology, targeting both **x86_64** and **ARM64 (AArch64)** architectures.

- **Version:** `0.1.0-alpha`
- **Current Phase:** ARM64 bootstrap rootfs integration — source-build workflow added; first successful CI build and PRoot install are pending
- **Interface:** Command-line / Terminal only (no graphical desktop environment)
- **Default Filesystem:** `ext4`
- **Init System:** `systemd` planned for bootable installs; PRoot sessions use an interactive shell
- **Package Manager:** `JPM` (`.jpk` v1 engine approved in Phase 6)

---

## Implementation Status

Jinux is developed incrementally. The repository contains architecture documentation, the JPM engine, utilities, package recipes, and test/release tooling. The original LFS compilation pipeline is not complete: the referenced `build/` scripts and source manifests are absent from the current tree. An independent ARM64 bootstrap rootfs workflow has been added using Buildroot as a source-build orchestrator; it still needs a successful CI build and on-device PRoot validation.

| Phase | Milestone | Status |
| :--- | :--- | :--- |
| 1 | Project Foundation (structure, docs, arch configs, `jbuild` core, host check, specs, tests) | Implemented |
| 2 | Cross Toolchain (LFS 12.2 Ch. 5) | Design documented; build scripts/manifests missing |
| 3 | Temporary System (LFS 12.2 Ch. 6) | Design documented; build scripts/manifests missing |
| 4 | Jinux Base System (FHS, kernel, core userland) | Design documented; build scripts/manifests missing |
| 5 | System Initialization (`systemd`, networking, SSH, GRUB) | Configurations documented; not built or boot-tested |
| 6 | JPM Engine (`.jpk` archive builder, Ed25519 signing/verify, SQLite DB, repo sync, dependency resolver, rollback) | Approved |
| 7 | Jinux Utilities (`jinfo`, `jsetup`, `jservice`, `jupdate`, `jdoctor`, `jlogs`, `jusers`, `jnetwork`) | Approved |
| 8 | Software Ecosystem (12 curated base/dev/net/server recipes, validator, strict `.jpk` builder) | Approved |
| 9 | Bootable Images (GPT UEFI `x86_64`/`aarch64`) | Design and installer code present; image build not validated |
| 10 | Testing & Release (tests, QEMU harness, security audit) | Tooling present; real build and boot remain unverified |

---

## Architecture Goals

- **Independent:** The runtime rootfs is assembled from upstream source-built packages; it does not inherit an Ubuntu, Debian, Alpine, or Arch rootfs. Buildroot is used only as a bootstrap build system and is not shipped inside Jinux.
- **Multi-Architecture:** Separate toolchain triples, kernel templates, and bootloader paths for `x86_64` and `aarch64` while sharing orchestration and recipes.
- **Secure by Default:** Non-root build enforcement, mandatory SHA-256 checksum verification, planned detached cryptographic signatures for `.jpk` packages, compiler hardening flags, and default-deny `nftables` templates.
- **Reproducible:** `SOURCE_DATE_EPOCH`, `LC_ALL=POSIX`, and explicit target config snapshots (`jbuild-config.json`).

---

## Repository Structure

```text
Jinux/
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── SECURITY.md
├── VERSION
├── docs/
│   ├── architecture/      # System & multi-arch design docs
│   ├── installation/      # Build host, Termux and PRoot guides
│   ├── development/       # Roadmap & engineering workflow
│   └── packages/          # JPM specification overview
├── build/
│   ├── common/            # Shared versions, hardening flags, env setup
│   ├── x86_64/            # x86_64 target configuration
│   └── aarch64/           # ARM64 target configuration
├── configs/
│   ├── kernel/            # Kernel config templates (x86_64, aarch64)
│   ├── systemd/           # systemd defaults (journald, resolved)
│   └── networking/        # systemd-networkd & nftables templates
├── packages/
│   ├── base/
│   ├── development/
│   ├── networking/
│   └── server/
├── jbuild/
│   ├── jbuild             # Executable CLI entrypoint
│   ├── pyproject.toml
│   ├── src/               # Python stdlib orchestration tool (Phase 1)
│   └── tests/             # Unit tests for JBuild
├── jpm/
│   ├── src/               # Manifest validation module (Phase 1)
│   ├── specs/             # .jpk spec & repository JSON Schema
│   ├── repository/        # Placeholder layout for future repo index
│   └── tests/             # Unit tests for JPM spec validation
├── init/                  # Planned Phase 5 init & boot assets
├── scripts/               # Executable Bash helper scripts & host check
│   └── lib/               # Shared strict Bash library
├── installer/             # Planned Phase 9 target installer
├── tests/                 # Top-level Phase 1 test runner
├── rootfs/                # Planned Phase 4 root filesystem staging
└── releases/              # Planned Phase 10 verified release artifacts
```

---

## Quick Start (Phase 1)

Requires **Python 3.10+** and **GNU Bash 5.0+**. Run as a **non-root** user.

```bash
cd Jinux

# 1. Inspect your host build environment (LFS tool checks + disk/RAM/user safety)
./jbuild/jbuild doctor
./scripts/check-host.sh

# 2. Initialize local build workspace metadata (non-destructive)
./jbuild/jbuild init

# 3. Generate and validate a reproducible target configuration
./jbuild/jbuild configure --arch x86_64 --dry-run
./jbuild/jbuild configure --arch aarch64 --dry-run

# 4. Run the full Phase 1 test suite (unit tests + Bash syntax checks)
./tests/run_tests.sh
```

See:
- [`docs/installation/ubuntu-host.md`](docs/installation/ubuntu-host.md) for preparing an Ubuntu/Debian build host.
- [`docs/installation/termux-arm64.md`](docs/installation/termux-arm64.md) for ARM64 Android/Termux development notes and limitations.
- [`docs/architecture/overview.md`](docs/architecture/overview.md) for full system design.
