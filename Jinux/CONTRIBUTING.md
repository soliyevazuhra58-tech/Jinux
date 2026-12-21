# Contributing to Jinux

Thank you for contributing to Jinux Linux Distribution. Because Jinux builds an operating system from source, correctness, reproducibility, and security take priority over speed.

## Core Principles

1. **Incremental Phases:** Do not bypass roadmap dependencies or introduce fake/stubbed "success" output for unimplemented OS phases.
2. **Non-Root Development:** Never design scripts that require executing untrusted upstream build code as `root`. Use staging prefixes (`$JINUX_SYSROOT`) and explicit privilege boundaries only when loopback image creation is added in Phase 9.
3. **Architecture Separation:** Keep `x86_64` and `aarch64` differences isolated under `build/<arch>/` and `configs/kernel/<arch>.config.template`.
4. **Strict Error Handling:**
   - Bash scripts must source `scripts/lib/common.sh` (which sets `set -Eeuo pipefail`).
   - Python modules must use explicit typed errors and Python 3.10+ standard library whenever feasible so `jbuild` runs cleanly on minimal hosts and Termux.
5. **Verified Upstream Sources:** Pin exact upstream releases and SHA-256 digests. Do not pull unverified floating branches (`main`/`master`).

## Submitting Changes

1. Fork and create a feature branch (`phase1/short-description`).
2. Run the Phase 1 verification suite before opening a pull request:
   ```bash
   ./tests/run_tests.sh
   ```
3. Document any new configuration variable in `build/common/` or `docs/`.
4. Keep commits focused and avoid committing downloaded tarballs, compiled binaries, or secrets.
