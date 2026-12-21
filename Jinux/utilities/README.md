# Jinux System Utilities (Phase 7)

Original command-line administration utilities for Jinux (`0.1.0-alpha`), implemented in Python 3 stdlib with consistent `--json` support, strict input validation, and no shell interpolation.

| Utility | Purpose |
| :--- | :--- |
| `jinfo` | OS release, kernel, architecture, CPU, RAM, disk, and uptime summary |
| `jsetup` | Hostname, timezone, locale, and keymap configurator (dry-run by default) |
| `jservice` | `systemd` service wrapper around `systemctl` with strict unit-name validation |
| `jupdate` | System/repo update wrapper delegating to `jpm` |
| `jdoctor` | System health, toolchain, SSH hardening, and JPM keyring diagnostics (`--full`) |
| `jlogs` | `journalctl` log viewer (`--boot`, `--unit`, `--lines`, `--priority`, `--since`) |
| `jusers` | Safe user/group listing, UID-0 & shadow-mode audit, and guarded user mutations |
| `jnetwork` | `iproute2`, `nftables`, DNS, and config presence inspection |
