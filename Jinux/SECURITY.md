# Security Policy

Jinux treats security as a foundational architectural constraint across the build pipeline, package manager, and runtime OS defaults.

## Supported Versions

| Version | Status |
| :--- | :--- |
| `0.1.0-alpha` (Phase 1 Foundation) | Active development (not yet bootable / not for production) |

## Security Architecture Commitments

1. **Non-Root Builds:** `jbuild` and `scripts/setup-dirs.sh` refuse to run build orchestration as UID 0 (`root`) unless a future, explicitly scoped image-assembly step requires loopback mounting.
2. **No Hardcoded Secrets:** Never commit passwords, SSH keys, signing private keys, or API tokens to this repository.
3. **Mandatory Source Verification:** Phase 2 source fetching (`scripts/fetch-sources.sh`) rejects any archive without a verified SHA-256 digest matching a reviewed manifest.
4. **Cryptographic Package Integrity (JPM):** Every `.jpk` package specification requires a SHA-256 content digest and detached cryptographic signature verification (Ed25519 planned in Phase 6) before extraction.
5. **Compiler & Runtime Hardening:** Baseline defaults in `build/common/build.conf` configure `-fstack-protector-strong`, `_FORTIFY_SOURCE=3` (for glibc >= 2.35), `-Wl,-z,relro,-z,now`, and PIE where supported by upstream recipes.
6. **Least-Privilege Runtime Defaults:** Network templates in `configs/networking/nftables.conf` enforce a default-drop inbound policy, allowing only established traffic, loopback, ICMP essentials, and explicitly configured services.

## Reporting a Vulnerability

If you discover a security issue in Jinux scripts, specifications, or configurations, do **not** open a public issue containing exploit details. Contact the maintainers privately with reproduction steps, affected file paths, and potential impact.
