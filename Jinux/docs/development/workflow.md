# Engineering Workflow & Reproducibility

## Workspace Layout During Builds

All generated artifacts are placed under `build/work/<arch>/` and `build/out/<arch>/` (both excluded by `.gitignore`). Jinux scripts never write to the host's `/usr`, `/etc`, or `/boot`.

## Reproducibility Standards

1. **Timestamp pinning:** Set `SOURCE_DATE_EPOCH` in `build/common/build.conf` (defaulting to the release epoch or overridden via environment).
2. **Locale neutrality:** Export `LC_ALL=POSIX` and `TZ=UTC` in `build/common/env-setup.sh`.
3. **Deterministic config snapshots:** `jbuild configure --arch <target>` writes a sorted, normalized JSON config containing exact host metadata, target triplet, upstream versions, and hardening flags.
4. **Strict Bash discipline:** Every executable script sources `scripts/lib/common.sh` which enforces `set -Eeuo pipefail` and registers an `ERR` trap logging the failing command and line number.

## Security Rules for Every Phase

- Never execute `make install` into host `/` without `DESTDIR="$JINUX_SYSROOT"`.
- Never execute untrusted upstream `configure`/`make` scripts as `root`.
- Always verify downloaded tarballs against pinned SHA-256 digests before extraction.
- Keep `x86_64` and `aarch64` sysroots strictly separate.
