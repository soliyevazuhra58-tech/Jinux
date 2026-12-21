# Multi-Architecture Strategy (`x86_64` & `aarch64`)

Jinux maintains **one shared orchestration layer** (`jbuild/`, `build/common/`) and **strictly isolated target configurations** (`build/x86_64/`, `build/aarch64/`).

## Target Comparison

| Property | `x86_64` | `aarch64` (ARM64) |
| :--- | :--- | :--- |
| LFS/GNU Target Triplet | `x86_64-jinux-linux-gnu` | `aarch64-jinux-linux-gnu` |
| Kernel `ARCH` | `x86_64` | `arm64` |
| Kernel Image Output | `arch/x86/boot/bzImage` | `arch/arm64/boot/Image` |
| Standard ABI / Lib Dir | SysV AMD64 (`lib64` → `usr/lib`) | AAPCS64 (`lib` / `usr/lib`) |
| Default Bootloader | GRUB 2 (`x86_64-efi`) | GRUB 2 (`arm64-efi`) |
| Default CPU Baseline | `x86-64` (SSE2 baseline, portable) | `armv8-a` (portable 64-bit ARM) |
| QEMU Verification Machine | `qemu-system-x86_64` (`q35`, OVMF) | `qemu-system-aarch64` (`virt`, AAVMF) |
| JPM Package Suffix | `-x86_64.jpk` | `-aarch64.jpk` |

## Cross-Compilation vs Native Compilation

- **Cross-Build (e.g., `x86_64` host → `aarch64` target):**
  - Requires a host-to-target cross-toolchain in `$JINUX_TOOLS`.
  - Phase 2 builds Binutils pass 1, GCC pass 1, Linux headers, `glibc`, and `libstdc++` using `JINUX_TGT=aarch64-jinux-linux-gnu`.
  - Native target-host execution tests require QEMU user-mode or system-mode emulation.
- **Native Build (e.g., `x86_64` host → `x86_64` target, or `aarch64` host → `aarch64` target):**
  - Still follows the LFS vendor-triplet isolation (`*-jinux-linux-gnu`) so host glibc libraries never leak into the Jinux rootfs.

## Directory Isolation Rule

Build artifacts are always scoped by target architecture:

```text
build/work/<arch>/sources/
build/work/<arch>/toolchain/
build/work/<arch>/obj/
build/out/<arch>/
```

Switching between `x86_64` and `aarch64` never overwrites the other architecture's toolchain or staged root filesystem.
