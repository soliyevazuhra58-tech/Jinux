"""Real host build environment detection for JBuild (LFS + Termux aware)."""

from __future__ import annotations

import os
import platform
import shutil
import subprocess
from pathlib import Path
from typing import Any

from constants import MIN_DISK_GB, MIN_RAM_GB, RECOMMENDED_DISK_GB, REQUIRED_HOST_TOOLS


def _detect_os_release() -> dict[str, str]:
    info: dict[str, str] = {}
    os_release = Path("/etc/os-release")
    if not os_release.is_file():
        return info
    for line in os_release.read_text(encoding="utf-8", errors="replace").splitlines():
        if "=" not in line or line.startswith("#"):
            continue
        k, v = line.split("=", 1)
        info[k.strip()] = v.strip().strip('"')
    return info


def _detect_memory_gb() -> float | None:
    meminfo = Path("/proc/meminfo")
    if not meminfo.is_file():
        return None
    for line in meminfo.read_text(encoding="utf-8", errors="replace").splitlines():
        if line.startswith("MemTotal:"):
            parts = line.split()
            if len(parts) >= 2 and parts[1].isdigit():
                return round(int(parts[1]) / (1024 * 1024), 2)
    return None


def _probe_tool(command: str, args: list[str], requirement: str, required: bool) -> dict[str, Any]:
    executable = shutil.which(command)
    if not executable:
        return {
            "command": command,
            "requirement": requirement,
            "required": required,
            "found": False,
            "path": None,
            "version": None,
        }

    version_line = "found"
    try:
        completed = subprocess.run(
            [executable, *args],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        raw = (completed.stdout or completed.stderr).strip()
        if raw:
            version_line = raw.splitlines()[0].strip()[:120]
    except (OSError, subprocess.TimeoutExpired) as exc:
        version_line = f"probe-error: {exc.__class__.__name__}"

    return {
        "command": command,
        "requirement": requirement,
        "required": required,
        "found": True,
        "path": executable,
        "version": version_line,
    }


def _check_bin_sh_bash() -> dict[str, Any]:
    sh_path = Path("/bin/sh")
    if not sh_path.exists():
        return {"exists": False, "target": None, "is_bash": False}
    resolved = str(sh_path.resolve())
    return {
        "exists": True,
        "target": resolved,
        "is_bash": resolved.endswith("/bash") or resolved == "/bin/bash",
    }


def inspect_host(repo_root: Path) -> dict[str, Any]:
    """Run real read-only host diagnostics without modifying the host system."""
    os_release = _detect_os_release()
    is_termux = bool(
        os.environ.get("TERMUX_VERSION")
        or "com.termux" in os.environ.get("PREFIX", "")
        or Path("/data/data/com.termux").exists()
    )
    euid = os.geteuid() if hasattr(os, "geteuid") else -1
    is_root = euid == 0

    disk_usage = shutil.disk_usage(repo_root)
    disk_free_gb = round(disk_usage.free / (1024 ** 3), 2)
    disk_total_gb = round(disk_usage.total / (1024 ** 3), 2)
    ram_total_gb = _detect_memory_gb()

    tools = [_probe_tool(cmd, args, req, is_req) for cmd, args, req, is_req in REQUIRED_HOST_TOOLS]
    missing_required = [t["command"] for t in tools if t["required"] and not t["found"]]
    missing_optional = [t["command"] for t in tools if not t["required"] and not t["found"]]

    bin_sh = _check_bin_sh_bash()

    warnings: list[str] = []
    if is_root:
        warnings.append("Running as root (UID 0). Create a dedicated non-root 'jinux' user before building.")
    if is_termux:
        warnings.append(
            "Termux ARM64 detected: Phase 1 tools work natively; full LFS toolchain builds and loop-mounted "
            "ext4 image creation require a Linux host or VM."
        )
    if bin_sh["exists"] and not bin_sh["is_bash"]:
        warnings.append(f"/bin/sh resolves to {bin_sh['target']}, not bash. LFS requires /bin/sh -> bash.")
    if disk_free_gb < MIN_DISK_GB:
        warnings.append(f"Low free disk space: {disk_free_gb} GiB (minimum {MIN_DISK_GB} GiB, {RECOMMENDED_DISK_GB} GiB recommended).")
    if ram_total_gb is not None and ram_total_gb < MIN_RAM_GB:
        warnings.append(f"Low RAM detected: {ram_total_gb} GiB (minimum {MIN_RAM_GB} GiB recommended for compiling).")

    ready_for_phase2 = len(missing_required) == 0 and not is_root and (not bin_sh["exists"] or bin_sh["is_bash"])

    return {
        "host": {
            "system": platform.system(),
            "release": platform.release(),
            "machine": platform.machine(),
            "python_version": platform.python_version(),
            "os_name": os_release.get("PRETTY_NAME") or platform.platform(),
            "is_termux": is_termux,
            "is_root": is_root,
            "euid": euid,
            "cpu_count": os.cpu_count() or 1,
            "ram_total_gb": ram_total_gb,
            "disk_free_gb": disk_free_gb,
            "disk_total_gb": disk_total_gb,
            "bin_sh": bin_sh,
        },
        "tools": tools,
        "summary": {
            "required_total": sum(1 for t in tools if t["required"]),
            "required_found": sum(1 for t in tools if t["required"] and t["found"]),
            "optional_total": sum(1 for t in tools if not t["required"]),
            "optional_found": sum(1 for t in tools if not t["required"] and t["found"]),
            "missing_required": missing_required,
            "missing_optional": missing_optional,
            "ready_for_phase2": ready_for_phase2,
        },
        "warnings": warnings,
    }
