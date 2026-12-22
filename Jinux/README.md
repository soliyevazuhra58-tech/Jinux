# Jinux Linux Distribution

**Jinux** is an independent, minimal, CLI-first Linux distribution built from source using [Linux From Scratch (LFS)](https://www.linuxfromscratch.org/lfs/) methodology, targeting both **x86_64** and **ARM64 (AArch64)** architectures.

- **Version:** `0.1.0-alpha`
- **Current Phase:** Phase 10 — Testing & Release (`jbuild test`, security audit, QEMU harness, `0.1.0-alpha` release notes & manifest)
- **Interface:** Command-line / Terminal only (no graphical desktop environment)
- **Default Filesystem:** `ext4`
- **Init System:** `systemd` planned for bootable installs; PRoot sessions use an interactive shell
- **Package Manager:** `JPM` (`.jpk` v1 engine approved in Phase 6)

---

## Implementation Status

Jinux is developed incrementally. All 10 phases of repository architecture, scripts, package manager, utilities, recipes, image builders, and test/release tooling are implemented; real off-host compilation and live QEMU booting are explicitly tracked as pending.

| Phase | Milestone | Status |
| :--- | :--- | :--- |
| 1 | Project Foundation (structure, docs, arch configs, `jbuild` core, host check, specs, tests) | Implemented |
| 2 | Cross Toolchain (LFS 12.2 Ch. 5 scripts, source manifest, `jbuild toolchain`, `jbuild clean`) | Approved (Scripts Ready) |
| 3 | Temporary System (17 LFS 12.2 Ch. 6 cross-build scripts, manifest, `jbuild temp-system`) | Approved (Scripts Ready) |
| 4 | Jinux Base System (FHS layout, chroot prep/teardown, kernel 6.10.5, Ch. 8 recipes, `jbuild build base|kernel`) | Approved (Scripts Ready) |
| 5 | System Initialization (`systemd`, `iproute2`, `nftables`, hardened OpenSSH, GRUB UEFI, `jbuild build system`) | Approved (Scripts Ready) |
| 6 | JPM Engine (`.jpk` archive builder, Ed25519 signing/verify, SQLite DB, repo sync, dependency resolver, rollback) | Approved |
| 7 | Jinux Utilities (`jinfo`, `jsetup`, `jservice`, `jupdate`, `jdoctor`, `jlogs`, `jusers`, `jnetwork`) | Approved |
| 8 | Software Ecosystem (12 curated base/dev/net/server recipes, validator, strict `.jpk` builder) | Approved |
| 9 | Bootable Images (GPT UEFI `x86_64`/`aarch64` image scripts, safe CLI installer, `jbuild image`) | Approved (Scripts Ready) |
| 10 | Testing & Release (`jbuild test`, QEMU harness, security audit, release manifest, `0.1.0-alpha` notes) | Implemented (Pending Off-Host Boot) |

---

## Architecture Goals

- **Independent:** Built from verified upstream source tarballs rather than remastering Ubuntu, Debian, or Arch.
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
