# Development Host Setup — ARM64 Termux (Android)

Termux on ARM64 Android devices can be used for **Phase 1 development** (editing code, running `jbuild`, validating JPM specs, running tests) and limited user-space prototyping. Be aware of real Android/Termux platform constraints before attempting full OS compilation.

## Honest Capability Matrix

| Task | Native Termux (ARM64) | Termux + `proot-distro` (Ubuntu/Debian) | Dedicated Linux Host / VM |
| :--- | :--- | :--- | :--- |
| Phase 1 repo work, `jbuild`, tests | Fully supported | Fully supported | Fully supported |
| LFS `version-check` / host check | Partial (Bionic libc, non-FHS paths) | Supported | Fully supported |
| Phase 2–4 full LFS toolchain compile | Not recommended (Bionic libc & `/system` paths differ from GNU/Linux) | Possible but slow; subject to Android OOM killer | Recommended |
| Phase 9 loopback `ext4` image mount | Not supported (no loop device / no kernel root) | Not supported without real root kernel | Supported |
| Phase 10 QEMU testing | Slow software emulation | Slow software emulation | Fast with KVM |

## 1. Install Termux Phase 1 Packages

Use the official Termux release from F-Droid or GitHub (avoid the outdated Play Store build):

```bash
pkg update && pkg upgrade -y
pkg install -y python git bash coreutils diffutils findutils gawk grep sed tar xz-utils patch make clang
```

Optional (for Linux FHS environment inside Termux):

```bash
pkg install -y proot-distro
proot-distro install ubuntu
proot-distro login ubuntu
# Then follow docs/installation/ubuntu-host.md inside the Ubuntu container
```

## 2. Clone and Verify Phase 1

```bash
git clone <your-jinux-repo-url> Jinux
cd Jinux

python3 --version
./jbuild/jbuild doctor
./jbuild/jbuild init
./jbuild/jbuild configure --arch aarch64 --dry-run
./tests/run_tests.sh
```

## 3. Termux-Specific Notes

- **Shebangs:** Jinux scripts use `#!/usr/bin/env bash` and `#!/usr/bin/env python3` for compatibility with Termux's `$PREFIX/bin` layout.
- **Storage:** Keep the repository inside Termux's private home directory (`$HOME/Jinux`), **not** `/sdcard`, because Android shared storage does not support executable bits (`chmod +x`) or POSIX symlinks.
- **`jbuild doctor`:** Automatically detects `TERMUX_VERSION` / `com.termux` prefix and reports honest warnings about Bionic libc and loopback image constraints.
