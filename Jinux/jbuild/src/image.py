"""Phase 9 Bootable UEFI Disk Image planner, verifier, and runner."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from typing import Any

from config import load_build_bundle
from system_init import SYSTEM_INIT_STEPS
from temp_system import TEMP_SYSTEM_STEPS
from toolchain import TOOLCHAIN_STEPS

REQUIRED_IMAGE_TOOLS = ("truncate", "parted", "mkfs.vfat", "mkfs.ext4", "losetup", "grub-install", "sha256sum")
REQUIRED_PHASE4_STAMPS = (
    "01-fhs-layout",
    "03-kernel",
    "04-core-glibc-toolchain",
    "05-core-userland",
    "06-base-verify",
)


def build_image_plan(repo_root: Path, arch: str, size_mb: int = 4096) -> dict[str, Any]:
    bundle = load_build_bundle(repo_root, arch)
    target_arch = bundle["target"]["arch"]
    version = bundle["jinux_version"]
    stamps_dir = repo_root / "build" / "work" / target_arch / "stamps"
    sysroot_dir = Path(bundle["paths"]["sysroot_dir"])
    if not sysroot_dir.is_absolute():
        sysroot_dir = repo_root / sysroot_dir

    efi_binary = "EFI/BOOT/BOOTX64.EFI" if target_arch == "x86_64" else "EFI/BOOT/BOOTAA64.EFI"
    image_path = f"releases/{target_arch}/jinux-{version}-{target_arch}.img"

    missing_p2 = [s["id"] for s in TOOLCHAIN_STEPS if not (stamps_dir / f"{s['id']}.done").is_file()]
    missing_p3 = [s["id"] for s in TEMP_SYSTEM_STEPS if not (stamps_dir / f"temp-{s['id']}.done").is_file()]
    missing_p4 = [sid for sid in REQUIRED_PHASE4_STAMPS if not (stamps_dir / f"base-{sid}.done").is_file()]
    missing_p5 = [s["id"] for s in SYSTEM_INIT_STEPS if not (stamps_dir / f"sysinit-{s['id']}.done").is_file()]

    tool_status = [{"command": t, "found": shutil.which(t) is not None} for t in REQUIRED_IMAGE_TOOLS]
    missing_tools = [t["command"] for t in tool_status if not t["found"]]

    grub_cfg_exists = (sysroot_dir / "boot" / "grub" / "grub.cfg").is_file()
    output_exists = (repo_root / image_path).is_file()

    blockers: list[str] = []
    if missing_p2:
        blockers.append(f"Phase 2 cross-toolchain incomplete ({len(missing_p2)}/{len(TOOLCHAIN_STEPS)} stamps missing).")
    if missing_p3:
        blockers.append(f"Phase 3 temporary system incomplete ({len(missing_p3)}/{len(TEMP_SYSTEM_STEPS)} stamps missing).")
    if missing_p4:
        blockers.append(f"Phase 4 base system incomplete ({len(missing_p4)}/{len(REQUIRED_PHASE4_STAMPS)} stamps missing).")
    if missing_p5:
        blockers.append(f"Phase 5 system initialization incomplete ({len(missing_p5)}/{len(SYSTEM_INIT_STEPS)} stamps missing).")
    if missing_tools:
        blockers.append(f"Missing required image tools: {', '.join(missing_tools)}")
    if not grub_cfg_exists:
        blockers.append("Staged rootfs missing /boot/grub/grub.cfg.")

    return {
        "phase": 9,
        "arch": target_arch,
        "version": version,
        "grub_platform": bundle["target"]["grub_platform"],
        "efi_binary": efi_binary,
        "image_path": image_path,
        "output_exists": output_exists,
        "size_mb": size_mb,
        "esp_size_mb": 512,
        "root_fs": "ext4",
        "root_label": "JINUX_ROOT",
        "esp_label": "JINUX_EFI",
        "entry_script": f"build/{target_arch}/image.sh",
        "installer_script": "installer/jinux-install.sh",
        "tools": tool_status,
        "stamps": {
            "phase2_missing": len(missing_p2),
            "phase2_total": len(TOOLCHAIN_STEPS),
            "phase3_missing": len(missing_p3),
            "phase3_total": len(TEMP_SYSTEM_STEPS),
            "phase4_missing": len(missing_p4),
            "phase4_total": len(REQUIRED_PHASE4_STAMPS),
            "phase5_missing": len(missing_p5),
            "phase5_total": len(SYSTEM_INIT_STEPS),
        },
        "ready_to_execute": len(blockers) == 0,
        "blockers": blockers,
    }


def run_image_build(repo_root: Path, arch: str, size_mb: int, execute: bool) -> int:
    plan = build_image_plan(repo_root, arch, size_mb=size_mb)
    if not execute:
        print(f"[jbuild image] Dry-run plan for {plan['arch']} ({plan['grub_platform']})")
        print(f"  Output      : {plan['image_path']} ({plan['size_mb']} MiB GPT)")
        print(f"  Partitions  : {plan['esp_size_mb']} MiB FAT32 ({plan['esp_label']}) + {plan['root_fs']} ({plan['root_label']})")
        print(f"  EFI binary  : /{plan['efi_binary']}")
        print(f"  Installer   : {plan['installer_script']}")
        if plan["blockers"]:
            print("\nExecution blockers detected:")
            for blocker in plan["blockers"]:
                print(f"  - {blocker}")
        return 0

    if plan["blockers"]:
        print("[jbuild image] Refusing to assemble disk image: prerequisites not met:", flush=True)
        for blocker in plan["blockers"]:
            print(f"  - {blocker}", flush=True)
        return 2

    script = repo_root / plan["entry_script"]
    completed = subprocess.run(
        [str(script), "--size-mb", str(size_mb), "--execute"],
        cwd=repo_root,
        check=False,
    )
    return completed.returncode
