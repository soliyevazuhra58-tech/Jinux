# Phase 4: Jinux Base System & Linux Kernel

Phase 4 establishes the merged-`/usr` Filesystem Hierarchy Standard (FHS) layout, virtual kernel filesystem boundary, Linux `6.10.5` kernel compilation recipe (`x86_64` `bzImage` and `arm64` `Image`), native hardened toolchain pass, core GNU/Linux base userland, and rootfs verification gate.

## Pipeline Steps

| Step | Script | LFS Reference | Execution Boundary |
| :--- | :--- | :--- | :--- |
| `01-fhs-layout` | `build/common/base-system/01-fhs-layout.sh` | Ch. 7.5–7.6 | Non-root (writes inside `$JINUX_SYSROOT`) |
| `02-prepare-chroot` | `build/common/base-system/02-prepare-chroot.sh` | Ch. 7.3 | Dry-run default; `--apply` requires root strictly for virtual FS mounts |
| `02b-teardown-chroot` | `build/common/base-system/02b-teardown-chroot.sh` | Cleanup | Unmounts `/run`, `/sys`, `/proc`, `/dev/pts`, `/dev` in reverse order |
| `03-kernel` | `build/common/base-system/03-kernel.sh` | Ch. 10.3 | Non-root; merges `configs/kernel/<arch>.config.template` + `olddefconfig` |
| `04-core-glibc-toolchain` | `build/common/base-system/04-core-glibc-toolchain.sh` | Ch. 8.5–8.29 | Must run inside Jinux chroot (`ID="jinux"` guard) |
| `05-core-userland` | `build/common/base-system/05-core-userland.sh` | Ch. 8 | Must run inside Jinux chroot (`bash`, `coreutils`, `make`, `util-linux`, `e2fsprogs`, `kmod`, `procps-ng`, `shadow`) |
| `06-base-verify` | `build/common/base-system/06-base-verify.sh` | Jinux Gate | Validates FHS symlinks, `os-release`, `fstab`, kernel image, config, and modules |

## Commands

```bash
cd Jinux
./jbuild/jbuild build base --arch x86_64 --dry-run
./jbuild/jbuild build base --arch aarch64 --dry-run
./jbuild/jbuild build kernel --arch x86_64 --dry-run
./jbuild/jbuild build kernel --arch aarch64 --json
./jbuild/jbuild build base --arch x86_64 --execute   # gated; exits 2 until prereqs pass
```

## Security Boundaries

- Chroot mounts (`02-prepare-chroot.sh`) default to `--dry-run` and never touch host `/`.
- Native Ch. 8 scripts (`04-core-glibc-toolchain.sh`, `05-core-userland.sh`) verify `/etc/os-release` contains `ID="jinux"` so they cannot accidentally install into a host Linux system.
- Kernel builds merge architecture-specific hardening fragments (`CONFIG_STRICT_KERNEL_RWX`, `CONFIG_STACKPROTECTOR_STRONG`, `CONFIG_RANDOMIZE_BASE`, `CONFIG_HARDENED_USERCOPY`, `CONFIG_INIT_ON_ALLOC_DEFAULT_ON`, `CONFIG_NF_TABLES`).

## Current Verification Status

All 45 Bash scripts pass `bash -n` and Python unit tests pass. Actual kernel and base userland compilation require completed Phase 2 + Phase 3 stamps, full host tools (`bison`, `gawk`, `m4`, `patch`, `makeinfo`, `xz`, plus `flex`/`bc`/`openssl` for kernel), `/bin/sh -> bash`, pinned SHA-256 digests in `base-system-sources.json`, and verified source tarballs.
