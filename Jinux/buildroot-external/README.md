# Jinux ARM64 bootstrap rootfs

This Buildroot external tree produces a Jinux-branded AArch64 userland from upstream source packages. It does **not** unpack or inherit an Ubuntu, Debian, Alpine, or other distribution root filesystem. Buildroot is the build system/toolchain orchestrator; it is not included as a runtime distribution.

This is an initial bootstrap image. It is not yet the final completion of the repository's planned hand-maintained LFS Phase 2–5 pipeline. The generated rootfs must pass the release smoke tests before publication.

## Build

From the repository root on a supported Linux build host:

```bash
wget https://buildroot.org/downloads/buildroot-2026.11.tar.xz
tar -xf buildroot-2026.11.tar.xz
make -C buildroot-2026.11 BR2_EXTERNAL="$PWD/Jinux/buildroot-external" O="$PWD/out-jinux" jinux_aarch64_defconfig
make -C buildroot-2026.11 O="$PWD/out-jinux" -j2
```

The CI workflow performs the build and then adds Jinux's own `jpm` and system utilities, fixes ownership, creates a deterministic rootfs archive, and writes its SHA-256 file.

## Runtime scope

This image targets Termux/PRoot on ARM64. PRoot uses the Android host kernel; it cannot boot a separate Jinux kernel or run systemd as PID 1. The rootfs therefore uses an interactive Bash session and user-space tools.
