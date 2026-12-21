# Phase 8 — Software Ecosystem

Phase 8 delivers the curated **BLFS 12.2-aligned** package catalog under `Jinux/packages/`, ready to be compiled into signed **JPM** `.jpk` archives for both `x86_64` and `aarch64` once upstream SHA-256 digests are pinned on a connected build host.

## Curated Categories (12 Packages)
- **`base/`:** `zlib 1.3.1`, `openssl 3.3.1`, `ca-certificates 20240203` (`noarch`)
- **`development/`:** `python 3.12.7`, `git 2.46.2`, `cmake 3.30.2`, `ninja 1.12.1`
- **`networking/`:** `curl 8.9.1`, `wget 1.24.5`, `bind-utils 9.20.1`
- **`server/`:** `nginx 1.27.1`, `tmux 3.4`

## Validation & Build Helpers
- `packages/catalog.json` — canonical package index (`schema_version: 1`, `checksum_policy: "strict"`).
- `packages/validate_recipes.py` — validates every recipe JSON, dependency references, cycle freedom, and strict `UNPINNED`/64-hex SHA-256 policy.
- `packages/build-package.sh` — non-root pre-flight builder that refuses unpinned digests, missing tarballs, unsupported architectures, or missing Ed25519 signing keys.

## Honesty Note
All 12 recipes keep `sha256: "UNPINNED"` until verified against upstream GPG signatures on a connected host. No `.jpk` binaries were fabricated or pre-compiled inside this container.

## Usage
```bash
./packages/validate_recipes.py
./packages/validate_recipes.py --json
```
