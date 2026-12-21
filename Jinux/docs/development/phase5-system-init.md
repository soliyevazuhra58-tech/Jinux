# Phase 5 — System Initialization

Phase 5 implements the system initialization, service management, networking, firewall, user security baseline, hardened OpenSSH, and GRUB 2 UEFI bootloader configuration layer for **Jinux 0.1.0-alpha** (`x86_64` and `aarch64`), aligned with **LFS 12.2-systemd** and **BLFS 12.2**.

## Implemented Assets

### Source Manifest
- `build/common/system-init-sources.json` — 5 upstream source packages (`systemd 256.4`, `iproute2 6.10.0`, `nftables 1.1.0`, `openssh 9.8p1`, `grub 2.12`) under `checksum_policy: "strict"` with `sha256: "UNPINNED"` until verified against upstream GPG signatures on a connected host.

### Init & Boot Configuration Templates
- `init/systemd/90-jinux-default.preset` — enables `systemd-journald`, `systemd-networkd`, `systemd-resolved`, `systemd-timesyncd`, and `nftables`; disables `sshd.service` by default.
- `init/ssh/sshd_config` — enforces `PermitRootLogin no`, `PasswordAuthentication no`, `PubkeyAuthentication yes`, `KbdInteractiveAuthentication no`, `X11Forwarding no`, `AllowTcpForwarding no`, `MaxAuthTries 3`, and `UsePAM no`.
- `init/grub/grub-x86_64.cfg.template` — UEFI GRUB 2 menu targeting `LABEL=JINUX_ROOT` and `vmlinuz-6.10.5-jinux-x86_64` (standard + serial console entry).
- `init/grub/grub-aarch64.cfg.template` — UEFI GRUB 2 ARM64 menu targeting `console=ttyAMA0,115200n8` and `vmlinuz-6.10.5-jinux-aarch64`.

### Build Scripts (`build/common/system-init/` & target runners)
| Step | Script | Purpose |
| :--- | :--- | :--- |
| `01-systemd` | `build/common/system-init/01-systemd.sh` | Builds `systemd` via `meson`/`ninja` (chroot-guarded), installs `journald.conf`, `resolved.conf`, default preset, and links `multi-user.target` as `default.target`. |
| `02-networking` | `build/common/system-init/02-networking.sh` | Builds `iproute2` and `nftables` (chroot-guarded), installs `10-ethernet.network`, `nftables.conf` (`0600`), and `nftables.service`. |
| `03-users-security` | `build/common/system-init/03-users-security.sh` | Ensures `wheel` group, `YESCRYPT` + `UMASK 027` in `/etc/login.defs`, `0600` shadow perms, locked `root` password, and zero hardcoded secrets. |
| `04-openssh` | `build/common/system-init/04-openssh.sh` | Builds OpenSSH with `sshd` privsep account, installs hardened `sshd_config` (`0600`), writes `sshd.service`, and keeps it disabled by default. |
| `05-bootloader-grub` | `build/common/system-init/05-bootloader-grub.sh` | Builds GRUB 2.12 for `x86_64-efi` or `arm64-efi` and renders `/boot/grub/grub.cfg` without touching host ESP/MBR. |
| `06-system-verify` | `build/common/system-init/06-system-verify.sh` | Verifies systemd, networkd, nftables, `login.defs`, hardened `sshd_config`, disabled `sshd.service`, and `grub.cfg`. Fails honestly when missing. |

Target runners: `build/x86_64/system-init.sh` and `build/aarch64/system-init.sh`.

## Safety & Security Boundaries
- **Chroot guard:** `require_jinux_chroot` refuses to run Steps `01`–`05` unless `/etc/os-release` declares `ID="jinux"`.
- **No hardcoded credentials:** `03-users-security.sh` locks `root` and defers interactive user/password/key provisioning to Phase 9.
- **No host bootloader writes:** `05-bootloader-grub.sh` only compiles GRUB tools and renders `/boot/grub/grub.cfg`; `grub-install` onto an image ESP is deferred to Phase 9.
- **Strict pre-flight gating:** `jbuild build system --execute` refuses to run with exit code `2` whenever Phase 2/3/4 stamps, host tools, `/bin/sh -> bash`, pinned SHA-256 digests, or tarballs are missing.

## CLI Usage
```bash
./jbuild/jbuild build system --arch x86_64 --dry-run
./jbuild/jbuild build system --arch aarch64 --dry-run
./jbuild/jbuild build system --arch x86_64 --json
```

## Pending Execution Requirements
1. Pin verified upstream SHA-256 digests in `build/common/system-init-sources.json`.
2. Complete Phases 2, 3, and 4 on a prepared Linux build host (`meson` and `ninja` also required inside the Jinux chroot for `systemd`).
3. Execute `build/<arch>/system-init.sh` inside the Jinux chroot environment.
