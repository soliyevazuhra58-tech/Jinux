"""Shared helpers for Jinux system utilities (Phase 7)."""

from __future__ import annotations

import json
import os
import platform
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any

USERNAME_RE = re.compile(r"^[a-z_][a-z0-9_-]{0,31}$")
UNIT_NAME_RE = re.compile(r"^[a-zA-Z0-9@_.:-]+$")
HOSTNAME_RE = re.compile(r"^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$")


def emit(data: Any, as_json: bool, text: str) -> None:
    if as_json:
        print(json.dumps(data, indent=2))
    else:
        print(text)


def read_os_release(path: Path = Path("/etc/os-release")) -> dict[str, str]:
    info: dict[str, str] = {}
    if not path.is_file():
        return info
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        info[k.strip()] = v.strip().strip('"').strip("'")
    return info


def get_mem_info_mib() -> dict[str, int | None]:
    meminfo = Path("/proc/meminfo")
    if not meminfo.is_file():
        return {"total_mib": None, "available_mib": None}
    values: dict[str, int] = {}
    for line in meminfo.read_text(encoding="utf-8", errors="replace").splitlines():
        parts = line.split()
        if len(parts) >= 2 and parts[1].isdigit():
            values[parts[0].rstrip(":")] = int(parts[1]) // 1024
    return {
        "total_mib": values.get("MemTotal"),
        "available_mib": values.get("MemAvailable"),
    }


def get_disk_gib(target: str = "/") -> dict[str, float]:
    usage = shutil.disk_usage(target)
    gib = 1024 ** 3
    return {
        "total_gib": round(usage.total / gib, 2),
        "free_gib": round(usage.free / gib, 2),
        "used_gib": round(usage.used / gib, 2),
    }


def get_uptime_seconds() -> float | None:
    uptime = Path("/proc/uptime")
    if not uptime.is_file():
        return None
    try:
        return round(float(uptime.read_text(encoding="utf-8").split()[0]), 1)
    except (ValueError, IndexError):
        return None


def is_jinux_target(root: Path = Path("/")) -> bool:
    rel = read_os_release(root / "etc" / "os-release")
    return rel.get("ID", "").lower() == "jinux"


def run_tool(cmd: str, args: list[str], timeout: int = 10) -> dict[str, Any]:
    binary = shutil.which(cmd)
    if not binary:
        return {
            "available": False,
            "command": cmd,
            "exit_code": 127,
            "stdout": "",
            "stderr": f"Command '{cmd}' is not installed on this system.",
        }
    proc = subprocess.run(
        [binary, *args],
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
    )
    return {
        "available": True,
        "command": cmd,
        "exit_code": proc.returncode,
        "stdout": proc.stdout,
        "stderr": proc.stderr,
    }


def base_system_summary() -> dict[str, Any]:
    os_rel = read_os_release()
    return {
        "hostname": platform.node(),
        "os_id": os_rel.get("ID", "unknown"),
        "os_name": os_rel.get("PRETTY_NAME", platform.system()),
        "kernel": f"{platform.system()} {platform.release()}",
        "arch": platform.machine(),
        "python": platform.python_version(),
        "cpu_count": os.cpu_count() or 1,
        "memory": get_mem_info_mib(),
        "disk_root": get_disk_gib("/"),
        "uptime_seconds": get_uptime_seconds(),
        "euid": os.geteuid(),
    }


def validate_username(name: str) -> str:
    if not USERNAME_RE.match(name):
        raise ValueError(f"Invalid POSIX username: {name!r}")
    return name


def validate_unit_name(name: str) -> str:
    if not UNIT_NAME_RE.match(name) or ".." in name:
        raise ValueError(f"Invalid systemd unit name: {name!r}")
    return name


def validate_hostname(name: str) -> str:
    if not HOSTNAME_RE.match(name):
        raise ValueError(f"Invalid hostname: {name!r}")
    return name
