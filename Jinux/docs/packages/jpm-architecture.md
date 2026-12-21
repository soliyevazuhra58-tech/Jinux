# JPM (Jinux Package Manager) Architecture

**JPM** is the original package manager designed for Jinux. In **Phase 1**, the package format specification, repository JSON Schema, example manifest, and Python manifest validator (`jpm/src/manifest.py`) were implemented. In **Phase 6**, the full engine (`crypto.py`, `database.py`, `resolver.py`, `archive.py`, `engine.py`, `cli.py`, and `jpm/jpm`) was implemented using Python stdlib and OpenSSL Ed25519 signatures.

## Package Naming Convention

```text
<name>-<version>-<arch>.jpk
```

Examples:
- `python-3.12.7-x86_64.jpk`
- `python-3.12.7-aarch64.jpk`
- `git-2.46.2-x86_64.jpk`

## Implemented `.jpk` Archive Structure

A `.jpk` file is a deterministic `tar.gz` archive containing:

```text
manifest.json       # Package metadata, dependencies, conflicts, file list & SHA-256 map
manifest.sig        # Detached Ed25519 signature over manifest.json (verified before unpack)
data.tar.gz         # Deterministic filesystem payload relative to / (no leading / or .. allowed)
```

## Security Guarantees (Implemented in Phase 6)

1. **Verify Before Extract:** Both the package SHA-256 digest and detached Ed25519 signature over `manifest.json` must pass verification against trusted `*.pub` keys in `/etc/jpm/keys/` before any payload files are committed.
2. **Path Traversal Rejection:** Entries containing `..`, absolute paths (`/etc/...`), backslashes, symlinks, hardlinks, device nodes, or unlisted files are rejected.
3. **Atomic Staging & Rollback:** Packages extract into a temporary staging directory, verify per-file hashes, snapshot replaced files for rollback under `/var/lib/jpm/txn/`, commit via `os.replace`, and restore automatically on failure.
4. **Architecture Lock:** `jpm` refuses to install an `x86_64` package onto an `aarch64` system (and vice versa). Only `noarch` packages are cross-compatible.
5. **Conflict Detection:** Pre-install checks detect both bidirectional declared `conflicts` and file ownership collisions across installed packages.
