# Jinux on Termux through PRoot-Distro

Jinux is intended to provide its own ARM64 root filesystem. It must not be assembled from Ubuntu, Debian, Alpine, or another distribution's root filesystem.

## Important release status

The PRoot-Distro integration is being prepared. A usable installation requires a completed, tested ARM64 Jinux rootfs archive published as a GitHub Release, together with its SHA-256 digest. The repository's current rootfs staging directory is not yet a released rootfs, so there is no valid download URL or checksum to install today.

## Requirements for a release

The archive must contain the Jinux filesystem at its archive root, including at minimum:

- `/etc/os-release` identifying `ID=jinux`
- ARM64/AArch64 ELF executables and the matching dynamic loader
- Jinux-built glibc and core userland
- `/bin/sh` and a working login shell
- `/etc/passwd`, `/etc/group`, and basic device/runtime directory support

The rootfs must be built from the Jinux source/toolchain pipeline and tested on ARM64. Do not substitute an Ubuntu or Debian rootfs.

## Register the PRoot-Distro plugin

After a verified Jinux ARM64 rootfs release exists, install PRoot-Distro and register its plugin:

```bash
pkg update && pkg install proot-distro git -y
git clone https://github.com/soliyevazuhra58-tech/Jinux.git
cd Jinux/Jinux
bash termux/proot-distro/install-plugin.sh \
  "https://github.com/soliyevazuhra58-tech/Jinux/releases/download/VERSION/jinux-aarch64-rootfs.tar.xz" \
  "REPLACE_WITH_RELEASE_SHA256"
proot-distro install jinux
proot-distro login jinux
```

Replace the example URL and digest with the exact values published in the release. The helper rejects non-HTTPS URLs and malformed SHA-256 values.

## Runtime limitations

PRoot provides a root-like user-space environment; it does not boot a separate kernel. Jinux uses the Android device's running kernel. A normal PRoot session cannot run Jinux's systemd as PID 1, mount filesystems, load kernel modules, or access real block devices. Start an interactive shell and user-space services directly.

## Release validation checklist

- [ ] Build ARM64 rootfs only from Jinux's own build outputs.
- [ ] Verify `/etc/os-release` reports Jinux.
- [ ] Verify every ELF binary is AArch64 and its interpreter exists.
- [ ] Test shell, package manager, DNS, TLS, and basic utilities in PRoot.
- [ ] Create archive with numeric ownership and required symlinks preserved.
- [ ] Publish archive and SHA-256 digest in a versioned GitHub Release.
- [ ] Test clean installation on a separate Termux environment.
