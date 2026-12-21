"""Phase 3 Temporary System (LFS 12.2 Ch. 6) planner, verifier, and runner."""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from typing import Any

from config import ConfigError, load_build_bundle
from env_check import inspect_host
from toolchain import TOOLCHAIN_STEPS

SHA256_RE = re.compile(r"^[a-f0-9]{64}$")

TEMP_SYSTEM_STEPS: list[dict[str, str]] = [
    {"id": "01-m4", "title": "M4", "lfs_ref": "LFS 12.2 Ch. 6.2", "script": "build/common/temp-system/01-m4.sh", "summary": "Macro processor cross-compiled for sysroot."},
    {"id": "02-ncurses", "title": "Ncurses", "lfs_ref": "LFS 12.2 Ch. 6.3", "script": "build/common/temp-system/02-ncurses.sh", "summary": "Builds host tic first, then wide-char libncursesw."},
    {"id": "03-bash", "title": "Bash", "lfs_ref": "LFS 12.2 Ch. 6.4", "script": "build/common/temp-system/03-bash.sh", "summary": "Target shell with /bin/sh -> bash symlink."},
    {"id": "04-coreutils", "title": "Coreutils", "lfs_ref": "LFS 12.2 Ch. 6.5", "script": "build/common/temp-system/04-coreutils.sh", "summary": "Core POSIX utilities; moves chroot to /usr/sbin."},
    {"id": "05-diffutils", "title": "Diffutils", "lfs_ref": "LFS 12.2 Ch. 6.6", "script": "build/common/temp-system/05-diffutils.sh", "summary": "File comparison utilities (diff, cmp)."},
    {"id": "06-file", "title": "File", "lfs_ref": "LFS 12.2 Ch. 6.7", "script": "build/common/temp-system/06-file.sh", "summary": "Builds host magic compiler, then target file."},
    {"id": "07-findutils", "title": "Findutils", "lfs_ref": "LFS 12.2 Ch. 6.8", "script": "build/common/temp-system/07-findutils.sh", "summary": "Directory search utilities (find, xargs)."},
    {"id": "08-gawk", "title": "Gawk", "lfs_ref": "LFS 12.2 Ch. 6.9", "script": "build/common/temp-system/08-gawk.sh", "summary": "GNU Awk text processing engine."},
    {"id": "09-grep", "title": "Grep", "lfs_ref": "LFS 12.2 Ch. 6.10", "script": "build/common/temp-system/09-grep.sh", "summary": "Regular expression matcher."},
    {"id": "10-gzip", "title": "Gzip", "lfs_ref": "LFS 12.2 Ch. 6.11", "script": "build/common/temp-system/10-gzip.sh", "summary": "Compression and decompression utility."},
    {"id": "11-make", "title": "Make", "lfs_ref": "LFS 12.2 Ch. 6.12", "script": "build/common/temp-system/11-make.sh", "summary": "GNU Make built without guile."},
    {"id": "12-patch", "title": "Patch", "lfs_ref": "LFS 12.2 Ch. 6.13", "script": "build/common/temp-system/12-patch.sh", "summary": "Applies unified diff patches."},
    {"id": "13-sed", "title": "Sed", "lfs_ref": "LFS 12.2 Ch. 6.14", "script": "build/common/temp-system/13-sed.sh", "summary": "Stream editor."},
    {"id": "14-tar", "title": "Tar", "lfs_ref": "LFS 12.2 Ch. 6.15", "script": "build/common/temp-system/14-tar.sh", "summary": "Tape archive utility."},
    {"id": "15-xz", "title": "XZ Utils", "lfs_ref": "LFS 12.2 Ch. 6.16", "script": "build/common/temp-system/15-xz.sh", "summary": "LZMA/XZ library and tools without static .la."},
    {"id": "16-binutils-pass2", "title": "Binutils Pass 2", "lfs_ref": "LFS 12.2 Ch. 6.17", "script": "build/common/temp-system/16-binutils-pass2.sh", "summary": "Target-native shared Binutils inside sysroot."},
    {"id": "17-gcc-pass2", "title": "GCC Pass 2", "lfs_ref": "LFS 12.2 Ch. 6.18", "script": "build/common/temp-system/17-gcc-pass2.sh", "summary": "Target-native GCC C/C++ with /usr/bin/cc symlink."},
]


def load_temp_sources(repo_root: Path) -> dict[str, Any]:
    manifest_path = repo_root / "build" / "common" / "temp-system-sources.json"
    if not manifest_path.is_file():
        raise ConfigError(f"Temp system source manifest missing: {manifest_path}")
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    if data.get("schema_version") != 1 or not isinstance(data.get("packages"), list):
        raise ConfigError(f"Malformed temp system source manifest: {manifest_path}")
    return data


def build_temp_system_plan(repo_root: Path, arch: str) -> dict[str, Any]:
    bundle = load_build_bundle(repo_root, arch)
    target_arch = bundle["target"]["arch"]
    host_report = inspect_host(repo_root)
    manifest = load_temp_sources(repo_root)

    stamps_dir = repo_root / "build" / "work" / target_arch / "stamps"
    sources_dir = repo_root / "build" / "work" / target_arch / "sources"

    missing_phase2 = [
        s["id"] for s in TOOLCHAIN_STEPS if not (stamps_dir / f"{s['id']}.done").is_file()
    ]

    steps = []
    for step in TEMP_SYSTEM_STEPS:
        stamp_file = stamps_dir / f"temp-{step['id']}.done"
        script_path = repo_root / step["script"]
        steps.append({
            **step,
            "script_exists": script_path.is_file(),
            "completed": stamp_file.is_file(),
            "command": f"{step['script']} {target_arch}",
        })

    sources = []
    for pkg in manifest["packages"]:
        filename = str(pkg.get("filename", ""))
        sha256 = str(pkg.get("sha256", "UNPINNED"))
        pinned = bool(SHA256_RE.match(sha256))
        present = (sources_dir / filename).is_file() if filename else False
        sources.append({
            "name": pkg.get("name"),
            "version": pkg.get("version"),
            "filename": filename,
            "url": pkg.get("url"),
            "signature_url": pkg.get("signature_url"),
            "sha256": sha256,
            "checksum_pinned": pinned,
            "tarball_present": present,
            "used_in": pkg.get("used_in", []),
        })

    blockers: list[str] = []
    if missing_phase2:
        blockers.append(
            f"Phase 2 cross-toolchain incomplete (missing {len(missing_phase2)} stamp(s)): {', '.join(missing_phase2)}"
        )
    if host_report["host"]["is_root"]:
        blockers.append("Running as root (UID 0); non-root build user required.")
    if host_report["summary"]["missing_required"]:
        blockers.append(
            f"Missing required host tools: {', '.join(host_report['summary']['missing_required'])}"
        )
    bin_sh = host_report["host"]["bin_sh"]
    if bin_sh["exists"] and not bin_sh["is_bash"]:
        blockers.append(f"/bin/sh resolves to {bin_sh['target']}, not bash.")

    unpinned = [s["name"] for s in sources if not s["checksum_pinned"]]
    if unpinned:
        blockers.append(f"Unpinned source SHA-256 digests in temp-system-sources.json ({len(unpinned)} packages).")

    missing_tarballs = [s["filename"] for s in sources if not s["tarball_present"]]
    if missing_tarballs:
        blockers.append(
            f"Missing {len(missing_tarballs)} source tarball(s) in build/work/{target_arch}/sources/"
        )

    return {
        "phase": 3,
        "arch": target_arch,
        "target_triplet": bundle["target"]["triplet"],
        "sysroot_dir": bundle["paths"]["sysroot_dir"],
        "entry_script": f"build/{target_arch}/temp-system.sh",
        "phase2_ready": len(missing_phase2) == 0,
        "missing_phase2_stamps": missing_phase2,
        "ready_to_execute": len(blockers) == 0,
        "blockers": blockers,
        "steps": steps,
        "sources": sources,
    }


def run_temp_system_build(repo_root: Path, arch: str, step_id: str | None, execute: bool) -> int:
    plan = build_temp_system_plan(repo_root, arch)
    if step_id:
        selected = [s for s in plan["steps"] if s["id"] == step_id]
        if not selected:
            valid = ", ".join(s["id"] for s in plan["steps"])
            raise ConfigError(f"Unknown temp-system step '{step_id}'. Valid steps: {valid}")
    else:
        selected = plan["steps"]

    if not execute:
        print(f"[jbuild temp-system] Dry-run plan for {plan['arch']} ({plan['target_triplet']})")
        for s in selected:
            state = "DONE" if s["completed"] else "TODO"
            print(f"  [{state}] {s['command']}  ({s['lfs_ref']})")
        if plan["blockers"]:
            print("\nExecution blockers detected:")
            for blocker in plan["blockers"]:
                print(f"  - {blocker}")
        return 0

    if plan["blockers"]:
        print("[jbuild temp-system] Refusing to execute compile: prerequisites not met:", flush=True)
        for blocker in plan["blockers"]:
            print(f"  - {blocker}", flush=True)
        return 2

    for s in selected:
        script_path = repo_root / s["script"]
        completed = subprocess.run([str(script_path), plan["arch"]], cwd=repo_root, check=False)
        if completed.returncode != 0:
            return completed.returncode
    return 0
