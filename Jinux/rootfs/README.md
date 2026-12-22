# Jinux root filesystems

Generated rootfs artifacts are intentionally not committed to Git. They are built in CI and published as versioned GitHub Release assets.

## ARM64 Termux/PRoot image

The initial ARM64 bootstrap rootfs is assembled by the Buildroot external tree at `buildroot-external/` and workflow `.github/workflows/jinux-arm64-rootfs.yml`. Buildroot compiles target userland packages from source using a dedicated AArch64 toolchain; no Ubuntu, Debian, Alpine, or other distribution rootfs is used as the runtime base.

The CI output is:

- `jinux-aarch64-rootfs.tar.xz`
- `jinux-aarch64-rootfs.tar.xz.sha256`

The archive is installable only after the workflow succeeds and both assets are attached to a GitHub Release. See [Termux PRoot installation](../docs/installation/termux-proot.md).

This bootstrap image is not a claim that the separate hand-maintained LFS Phase 2–5 pipeline is complete. Future releases can replace Buildroot-generated components with Jinux's own completed LFS build outputs while preserving the same PRoot installation interface.
