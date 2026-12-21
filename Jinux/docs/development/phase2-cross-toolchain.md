# Phase 2: Cross Toolchain (LFS 12.2 Chapter 5)

Phase 2 builds an isolated host-to-target cross-toolchain under `build/work/<arch>/toolchain/` and initializes the target sysroot under `rootfs/staging/<arch>/`. Host glibc and system libraries are strictly isolated from target outputs.

## Pipeline Order

| Step | Script | LFS Reference | Purpose |
| :--- | :--- | :--- | :--- |
| 1 | `build/common/toolchain/01-binutils-pass1.sh` | Ch. 5.2 | Build cross-assembler and cross-linker targeting `$JINUX_TGT` |
| 2 | `build/common/toolchain/02-gcc-pass1.sh` | Ch. 5.3 | Build bare static C/C++ cross-compiler (`mpfr`, `gmp`, `mpc` in-tree) + rebuilt `limits.h` |
| 3 | `build/common/toolchain/03-linux-headers.sh` | Ch. 5.4 | Install sanitized Linux kernel API headers into `$JINUX_SYSROOT/usr/include` |
| 4 | `build/common/toolchain/04-glibc.sh` | Ch. 5.5 | Build target `glibc`, configure dynamic linker symlinks, patch `ldd`, run `readelf` link check |
| 5 | `build/common/toolchain/05-libstdc++.sh` | Ch. 5.6 | Build target `libstdc++` from GCC source tree |

Entry scripts:
- `build/x86_64/toolchain.sh` → `x86_64-jinux-linux-gnu`
- `build/aarch64/toolchain.sh` → `aarch64-jinux-linux-gnu`

## Architecture Differences

| Setting | `x86_64` | `aarch64` |
| :--- | :--- | :--- |
| `TARGET_TRIPLET` | `x86_64-jinux-linux-gnu` | `aarch64-jinux-linux-gnu` |
| `KERNEL_ARCH` | `x86_64` | `arm64` |
| GCC libdir tweak | `t-linux64`: `m64=/lib` | `t-aarch64-linux`: `lp64=/lib` |
| Dynamic linker | `/lib/ld-linux-x86-64.so.2` (`lib64` compat symlink) | `/lib/ld-linux-aarch64.so.1` |

## Strict Verification Gate (No Fake Builds)

`jbuild toolchain build --execute` refuses to compile unless **all** of the following pass:
1. Running as a non-root user (`euid != 0`).
2. All 20 required LFS host tools are installed.
3. `/bin/sh` resolves to `bash`.
4. Every package in `build/common/toolchain-sources.json` has a **real pinned 64-char SHA-256 digest** (replacing `UNPINNED` after verifying upstream `.sig` / `.sign` signatures on a connected host).
5. All 7 source tarballs are present under `build/work/<arch>/sources/`.

## Commands

```bash
# Inspect execution plan and blockers for each target
./jbuild/jbuild toolchain plan --arch x86_64
./jbuild/jbuild toolchain plan --arch aarch64

# Strict gate check (exits 2 when prerequisites/checksums/tarballs are missing)
./jbuild/jbuild toolchain verify-env --arch x86_64

# Dry-run build plan (safe everywhere)
./jbuild/jbuild toolchain build --arch x86_64

# Execute real compilation on a prepared Ubuntu/Debian host once checksums are pinned
./jbuild/jbuild toolchain build --arch x86_64 --execute

# Clean temporary build objects, stamps, and logs (never removes sources/)
./jbuild/jbuild clean --arch x86_64 --dry-run
```

## Current Verification Status

All Phase 2 Bash scripts pass `bash -n` syntax validation and Python planner/gate logic passes unit tests. Full binary compilation of Binutils, GCC, Linux headers, glibc, and libstdc++ has **not** yet been executed inside the sandbox container because `bison`, `gawk`, `m4`, `patch`, `makeinfo`, `xz`, `/bin/sh -> bash`, pinned upstream checksums, and source tarballs are absent.
