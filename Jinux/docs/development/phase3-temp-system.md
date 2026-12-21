# Phase 3: Temporary System (LFS 12.2 Chapter 6)

Phase 3 cross-compiles the **17 essential temporary GNU/userland tools** into `$JINUX_SYSROOT` using the isolated cross-toolchain produced in Phase 2. These tools provide the self-contained build environment needed for Phase 4 (`chroot` / native base system compilation).

## Build Order

| Step | Package | LFS Ref | Notable Cross-Build Handling |
| :--- | :--- | :--- | :--- |
| 01 | `m4` | Ch. 6.2 | Standard autotools cross-build |
| 02 | `ncurses` | Ch. 6.3 | Builds host `tic` first, then `libncursesw.so` + `libncurses.so` symlink |
| 03 | `bash` | Ch. 6.4 | `--without-bash-malloc`, creates `$JINUX_SYSROOT/bin/sh -> bash` |
| 04 | `coreutils` | Ch. 6.5 | Installs `hostname`, moves `chroot` and man page to section 8 |
| 05 | `diffutils` | Ch. 6.6 | Standard autotools cross-build |
| 06 | `file` | Ch. 6.7 | Builds host magic compiler first, then cross-compiles, strips `.la` |
| 07 | `findutils` | Ch. 6.8 | Configures `--localstatedir=/var/lib/locate` |
| 08 | `gawk` | Ch. 6.9 | Disables `extras/` build for cross environment |
| 09 | `grep` | Ch. 6.10 | Standard autotools cross-build |
| 10 | `gzip` | Ch. 6.11 | Standard autotools cross-build |
| 11 | `make` | Ch. 6.12 | Built with `--without-guile` |
| 12 | `patch` | Ch. 6.13 | Standard autotools cross-build |
| 13 | `sed` | Ch. 6.14 | Standard autotools cross-build |
| 14 | `tar` | Ch. 6.15 | Standard autotools cross-build |
| 15 | `xz` | Ch. 6.16 | `--disable-static`, removes `liblzma.la` |
| 16 | `binutils` (Pass 2) | Ch. 6.17 | Shared target Binutils; patches `ltmain.sh`; strips static `.a`/`.la` |
| 17 | `gcc` (Pass 2) | Ch. 6.18 | Bundles `mpfr`/`gmp`/`mpc`; applies `t-linux64` vs `t-aarch64-linux` fix; symlinks `cc -> gcc` |

Entry scripts:
- `build/x86_64/temp-system.sh`
- `build/aarch64/temp-system.sh`

## Strict Pre-Flight Gates

`jbuild temp-system build --execute` refuses to compile unless:
1. All **5 Phase 2 stamps** (`01-binutils-pass1.done` through `05-libstdc++.done`) exist under `build/work/<arch>/stamps/`.
2. Running as a non-root user (`euid != 0`).
3. All 20 required LFS host tools are installed and `/bin/sh` resolves to `bash`.
4. Every entry in `build/common/temp-system-sources.json` has a verified 64-character SHA-256 digest (not `UNPINNED`).
5. All 20 source tarballs are present in `build/work/<arch>/sources/`.

## Commands

```bash
cd Jinux
./jbuild/jbuild temp-system plan --arch x86_64
./jbuild/jbuild temp-system plan --arch aarch64
./jbuild/jbuild temp-system verify-env --arch x86_64
./jbuild/jbuild temp-system build --arch x86_64              # dry-run
./jbuild/jbuild temp-system build --arch x86_64 --execute    # gated real build
```

## Current Verification Status

All 20 Phase 3 Bash scripts pass `bash -n` syntax validation and Python planner/gate tests pass. Binary cross-compilation has **not** yet executed in this sandbox because Phase 2 stamps, missing host tools (`bison`, `gawk`, `m4`, `patch`, `makeinfo`, `xz`), `/bin/sh -> bash`, pinned SHA-256 digests, and source tarballs are absent.
