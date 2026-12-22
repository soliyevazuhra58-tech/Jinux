# Jinux on Termux through PRoot-Distro

Jinux provides its own ARM64 userland built from upstream source packages. The runtime rootfs is not copied from Ubuntu, Debian, Alpine, or another distribution. Buildroot is used only as a source-build and cross-toolchain orchestrator; it is not installed inside Jinux.

## Build and release status

The repository now contains an ARM64 Buildroot external tree and a GitHub Actions workflow at `.github/workflows/jinux-arm64-rootfs.yml`. The workflow builds the AArch64 userland, adds Jinux's own JPM and utilities, validates the architecture and dynamic loader, then creates:

- `jinux-aarch64-rootfs.tar.xz`
- `jinux-aarch64-rootfs.tar.xz.sha256`

A successful workflow run is required before the archive is installable. Run the workflow manually from the GitHub Actions tab. Leave `release_tag` empty to store the files as an Actions artifact, or enter a tag such as `v0.1.0-alpha` to publish the archive and checksum as a GitHub Release after the build succeeds. Do not use a release URL until that release actually contains both assets.

This is an initial bootstrap rootfs. It is separate from, and does not claim to finish, the repository's planned hand-maintained LFS Phase 2–5 build pipeline.

## Install on Termux (PRoot-Distro v5)

Install prerequisites:

```bash
pkg update
pkg install proot-distro git curl coreutils -y
git clone https://github.com/soliyevazuhra58-tech/Jinux.git
cd Jinux/Jinux
```

After a successful GitHub Release has published the two ARM64 assets, run:

```bash
bash termux/install-jinux.sh v0.1.0-alpha
```

Replace the release tag with the exact published tag. The installer downloads the archive and checksum over HTTPS, verifies SHA-256, and uses PRoot-Distro v5's local tarball installation mode.

Start Jinux:

```bash
proot-distro login jinux
```

Inside Jinux, try:

```bash
cat /etc/os-release
jinfo
jdoctor
jpm status
```

## Runtime limitations

PRoot provides a root-like user-space environment; it does not boot a separate kernel. Jinux uses the Android device's running kernel. A normal PRoot session cannot run Jinux's systemd as PID 1, mount real filesystems, load kernel modules, or access real block devices. The image therefore starts an interactive Bash session and user-space tools.

## Release validation checklist

- [ ] GitHub Actions ARM64 build completes successfully.
- [ ] `/etc/os-release` reports `ID=jinux`.
- [ ] Bash, Python, and the ELF dynamic loader are AArch64.
- [ ] SHA-256 verification succeeds before installation.
- [ ] Clean install and login work on a separate Termux environment.
- [ ] `jinfo`, `jdoctor`, and `jpm status` run inside PRoot.
