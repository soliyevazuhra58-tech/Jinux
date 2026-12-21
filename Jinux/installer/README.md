# Jinux CLI Target Installer (Phase 9)

`installer/jinux-install.sh` partitions a target disk with GPT (`512 MiB` FAT32 EFI System Partition + `ext4` `JINUX_ROOT`), copies a verified Jinux rootfs, configures hostname/timezone, and installs the removable UEFI GRUB bootloader for `x86_64` or `aarch64`.

## Safety Rules
- **Dry-run by default:** prints the full plan unless **both** `--apply` and `--confirm-erase` are supplied.
- **Active-root protection:** refuses to target the currently mounted `/` disk.
- **Identity verification:** verifies the source rootfs declares `ID="jinux"` in `/etc/os-release`.
- **Zero hardcoded credentials:** prompts administrators to set passwords and SSH public keys after installation.

```bash
./installer/jinux-install.sh --disk /dev/sdX --arch x86_64 --rootfs ./build/work/x86_64/sysroot
```
