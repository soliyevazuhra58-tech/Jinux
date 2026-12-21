"""Phase 5 System Initialization planner, verifier, and runner."""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from typing import Any

from base_system import BASE_SYSTEM_STEPS
from config import ConfigError, load_build_bundle
from env_check import inspect_host
from temp_system import TEMP_SYSTEM_STEPS
from toolchain import TOOLCHAIN_STEPS

SHA256_RE = re.compile(r"^[a-f0-9]{64}$")

REQUIRED_PHASE4_STAMP_IDS = (
    "01-fhs-layout",
    "03-kernel",
    "04-core-glibc-toolchain",
    "05-core-userland",
    "06-base-verify",
)

SYSTEM_INIT_STEPS: list[dict[str, str]] = [
    {
        "id": "01-systemd",
        "title": "systemd 256.4 & Presets",
        "lfs_ref": "LFS 12.2 Ch. 8.75",
        "script": "build/common/system-init/01-systemd.sh",
        "summary": "Builds systemd via meson/ninja; installs journald, resolved, presets, and multi-user default target.",
    },
    {
        "id": "02-networking",
        "title": "iproute2 & nftables",
        "lfs_ref": "LFS 12.2 Ch. 8.69",
        "script": "build/common/system-init/02-networking.sh",
        "summary": "Builds iproute2 and nftables; installs systemd-networkd profile and default-deny nftables ruleset.",
    },
    {
        "id": "03-users-security",
        "title": "Users & Security Baseline",
        "lfs_ref": "Jinux Hardening",
        "script": "build/common/system-init/03-users-security.sh",
        "summary": "Configures wheel group, YESCRYPT login.defs, shadow perms, locked root, zero hardcoded passwords.",
    },
    {
        "id": "04-openssh",
        "title": "Hardened OpenSSH 9.8p1",
        "lfs_ref": "BLFS 12.2",
        "script": "build/common/system-init/04-openssh.sh",
        "summary": "Builds OpenSSH with sshd privsep user; installs hardened sshd_config and keeps sshd disabled by default.",
    },
    {
        "id": "05-bootloader-grub",
        "title": "GRUB 2.12 UEFI Config",
        "lfs_ref": "LFS 12.2 Ch. 8.59",
        "script": "build/common/system-init/05-bootloader-grub.sh",
        "summary": "Builds GRUB EFI tools and renders /boot/grub/grub.cfg from arch template (never writes host ESP/MBR).",
    },
    {
        "id": "06-system-verify",
        "title": "System Init Verification",
        "lfs_ref": "Jinux Gate",
        "script": "build/common/system-init/06-system-verify.sh",
        "summary": "Verifies systemd presets, networkd, nftables, login.defs, hardened sshd_config, sshd disabled, and grub.cfg.",
    },
]


def load_sysinit_sources(repo_root: Path) -> dict[str, Any]:
    manifest_path = repo_root / "build" / "common" / "system-init-sources.json"
    if not manifest_path.is_file():
        raise ConfigError(f"System initialization source manifest missing: {manifest_path}")
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    if data.get("schema_version") != 1 or not isinstance(data.get("packages"), list):
        raise ConfigError(f"Malformed system initialization source manifest: {manifest_path}")
    return data


def build_system_init_plan(repo_root: Path, arch: str) -> dict[str, Any]:
    bundle = load_build_bundle(repo_root, arch)
    target_arch = bundle["target"]["arch"]
    host_report = inspect_host(repo_root)
    manifest = load_sysinit_sources(repo_root)

    stamps_dir = repo_root / "build" / "work" / target_arch / "stamps"
    sources_dir = repo_root / "build" / "work" / target_arch / "sources"

    missing_phase2 = [
        s["id"] for s in TOOLCHAIN_STEPS if not (stamps_dir / f"{s['id']}.done").is_file()
    ]
    missing_phase3 = [
        s["id"] for s in TEMP_SYSTEM_STEPS if not (stamps_dir / f"temp-{s['id']}.done").is_file()
    ]
    missing_phase4 = [
        sid for sid in REQUIRED_PHASE4_STAMP_IDS if not (stamps_dir / f"base-{sid}.done").is_file()
    ]

    steps = []
    for step in SYSTEM_INIT_STEPS:
        stamp_file = stamps_dir / f"sysinit-{step['id']}.done"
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
            f"Phase 2 cross-toolchain incomplete ({len(missing_phase2)}/{len(TOOLCHAIN_STEPS)} stamps missing)."
        )
    if missing_phase3:
        blockers.append(
            f"Phase 3 temporary system incomplete ({len(missing_phase3)}/{len(TEMP_SYSTEM_STEPS)} stamps missing)."
        )
    if missing_phase4:
        blockers.append(
            f"Phase 4 base system incomplete ({len(missing_phase4)}/{len(REQUIRED_PHASE4_STAMP_IDS)} required stamps missing)."
        )
    if host_report["summary"]["missing_required"]:
        blockers.append(
            f"Missing required host tools: {', '.join(host_report['summary']['missing_required'])}"
        )
    bin_sh = host_report["host"]["bin_sh"]
    if bin_sh["exists"] and not bin_sh["is_bash"]:
        blockers.append(f"/bin/sh resolves to {bin_sh['target']}, not bash.")

    unpinned = [s["name"] for s in sources if not s["checksum_pinned"]]
    if unpinned:
        blockers.append(
            f"Unpinned SHA-256 digests in system-init-sources.json ({len(unpinned)} package(s))."
        )

    missing_tarballs = [s["filename"] for s in sources if not s["tarball_present"]]
    if missing_tarballs:
        blockers.append(
            f"Missing {len(missing_tarballs)} source tarball(s) in build/work/{target_arch}/sources/."
        )

    config_assets = [
        "configs/systemd/journald.conf",
        "configs/systemd/resolved.conf",
        "init/systemd/90-jinux-default.preset",
        "configs/networking/10-ethernet.network",
        "configs/networking/nftables.conf",
        "init/ssh/sshd_config",
        f"init/grub/grub-{target_arch}.cfg.template",
    ]

    return {
        "phase": 5,
        "target": "system",
        "arch": target_arch,
        "target_triplet": bundle["target"]["triplet"],
        "grub_platform": bundle["target"]["grub_platform"],
        "grub_template": f"init/grub/grub-{target_arch}.cfg.template",
        "sysroot_dir": bundle["paths"]["sysroot_dir"],
        "entry_script": f"build/{target_arch}/system-init.sh",
        "phase2_ready": len(missing_phase2) == 0,
        "phase3_ready": len(missing_phase3) == 0,
        "phase4_ready": len(missing_phase4) == 0,
        "phase4_total_steps": len(BASE_SYSTEM_STEPS),
        "missing_phase2_stamps": missing_phase2,
        "missing_phase3_stamps": missing_phase3,
        "missing_phase4_stamps": missing_phase4,
        "config_assets": [
            {"path": p, "exists": (repo_root / p).is_file()} for p in config_assets
        ],
        "ready_to_execute": len(blockers) == 0,
        "blockers": blockers,
        "steps": steps,
        "sources": sources,
    }


def run_system_init_build(
    repo_root: Path,
    arch: str,
    step_id: str | None,
    execute: bool,
) -> int:
    plan = build_system_init_plan(repo_root, arch)
    if step_id:
        selected = [s for s in plan["steps"] if s["id"] == step_id]
        if not selected:
            valid = ", ".join(s["id"] for s in plan["steps"])
            raise ConfigError(f"Unknown system-init step '{step_id}'. Valid steps: {valid}")
    else:
        selected = plan["steps"]

    if not execute:
        print(f"[jbuild build system] Dry-run plan for {plan['arch']} ({plan['target_triplet']})")
        print(f"  GRUB target : {plan['grub_platform']} ({plan['grub_template']})")
        for s in selected:
            state = "DONE" if s["completed"] else "TODO"
            print(f"  [{state}] {s['command']}  ({s['lfs_ref']})")
        if plan["blockers"]:
            print("\nExecution blockers detected:")
            for blocker in plan["blockers"]:
                print(f"  - {blocker}")
        return 0

    if plan["blockers"]:
        print("[jbuild build system] Refusing to execute compile: prerequisites not met:", flush=True)
        for blocker in plan["blockers"]:
            print(f"  - {blocker}", flush=True)
        return 2

    for s in selected:
        script_path = repo_root / s["script"]
        completed = subprocess.run([str(script_path), plan["arch"]], cwd=repo_root, check=False)
        if completed.returncode != 0:
            return completed.returncode
    return 0
