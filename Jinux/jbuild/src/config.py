"""Configuration parser and target configuration generator for JBuild."""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

from constants import SUPPORTED_ARCHES

_LINE_RE = re.compile(r'^([A-Z0-9_]+)=(?:"([^"]*)"|\'([^\']*)\'|([^\s#]*))$')


class ConfigError(ValueError):
    """Raised when a Jinux configuration file is missing or malformed."""


def find_repo_root(start: Path | None = None) -> Path:
    """Locate the Jinux repository root by searching upward for VERSION + build/common."""
    current = (start or Path(__file__).resolve()).resolve()
    for candidate in (current, *current.parents):
        if (candidate / "VERSION").is_file() and (candidate / "build" / "common" / "build.conf").is_file():
            return candidate
    raise ConfigError(f"Unable to locate Jinux repository root starting from {current}")


def parse_kv_config(path: Path) -> dict[str, str]:
    """Safely parse a KEY=VALUE configuration file without executing shell code."""
    if not path.is_file():
        raise ConfigError(f"Configuration file not found: {path}")

    values: dict[str, str] = {}
    for lineno, raw_line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        match = _LINE_RE.match(line)
        if not match:
            raise ConfigError(f"Malformed config line in {path}:{lineno}: {raw_line!r}")
        key = match.group(1)
        val = match.group(2) if match.group(2) is not None else (
            match.group(3) if match.group(3) is not None else (match.group(4) or "")
        )
        values[key] = val
    return values


def validate_arch(arch: str) -> str:
    """Validate that an architecture string is supported by Jinux."""
    normalized = arch.strip().lower()
    if normalized == "arm64":
        normalized = "aarch64"
    if normalized not in SUPPORTED_ARCHES:
        supported = ", ".join(SUPPORTED_ARCHES)
        raise ConfigError(f"Unsupported architecture '{arch}'. Supported targets: {supported}")
    return normalized


def load_build_bundle(repo_root: Path, arch: str) -> dict[str, Any]:
    """Load shared, upstream version, and target-specific configuration into a single dict."""
    target_arch = validate_arch(arch)
    common = parse_kv_config(repo_root / "build" / "common" / "build.conf")
    versions = parse_kv_config(repo_root / "build" / "common" / "versions.conf")
    target = parse_kv_config(repo_root / "build" / target_arch / "arch.conf")

    kernel_template = repo_root / target["KERNEL_CONFIG_TEMPLATE"]
    if not kernel_template.is_file():
        raise ConfigError(f"Kernel config template missing: {kernel_template}")

    cpu_count = os.cpu_count() or 1
    repo_version = (repo_root / "VERSION").read_text(encoding="utf-8").strip()

    packages = {}
    for key, value in sorted(versions.items()):
        if key.endswith("_VERSION"):
            pkg_key = key[: -len("_VERSION")].lower()
            url_key = f"{key[: -len('_VERSION')]}_URL"
            packages[pkg_key] = {
                "version": value,
                "url": versions.get(url_key, ""),
            }

    return {
        "jinux_version": repo_version,
        "phase": int(common.get("JINUX_PHASE", "1")),
        "lfs_base": common.get("JINUX_LFS_BASE", ""),
        "default_fs": common.get("JINUX_DEFAULT_FS", "ext4"),
        "init_system": common.get("JINUX_INIT_SYSTEM", "systemd"),
        "reproducibility": {
            "lc_all": common.get("LC_ALL", "POSIX"),
            "tz": common.get("TZ", "UTC"),
            "source_date_epoch": os.environ.get("SOURCE_DATE_EPOCH", common.get("SOURCE_DATE_EPOCH", "1735689600")),
        },
        "security": {
            "require_non_root": common.get("REQUIRE_NON_ROOT", "true").lower() == "true",
            "hardening_cflags": common.get("JINUX_HARDENING_CFLAGS", ""),
            "hardening_ldflags": common.get("JINUX_HARDENING_LDFLAGS", ""),
        },
        "target": {
            "arch": target["ARCH"],
            "display_name": target["ARCH_DISPLAY"],
            "triplet": target["TARGET_TRIPLET"],
            "kernel_arch": target["KERNEL_ARCH"],
            "kernel_image": target["KERNEL_IMAGE"],
            "kernel_config_template": target["KERNEL_CONFIG_TEMPLATE"],
            "cpu_baseline": target["CPU_BASELINE"],
            "lib_dirs": target["LIB_DIRS"].split(),
            "boot_firmware": target["BOOT_FIRMWARE"],
            "bootloader": target["BOOTLOADER"],
            "grub_platform": target["GRUB_PLATFORM"],
            "qemu_binary": target["QEMU_BINARY"],
            "qemu_machine": target["QEMU_MACHINE"],
            "qemu_cpu": target["QEMU_CPU"],
            "jpm_arch": target["JPM_ARCH"],
            "extra_cflags": target["EXTRA_CFLAGS"],
        },
        "paths": {
            "work_dir": f"build/work/{target_arch}",
            "sources_dir": f"build/work/{target_arch}/sources",
            "toolchain_dir": f"build/work/{target_arch}/toolchain",
            "obj_dir": f"build/work/{target_arch}/obj",
            "out_dir": f"build/out/{target_arch}",
            "sysroot_dir": f"rootfs/staging/{target_arch}",
        },
        "parallel_jobs": cpu_count,
        "upstream_packages": packages,
    }
