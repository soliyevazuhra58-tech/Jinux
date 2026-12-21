"""Shared constants and phase declarations for JBuild."""

from __future__ import annotations

SUPPORTED_ARCHES = ("x86_64", "aarch64")
CURRENT_PHASE = 10
MIN_DISK_GB = 20
RECOMMENDED_DISK_GB = 50
MIN_RAM_GB = 4

# LFS 12.2-aligned host tool requirements checked by `jbuild doctor`.
REQUIRED_HOST_TOOLS: list[tuple[str, list[str], str, bool]] = [
    ("bash", ["--version"], "GNU Bash >= 3.2", True),
    ("ld", ["--version"], "GNU Binutils >= 2.13.1", True),
    ("bison", ["--version"], "Bison >= 2.7", True),
    ("diff", ["--version"], "Diffutils >= 2.8.1", True),
    ("find", ["--version"], "Findutils >= 4.2.31", True),
    ("gawk", ["--version"], "GNU Awk >= 4.0.1", True),
    ("gcc", ["--version"], "GCC >= 5.2", True),
    ("g++", ["--version"], "G++ >= 5.2", True),
    ("grep", ["--version"], "Grep >= 2.5.1a", True),
    ("gzip", ["--version"], "Gzip >= 1.3.12", True),
    ("m4", ["--version"], "M4 >= 1.4.10", True),
    ("make", ["--version"], "GNU Make >= 4.0", True),
    ("patch", ["--version"], "Patch >= 2.5.4", True),
    ("perl", ["-V:version"], "Perl >= 5.8.8", True),
    ("python3", ["--version"], "Python >= 3.10", True),
    ("sed", ["--version"], "GNU Sed >= 4.1.5", True),
    ("tar", ["--version"], "GNU Tar >= 1.22", True),
    ("makeinfo", ["--version"], "Texinfo >= 5.0", True),
    ("xz", ["--version"], "XZ Utils >= 5.0", True),
    ("sha256sum", ["--version"], "Coreutils sha256sum", True),
    ("git", ["--version"], "Git (source control)", False),
    ("qemu-system-x86_64", ["--version"], "QEMU x86_64 (Phase 10 testing)", False),
    ("qemu-system-aarch64", ["--version"], "QEMU AArch64 (Phase 10 testing)", False),
]
