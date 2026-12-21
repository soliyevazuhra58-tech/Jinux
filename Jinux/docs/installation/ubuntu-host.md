# Development Host Setup — Ubuntu / Debian (x86_64 or ARM64)

Ubuntu 22.04 LTS / 24.04 LTS (or Debian 12+) is the recommended primary build host for compiling Jinux from source.

## 1. Hardware Requirements

- **CPU:** 4+ cores recommended (2 minimum)
- **RAM:** 8 GB recommended (4 GB minimum for cross-toolchain builds)
- **Disk:** 50 GB free space per target architecture (ext4 filesystem recommended)
- **Network:** Required in Phase 2+ to download verified upstream source tarballs

## 2. Install Host Build Dependencies

Run as a user with `sudo` privileges:

```bash
sudo apt-get update
sudo apt-get install -y \
  bash binutils bison coreutils diffutils findutils \
  gawk gcc g++ grep gzip m4 make patch perl \
  python3 sed tar texinfo xz-utils git curl \
  sha256sum 2>/dev/null || true
```

Note: `sha256sum` is already provided by `coreutils` on Ubuntu/Debian, so the explicit command without it is:

```bash
sudo apt-get update && sudo apt-get install -y \
  bash binutils bison coreutils diffutils findutils \
  gawk gcc g++ grep gzip m4 make patch perl \
  python3 sed tar texinfo xz-utils git curl \
  dosfstools e2fsprogs parted qemu-system-x86 qemu-system-arm \
  ovmf qemu-efi-aarch64
```

Verify that `/bin/sh` points to `bash` (Ubuntu defaults to `dash`, which causes LFS build failures):

```bash
ls -la /bin/sh
# If it points to dash:
sudo dpkg-reconfigure dash   # Select <No> to link /bin/sh -> bash
```

## 3. Create a Dedicated Non-Root Build User

Never build Jinux as `root`. Create a dedicated `jinux` user for clean environment isolation:

```bash
sudo groupadd -f jinux
sudo useradd -s /bin/bash -g jinux -m -k /dev/null jinux
sudo passwd jinux
su - jinux
```

## 4. Clone and Run Phase 1 Checks

```bash
git clone <your-jinux-repo-url> Jinux
cd Jinux

./scripts/check-host.sh
./jbuild/jbuild doctor
./jbuild/jbuild init
./jbuild/jbuild configure --arch x86_64 --dry-run
./tests/run_tests.sh
```
