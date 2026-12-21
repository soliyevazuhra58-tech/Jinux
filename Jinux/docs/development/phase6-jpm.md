# Phase 6 — JPM Package Manager Engine

Phase 6 implements **JPM (Jinux Package Manager)** in Python stdlib + OpenSSL inside `Jinux/jpm/`, delivering deterministic `.jpk` archive creation, Ed25519 signature verification, SQLite package database tracking, dependency/conflict resolution, local signed repository sync, and atomic rollback transactions.

## Implemented Modules (`Jinux/jpm/src/`)
| File | Responsibility |
| :--- | :--- |
| `errors.py` | Typed error hierarchy (`SecurityError`, `ArchitectureError`, `DependencyError`, `ConflictError`, `TransactionError`, `PackageNotFoundError`). |
| `crypto.py` | SHA-256 hashing and real OpenSSL Ed25519 keygen, signing, and verification against trusted `*.pub` keys. |
| `version.py` | Version token comparison and dependency/conflict spec parsing (`>=`, `<=`, `==`, `>`, `<`, `=`). |
| `manifest.py` | `.jpk` v1 manifest schema & POSIX relative-path traversal validator (Phase 1, preserved). |
| `database.py` | SQLite package database (`packages`, `package_files`, `dependencies`, `conflicts`, `repositories`, `transactions`). |
| `resolver.py` | Topological dependency installer with cycle detection, reverse-dependency lookup, and bidirectional conflict checks. |
| `archive.py` | Deterministic `.jpk` builder and strict verify-before-extract unpacker (`data.tar.gz` + `manifest.json` + `manifest.sig`). |
| `engine.py` | Atomic transaction engine with pre-commit file backups, mid-commit rollback, repo indexing/sync, upgrade, and cache cleaning. |
| `cli.py` + `jpm/jpm` | Full CLI wrapper (`init`, `status`, `keygen`, `build`, `verify`, `repo-index`, `update`, `upgrade`, `install`, `remove`, `search`, `info`, `list`, `clean`, `history`, `rollback`). |

## Security Properties
1. **Ed25519 Signature Verification:** Uses `openssl pkeyutl -sign/-verify -rawin` against trusted `*.pub` keys in `<root>/etc/jpm/keys/`. Unsigned packages and tampered manifests are rejected by default.
2. **Verify Before Extract:** Validates archive SHA-256, `manifest.json`, Ed25519 signature, target architecture (`x86_64`/`aarch64`/`noarch`), payload SHA-256, and every extracted file's SHA-256 and mode before committing.
3. **Path & Member Safety:** Rejects absolute paths, `..`, backslashes, duplicates, symlinks, hardlinks, device nodes, FIFOs, and unlisted payload files.
4. **Atomic Rollback:** Snapshots existing target files and tracks newly created files in `<root>/var/lib/jpm/txn/txn-<id>/`. Any failure mid-commit restores prior files and database state automatically.
5. **No Hardcoded Keys:** No private keys are stored in the repository. Generate signing keys with `jpm keygen` on a trusted release host.

## CLI Examples
```bash
# Inspect engine status inside an isolated root
./jpm/jpm --root /tmp/jpm-demo --arch x86_64 status

# Generate Ed25519 release signing keys
./jpm/jpm keygen --priv /tmp/jpm-keys/jinux.key --pub /tmp/jpm-keys/jinux.pub

# Build, verify, index, sync, install, and roll back a .jpk package
./jpm/jpm build --staging ./stage --output ./repo/hello-1.0.0-x86_64.jpk \
  --name hello --version 1.0.0 --pkg-arch x86_64 \
  --description "Hello tool" --license MIT --key /tmp/jpm-keys/jinux.key
./jpm/jpm --root /tmp/jpm-demo --arch x86_64 verify ./repo/hello-1.0.0-x86_64.jpk
```
