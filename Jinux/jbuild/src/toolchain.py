"""Phase 2 Cross-Toolchain planner, verifier, and runner for JBuild."""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from typing import Any

from config import ConfigError, load_build_bundle
from env_check import inspect_host

SHA256_RE = re.compile(r"^[a-f0-9]{64}$")

TOOLCHAIN_STEPS: list[dict[str, str]] = [
    {
        "id": "01-binutils-pass1",
        "title": "Binutils Pass 1",
        "lfs_ref": "LFS 12.2 Ch. 5.2",
        "script": "build/common/toolchain/01-binutils-pass1.sh",
        "summary": "Cross-assembler, cross-linker, and binary utilities targeting $JINUX_TGT.",
    },
    {
        "id": "02-gcc-pass1",
        "title": "GCC Pass 1",
        "lfs_ref": "LFS 12.2 Ch. 5.3",
        "script": "build/common/toolchain/02-gcc-pass1.sh",
        "summary": "Bare static C/C++ cross-compiler with bundled GMP, MPFR, MPC and rebuilt limits.h.",
    },
    {
        "id": "03-linux-headers",
        "title": "Linux API Headers",
        "lfs_ref": "LFS 12.2 Ch. 5.4",
        "script": "build/common/toolchain/03-linux-headers.sh",
        "summary": "Sanitized Linux kernel UAPI headers installed into $JINUX_SYSROOT/usr/include.",
    },
    {
        "id": "04-glibc",
        "title": "GNU C Library (glibc)",
        "lfs_ref": "LFS 12.2 Ch. 5.5",
        "script": "build/common/toolchain/04-glibc.sh",
        "summary": "Target glibc, dynamic linker symlinks, ldd patch, and readelf sanity verification.",
    },
    {
        "id": "05-libstdc++",
        "title": "Libstdc++ (Pass 1)",
        "lfs_ref": "LFS 12.2 Ch. 5.6",
        "script": "build/common/toolchain/05-libstdc++.sh",
        "summary": "Target C++ standard library built from GCC tree with DESTDIR=$JINUX_SYSROOT.",
    },
]


def load_toolchain_sources(repo_root: Path) -> dict[str, Any]:
    """Load and minimally validate build/common/toolchain-sources.json."""
    manifest_path = repo_root / "build" / "common" / "toolchain-sources.json"
    if not manifest_path.is_file():
        raise ConfigError(f"Toolchain source manifest missing: {manifest_path}")
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    if data.get("schema_version") != 1 or not isinstance(data.get("packages"), list):
        raise ConfigError(f"Malformed toolchain source manifest: {manifest_path}")
    return data


def _source_status(repo_root: Path, arch: str) -> list[dict[str, Any]]:
    manifest = load_toolchain_sources(repo_root)
    sources_dir = repo_root / "build" / "work" / arch / "sources"
    results: list[dict[str, Any]] = []
    for pkg in manifest["packages"]:
        filename = str(pkg.get("filename", ""))
        sha256 = str(pkg.get("sha256", "UNPINNED"))
        pinned = bool(SHA256_RE.match(sha256))
        present = (sources_dir / filename).is_file() if filename else False
        results.append({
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
    return results


def build_toolchain_plan(repo_root: Path, arch: str) -> dict[str, Any]:
    """Build a complete Phase 2 execution plan plus live readiness gate evaluation."""
    bundle = load_build_bundle(repo_root, arch)
    target_arch = bundle["target"]["arch"]
    host_report = inspect_host(repo_root)
    sources = _source_status(repo_root, target_arch)

    stamps_dir = repo_root / "build" / "work" / target_arch / "stamps"
    steps = []
    for step in TOOLCHAIN_STEPS:
        stamp_file = stamps_dir / f"{step['id']}.done"
        script_path = repo_root / step["script"]
        steps.append({
            **step,
            "script_exists": script_path.is_file(),
            "completed": stamp_file.is_file(),
            "command": f"{step['script']} {target_arch}",
        })

    blockers: list[str] = []
    if host_report["host"]["is_root"]:
        blockers.append("Running as root (UID 0); non-root build user required.")
    if host_report["summary"]["missing_required"]:
        missing = ", ".join(host_report["summary"]["missing_required"])
        blockers.append(f"Missing required host tools: {missing}")
    bin_sh = host_report["host"]["bin_sh"]
    if bin_sh["exists"] and not bin_sh["is_bash"]:
        blockers.append(f"/bin/sh resolves to {bin_sh['target']}, not bash.")

    unpinned = [s["name"] for s in sources if not s["checksum_pinned"]]
    if unpinned:
        blockers.append(f"Unpinned source SHA-256 digests in toolchain-sources.json: {', '.join(unpinned)}")

    missing_tarballs = [s["filename"] for s in sources if not s["tarball_present"]]
    if missing_tarballs:
        blockers.append(
            f"Missing {len(missing_tarballs)} source tarball(s) in build/work/{target_arch}/sources/"
        )

    return {
        "phase": 2,
        "arch": target_arch,
        "target_triplet": bundle["target"]["triplet"],
        "kernel_arch": bundle["target"]["kernel_arch"],
        "sysroot_dir": bundle["paths"]["sysroot_dir"],
        "toolchain_dir": bundle["paths"]["toolchain_dir"],
        "entry_script": f"build/{target_arch}/toolchain.sh",
        "ready_to_execute": len(blockers) == 0,
        "blockers": blockers,
        "host_summary": host_report["summary"],
        "steps": steps,
        "sources": sources,
    }


def run_toolchain_build(repo_root: Path, arch: str, step_id: str | None, execute: bool) -> int:
    """Dry-run or strictly gated execution of Phase 2 cross-toolchain scripts."""
    plan = build_toolchain_plan(repo_root, arch)
    if step_id:
        matching = [s for s in plan["steps"] if s["id"] == step_id]
        if not matching:
            valid = ", ".join(s["id"] for s in plan["steps"])
            raise ConfigError(f"Unknown toolchain step '{step_id}'. Valid steps: {valid}")
        selected_steps = matching
    else:
        selected_steps = plan["steps"]

    if not execute:
        print(f"[jbuild toolchain] Dry-run plan for {plan['arch']} ({plan['target_triplet']})")
        for s in selected_steps:
            state = "DONE" if s["completed"] else "TODO"
            print(f"  [{state}] {s['command']}  ({s['lfs_ref']})")
        if plan["blockers"]:
            print("\nExecution blockers detected:")
            for blocker in plan["blockers"]:
                print(f"  - {blocker}")
        return 0

    if plan["blockers"]:
        print("[jbuild toolchain] Refusing to execute compile: prerequisites not met:", flush=True)
        for blocker in plan["blockers"]:
            print(f"  - {blocker}", flush=True)
        return 2

    for s in selected_steps:
        script_path = repo_root / s["script"]
        completed = subprocess.run([str(script_path), plan["arch"]], cwd=repo_root, check=False)
        if completed.returncode != 0:
            return completed.returncode
    return 0
