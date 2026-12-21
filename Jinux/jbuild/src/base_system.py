"""Phase 4 Jinux Base System & Linux Kernel planner, verifier, and runner."""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from typing import Any

from config import ConfigError, load_build_bundle
from env_check import inspect_host
from temp_system import TEMP_SYSTEM_STEPS
from toolchain import TOOLCHAIN_STEPS

SHA256_RE = re.compile(r"^[a-f0-9]{64}$")

BASE_SYSTEM_STEPS: list[dict[str, str]] = [
    {
        "id": "01-fhs-layout",
        "title": "FHS Layout & Identity",
        "lfs_ref": "LFS 12.2 Ch. 7.5–7.6",
        "script": "build/common/base-system/01-fhs-layout.sh",
        "summary": "Merged-/usr FHS dirs, symlinks, /etc/os-release, fstab, passwd, group.",
    },
    {
        "id": "02-prepare-chroot",
        "title": "Virtual Kernel FS Mount",
        "lfs_ref": "LFS 12.2 Ch. 7.3",
        "script": "build/common/base-system/02-prepare-chroot.sh",
        "summary": "Explicit root boundary mounting /dev, devpts, /proc, /sys, /run (dry-run default).",
    },
    {
        "id": "03-kernel",
        "title": "Linux Kernel 6.10.5",
        "lfs_ref": "LFS 12.2 Ch. 10.3",
        "script": "build/common/base-system/03-kernel.sh",
        "summary": "Merges configs/kernel/<arch>.config.template, compiles image & modules.",
    },
    {
        "id": "04-core-glibc-toolchain",
        "title": "Native glibc, Binutils, GCC",
        "lfs_ref": "LFS 12.2 Ch. 8.5–8.29",
        "script": "build/common/base-system/04-core-glibc-toolchain.sh",
        "summary": "Final hardened native toolchain pass (requires Jinux chroot).",
    },
    {
        "id": "05-core-userland",
        "title": "Core Base Userland",
        "lfs_ref": "LFS 12.2 Ch. 8",
        "script": "build/common/base-system/05-core-userland.sh",
        "summary": "Bash, Coreutils, Make, util-linux, e2fsprogs, kmod, procps-ng, shadow.",
    },
    {
        "id": "06-base-verify",
        "title": "Base Rootfs Verification",
        "lfs_ref": "Jinux Gate",
        "script": "build/common/base-system/06-base-verify.sh",
        "summary": "Checks FHS symlinks, os-release, fstab, kernel image, config, and modules.",
    },
]


def load_base_sources(repo_root: Path) -> dict[str, Any]:
    manifest_path = repo_root / "build" / "common" / "base-system-sources.json"
    if not manifest_path.is_file():
        raise ConfigError(f"Base system source manifest missing: {manifest_path}")
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    if data.get("schema_version") != 1 or not isinstance(data.get("packages"), list):
        raise ConfigError(f"Malformed base system source manifest: {manifest_path}")
    return data


def build_base_system_plan(repo_root: Path, arch: str, target: str = "base") -> dict[str, Any]:
    bundle = load_build_bundle(repo_root, arch)
    target_arch = bundle["target"]["arch"]
    host_report = inspect_host(repo_root)
    manifest = load_base_sources(repo_root)

    stamps_dir = repo_root / "build" / "work" / target_arch / "stamps"
    sources_dir = repo_root / "build" / "work" / target_arch / "sources"

    missing_phase2 = [
        s["id"] for s in TOOLCHAIN_STEPS if not (stamps_dir / f"{s['id']}.done").is_file()
    ]
    missing_phase3 = [
        s["id"] for s in TEMP_SYSTEM_STEPS if not (stamps_dir / f"temp-{s['id']}.done").is_file()
    ]

    filtered_steps = (
        [s for s in BASE_SYSTEM_STEPS if s["id"] == "03-kernel"]
        if target == "kernel"
        else BASE_SYSTEM_STEPS
    )

    steps = []
    for step in filtered_steps:
        stamp_file = stamps_dir / f"base-{step['id']}.done"
        script_path = repo_root / step["script"]
        steps.append({
            **step,
            "script_exists": script_path.is_file(),
            "completed": stamp_file.is_file(),
            "command": f"{step['script']} {target_arch}",
        })

    sources = []
    for pkg in manifest["packages"]:
        if target == "kernel" and pkg.get("name") != "linux":
            continue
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
        blockers.append(f"Phase 2 cross-toolchain incomplete ({len(missing_phase2)}/5 stamps missing).")
    if missing_phase3:
        blockers.append(f"Phase 3 temporary system incomplete ({len(missing_phase3)}/17 stamps missing).")
    if host_report["summary"]["missing_required"]:
        blockers.append(
            f"Missing required host tools: {', '.join(host_report['summary']['missing_required'])}"
        )
    bin_sh = host_report["host"]["bin_sh"]
    if bin_sh["exists"] and not bin_sh["is_bash"]:
        blockers.append(f"/bin/sh resolves to {bin_sh['target']}, not bash.")

    unpinned = [s["name"] for s in sources if not s["checksum_pinned"]]
    if unpinned:
        blockers.append(f"Unpinned SHA-256 digests in base-system-sources.json ({len(unpinned)} package(s)).")

    missing_tarballs = [s["filename"] for s in sources if not s["tarball_present"]]
    if missing_tarballs:
        blockers.append(f"Missing {len(missing_tarballs)} source tarball(s) in build/work/{target_arch}/sources/.")

    return {
        "phase": 4,
        "target": target,
        "arch": target_arch,
        "target_triplet": bundle["target"]["triplet"],
        "kernel_arch": bundle["target"]["kernel_arch"],
        "kernel_image": bundle["target"]["kernel_image"],
        "kernel_fragment": bundle["target"]["kernel_config_template"],
        "sysroot_dir": bundle["paths"]["sysroot_dir"],
        "entry_script": f"build/{target_arch}/base-system.sh",
        "phase2_ready": len(missing_phase2) == 0,
        "phase3_ready": len(missing_phase3) == 0,
        "missing_phase2_stamps": missing_phase2,
        "missing_phase3_stamps": missing_phase3,
        "ready_to_execute": len(blockers) == 0,
        "blockers": blockers,
        "steps": steps,
        "sources": sources,
    }


def run_base_system_build(
    repo_root: Path,
    arch: str,
    target: str,
    step_id: str | None,
    execute: bool,
) -> int:
    plan = build_base_system_plan(repo_root, arch, target=target)
    if step_id:
        selected = [s for s in plan["steps"] if s["id"] == step_id]
        if not selected:
            valid = ", ".join(s["id"] for s in plan["steps"])
            raise ConfigError(f"Unknown base-system step '{step_id}'. Valid steps: {valid}")
    else:
        selected = plan["steps"]

    if not execute:
        print(f"[jbuild build {target}] Dry-run plan for {plan['arch']} ({plan['target_triplet']})")
        for s in selected:
            state = "DONE" if s["completed"] else "TODO"
            print(f"  [{state}] {s['command']}  ({s['lfs_ref']})")
        if plan["blockers"]:
            print("\nExecution blockers detected:")
            for blocker in plan["blockers"]:
                print(f"  - {blocker}")
        return 0

    if plan["blockers"]:
        print(f"[jbuild build {target}] Refusing to execute compile: prerequisites not met:", flush=True)
        for blocker in plan["blockers"]:
            print(f"  - {blocker}", flush=True)
        return 2

    for s in selected:
        script_path = repo_root / s["script"]
        completed = subprocess.run([str(script_path), plan["arch"]], cwd=repo_root, check=False)
        if completed.returncode != 0:
            return completed.returncode
    return 0
