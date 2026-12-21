# Phase 7 — Jinux System Utilities

Phase 7 implements all 8 original Jinux CLI administration utilities under `Jinux/utilities/bin/`, sharing `Jinux/utilities/lib/common.py`.

## Design Standards
- **Consistent CLI:** Every utility supports `--json` alongside human-readable terminal output.
- **No Shell Interpolation:** External commands (`systemctl`, `journalctl`, `ip`, `nft`, `jpm`) run exclusively via `subprocess.run` with argument lists.
- **Strict Input Validation:** Regex guards validate POSIX usernames, RFC 1123 hostnames, and `systemd` unit names, rejecting traversal or metacharacters.
- **Safe Defaults:** `jsetup` defaults to `--dry-run` and refuses to mutate a non-Jinux host `/`; `jusers` refuses mutations outside a Jinux target and never reads or prints password hashes.

## Utilities
| Utility | Example |
| :--- | :--- |
| `jinfo` | `./utilities/bin/jinfo --json` |
| `jsetup` | `./utilities/bin/jsetup --hostname jinux-node --timezone UTC` |
| `jservice` | `./utilities/bin/jservice status sshd` |
| `jupdate` | `./utilities/bin/jupdate check --root /tmp/jpm-root --arch x86_64` |
| `jdoctor` | `./utilities/bin/jdoctor --full --json` |
| `jlogs` | `./utilities/bin/jlogs --boot --lines 50` |
| `jusers` | `./utilities/bin/jusers audit --root /` |
| `jnetwork` | `./utilities/bin/jnetwork check-config --root /` |
