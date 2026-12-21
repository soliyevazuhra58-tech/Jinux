# Jinux Package Format Specification (`.jpk` v1 — Draft)

Status: **Phase 1 Draft Specification** (engine planned for Phase 6)

## Filename Format

```text
<name>-<version>-<arch>.jpk
```

- `name`: lowercase alphanumeric plus `+`, `-`, `.` (`^[a-z0-9][a-z0-9+.-]*$`), max 64 chars.
- `version`: SemVer or upstream version string (`^[0-9][a-zA-Z0-9.+~-]*$`).
- `arch`: one of `x86_64`, `aarch64`, `noarch`.

## Required `manifest.json` Fields

| Field | Type | Description |
| :--- | :--- | :--- |
| `schema_version` | integer | Must be `1` |
| `name` | string | Package identifier |
| `version` | string | Package version |
| `release` | integer | Packaging revision (`>= 1`) |
| `arch` | string | `x86_64`, `aarch64`, or `noarch` |
| `description` | string | Short plain-text summary |
| `license` | string | SPDX license expression |
| `maintainer` | string | Maintainer name or handle |
| `sha256` | string | 64-character lowercase hex SHA-256 of `data.tar.xz` |
| `signature_required` | boolean | Must be `true` for official repositories |
| `dependencies` | string[] | Versioned dependency specs (e.g., `glibc>=2.40`) |
| `conflicts` | string[] | Mutually exclusive package names |
| `files` | object[] | Relative install paths (`path`, `sha256`, `mode`) — no leading `/` or `..` |

## Security Rules

1. **No Root Execution Hooks During Extraction:** Untrusted post-install scripts are prohibited by default in `.jpk` v1; declarative triggers will be evaluated in Phase 6.
2. **Digest & Signature Verification:** Both package `sha256` and detached signature `manifest.sig` must verify prior to staging extraction.
3. **Rollback Snapshot:** Overwritten files are backed up in `/var/lib/jpm/txn/<id>/backup` until the transaction commits cleanly.
