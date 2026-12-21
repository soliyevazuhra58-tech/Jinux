"""Command-line interface for JBuild (Phase 10 — Testing & Release)."""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

from base_system import build_base_system_plan, run_base_system_build
from config import ConfigError, find_repo_root, load_build_bundle, validate_arch
from constants import CURRENT_PHASE, SUPPORTED_ARCHES
from env_check import inspect_host
from image import build_image_plan, run_image_build
from system_init import build_system_init_plan, run_system_init_build
from temp_system import build_temp_system_plan, run_temp_system_build
from testing import run_test_command
from toolchain import build_toolchain_plan, run_toolchain_build


def _phase_not_ready(command: str, target_phase: int, reason: str) -> int:
    print(
        f"[jbuild] '{command}' is scheduled for Phase {target_phase} (current phase: {CURRENT_PHASE}).\n"
        f"Reason: {reason}\n"
        f"No build actions were executed and no output artifacts were created.",
        file=sys.stderr,
    )
    return 2


def cmd_init(args: argparse.Namespace, repo_root: Path) -> int:
    dirs = [
        repo_root / "build" / "work",
        repo_root / "build" / "out",
        repo_root / "build" / "logs",
    ]
    for arch in SUPPORTED_ARCHES:
        dirs.extend([
            repo_root / "build" / "work" / arch / "sources",
            repo_root / "build" / "work" / arch / "toolchain",
            repo_root / "build" / "work" / arch / "obj",
            repo_root / "build" / "work" / arch / "stamps",
            repo_root / "build" / "out" / arch,
            repo_root / "build" / "logs" / arch,
            repo_root / "rootfs" / "staging" / arch,
        ])

    if args.dry_run:
        print(f"[jbuild init --dry-run] Repository root: {repo_root}")
        for d in dirs:
            print(f"  would ensure: {d.relative_to(repo_root)}")
        return 0

    for d in dirs:
        d.mkdir(parents=True, exist_ok=True)
    print(f"[jbuild init] Initialized Jinux workspace directories under {repo_root}")
    return 0


def cmd_configure(args: argparse.Namespace, repo_root: Path) -> int:
    bundle = load_build_bundle(repo_root, args.arch)
    output_text = json.dumps(bundle, indent=2, sort_keys=True) + "\n"

    if args.dry_run or args.json:
        print(output_text, end="")
        return 0

    out_path = repo_root / "build" / "work" / bundle["target"]["arch"] / "jbuild-config.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(output_text, encoding="utf-8")
    print(f"[jbuild configure] Wrote target configuration: {out_path.relative_to(repo_root)}")
    return 0


def cmd_doctor(args: argparse.Namespace, repo_root: Path) -> int:
    report = inspect_host(repo_root)
    if args.json:
        print(json.dumps(report, indent=2))
        return 0

    host = report["host"]
    summary = report["summary"]
    print("Jinux Host Environment Diagnostics (jbuild doctor)")
    print("=" * 56)
    print(f"OS           : {host['os_name']}")
    print(f"Kernel       : {host['system']} {host['release']} ({host['machine']})")
    print(f"Python       : {host['python_version']}")
    print(f"Termux       : {'yes' if host['is_termux'] else 'no'}")
    print(f"UID / Root   : euid={host['euid']} ({'ROOT - UNSAFE' if host['is_root'] else 'non-root ok'})")
    print(f"CPU / RAM    : {host['cpu_count']} cores / {host['ram_total_gb']} GiB")
    print(f"Disk Free    : {host['disk_free_gb']} GiB free of {host['disk_total_gb']} GiB")
    print(f"/bin/sh      : {host['bin_sh']['target']} ({'bash ok' if host['bin_sh']['is_bash'] else 'not bash'})")
    print()
    print(f"Required tools found : {summary['required_found']}/{summary['required_total']}")
    print(f"Optional tools found : {summary['optional_found']}/{summary['optional_total']}")
    print(f"Phase 2 ready        : {'yes' if summary['ready_for_phase2'] else 'no'}")
    print()
    for tool in report["tools"]:
        tag = "OK  " if tool["found"] else ("MISS" if tool["required"] else "OPT ")
        detail = tool["version"] if tool["found"] else tool["requirement"]
        print(f"  [{tag}] {tool['command']:<20} {detail}")
    if report["warnings"]:
        print("\nWarnings:")
        for warning in report["warnings"]:
            print(f"  - {warning}")
    return 0


def cmd_toolchain(args: argparse.Namespace, repo_root: Path) -> int:
    action = args.tc_action
    arch = args.arch
    if action == "plan":
        plan = build_toolchain_plan(repo_root, arch)
        if args.json:
            print(json.dumps(plan, indent=2))
            return 0
        print(f"Jinux Phase 2 Cross-Toolchain Plan — {plan['arch']} ({plan['target_triplet']})")
        print("=" * 68)
        print(f"Kernel ARCH  : {plan['kernel_arch']}")
        print(f"Toolchain    : {plan['toolchain_dir']}")
        print(f"Sysroot      : {plan['sysroot_dir']}")
        print(f"Entry Script : {plan['entry_script']}")
        print(f"Ready        : {'yes' if plan['ready_to_execute'] else 'no'}")
        print("\nPipeline Steps:")
        for step in plan["steps"]:
            status = "DONE" if step["completed"] else "TODO"
            print(f"  [{status}] {step['id']:<18} {step['lfs_ref']:<18} {step['title']}")
        print("\nSource Packages:")
        for src in plan["sources"]:
            pin = "PINNED  " if src["checksum_pinned"] else "UNPINNED"
            tar = "PRESENT" if src["tarball_present"] else "MISSING"
            print(f"  [{pin}] [{tar}] {src['filename']}")
        if plan["blockers"]:
            print("\nBlockers before compilation can execute:")
            for blocker in plan["blockers"]:
                print(f"  - {blocker}")
        return 0

    if action == "verify-env":
        plan = build_toolchain_plan(repo_root, arch)
        if args.json:
            print(json.dumps({"arch": plan["arch"], "ready": plan["ready_to_execute"], "blockers": plan["blockers"]}, indent=2))
        elif plan["ready_to_execute"]:
            print(f"[jbuild toolchain verify-env] {plan['arch']}: ALL PREREQUISITES MET.")
        else:
            print(f"[jbuild toolchain verify-env] {plan['arch']}: NOT READY ({len(plan['blockers'])} blocker(s)):")
            for blocker in plan["blockers"]:
                print(f"  - {blocker}")
        return 0 if plan["ready_to_execute"] else 2

    if action == "build":
        return run_toolchain_build(repo_root, arch, step_id=args.step, execute=args.execute)

    raise ConfigError(f"Unknown toolchain action: {action}")


def cmd_clean(args: argparse.Namespace, repo_root: Path) -> int:
    arches = list(SUPPORTED_ARCHES) if args.arch == "all" else [validate_arch(args.arch)]
    targets: list[Path] = []
    for arch in arches:
        targets.extend([
            repo_root / "build" / "work" / arch / "obj",
            repo_root / "build" / "work" / arch / "stamps",
            repo_root / "build" / "logs" / arch,
        ])
        if args.include_toolchain:
            targets.append(repo_root / "build" / "work" / arch / "toolchain")

    if args.dry_run:
        print(f"[jbuild clean --dry-run] Targets for arch={args.arch}:")
        for path in targets:
            state = "exists" if path.exists() else "absent"
            print(f"  would remove: {path.relative_to(repo_root)} ({state})")
        return 0

    removed = 0
    for path in targets:
        if path.exists():
            shutil.rmtree(path)
            removed += 1
            print(f"[jbuild clean] Removed {path.relative_to(repo_root)}")
    if removed == 0:
        print("[jbuild clean] Nothing to clean.")
    return 0


def cmd_temp_system(args: argparse.Namespace, repo_root: Path) -> int:
    action = args.ts_action
    arch = args.arch
    if action == "plan":
        plan = build_temp_system_plan(repo_root, arch)
        if args.json:
            print(json.dumps(plan, indent=2))
            return 0
        print(f"Jinux Phase 3 Temporary System Plan — {plan['arch']} ({plan['target_triplet']})")
        print("=" * 72)
        print(f"Sysroot      : {plan['sysroot_dir']}")
        print(f"Entry Script : {plan['entry_script']}")
        print(f"Phase 2 Done : {'yes' if plan['phase2_ready'] else 'no'}")
        print(f"Ready        : {'yes' if plan['ready_to_execute'] else 'no'}")
        print("\nPipeline Steps (LFS 12.2 Ch. 6):")
        for step in plan["steps"]:
            status = "DONE" if step["completed"] else "TODO"
            print(f"  [{status}] {step['id']:<18} {step['lfs_ref']:<18} {step['title']}")
        if plan["blockers"]:
            print("\nBlockers before compilation can execute:")
            for blocker in plan["blockers"]:
                print(f"  - {blocker}")
        return 0

    if action == "verify-env":
        plan = build_temp_system_plan(repo_root, arch)
        if args.json:
            print(json.dumps({
                "arch": plan["arch"],
                "phase2_ready": plan["phase2_ready"],
                "ready": plan["ready_to_execute"],
                "blockers": plan["blockers"],
            }, indent=2))
        elif plan["ready_to_execute"]:
            print(f"[jbuild temp-system verify-env] {plan['arch']}: ALL PREREQUISITES MET.")
        else:
            print(f"[jbuild temp-system verify-env] {plan['arch']}: NOT READY ({len(plan['blockers'])} blocker(s)):")
            for blocker in plan["blockers"]:
                print(f"  - {blocker}")
        return 0 if plan["ready_to_execute"] else 2

    if action == "build":
        return run_temp_system_build(repo_root, arch, step_id=args.step, execute=args.execute)

    raise ConfigError(f"Unknown temp-system action: {action}")


def cmd_status(args: argparse.Namespace, repo_root: Path) -> int:
    version = (repo_root / "VERSION").read_text(encoding="utf-8").strip()
    payload = {
        "name": "Jinux Linux Distribution",
        "version": version,
        "phase": CURRENT_PHASE,
        "phase_name": "Testing & Release",
        "supported_arches": list(SUPPORTED_ARCHES),
        "implemented_commands": [
            "init",
            "configure",
            "doctor",
            "status",
            "toolchain",
            "temp-system",
            "build base",
            "build kernel",
            "build system",
            "image",
            "clean",
            "test",
        ],
        "planned_commands": {},
    }
    if args.json:
        print(json.dumps(payload, indent=2))
        return 0
    print(f"{payload['name']} {version} — Phase {CURRENT_PHASE} ({payload['phase_name']})")
    print(f"Supported targets : {', '.join(SUPPORTED_ARCHES)}")
    print(f"Implemented       : {', '.join(payload['implemented_commands'])}")
    print("Planned           : none (all planned JBuild commands implemented)")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="jbuild",
        description="Jinux Linux Distribution build orchestration tool (Phase 10 — Testing & Release)",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_init = sub.add_parser("init", help="Initialize isolated Jinux build workspace directories")
    p_init.add_argument("--dry-run", action="store_true", help="Print directories without creating them")

    p_cfg = sub.add_parser("configure", help="Validate and emit target architecture configuration")
    p_cfg.add_argument("--arch", required=True, help="Target architecture (x86_64 or aarch64)")
    p_cfg.add_argument("--dry-run", action="store_true", help="Print config JSON without writing file")
    p_cfg.add_argument("--json", action="store_true", help="Emit JSON output to stdout")

    p_doc = sub.add_parser("doctor", help="Inspect host OS, tools, permissions, disk, and Termux status")
    p_doc.add_argument("--json", action="store_true", help="Emit structured JSON report")

    p_stat = sub.add_parser("status", help="Show Jinux version and Phase implementation status")
    p_stat.add_argument("--json", action="store_true", help="Emit structured JSON status")

    p_tc = sub.add_parser("toolchain", help="Plan, verify, or execute Phase 2 cross-toolchain builds")
    tc_sub = p_tc.add_subparsers(dest="tc_action", required=True)

    p_tc_plan = tc_sub.add_parser("plan", help="Show Phase 2 LFS build steps, sources, and blockers")
    p_tc_plan.add_argument("--arch", required=True, help="Target architecture (x86_64 or aarch64)")
    p_tc_plan.add_argument("--json", action="store_true", help="Emit structured JSON plan")

    p_tc_ver = tc_sub.add_parser("verify-env", help="Verify host prerequisites and pinned checksums")
    p_tc_ver.add_argument("--arch", required=True, help="Target architecture (x86_64 or aarch64)")
    p_tc_ver.add_argument("--json", action="store_true", help="Emit structured JSON readiness check")

    p_tc_bld = tc_sub.add_parser("build", help="Dry-run or strictly gated build of cross toolchain")
    p_tc_bld.add_argument("--arch", required=True, help="Target architecture (x86_64 or aarch64)")
    p_tc_bld.add_argument("--step", help="Single step ID (e.g., 01-binutils-pass1)")
    p_tc_bld.add_argument("--execute", action="store_true", help="Actually invoke build scripts if all checks pass")

    p_ts = sub.add_parser("temp-system", help="Plan, verify, or execute Phase 3 temporary system builds")
    ts_sub = p_ts.add_subparsers(dest="ts_action", required=True)

    p_ts_plan = ts_sub.add_parser("plan", help="Show Phase 3 LFS Ch. 6 steps, sources, and blockers")
    p_ts_plan.add_argument("--arch", required=True, help="Target architecture (x86_64 or aarch64)")
    p_ts_plan.add_argument("--json", action="store_true", help="Emit structured JSON plan")

    p_ts_ver = ts_sub.add_parser("verify-env", help="Verify Phase 2 stamps, host tools, and pinned checksums")
    p_ts_ver.add_argument("--arch", required=True, help="Target architecture (x86_64 or aarch64)")
    p_ts_ver.add_argument("--json", action="store_true", help="Emit structured JSON readiness check")

    p_ts_bld = ts_sub.add_parser("build", help="Dry-run or strictly gated build of temporary system")
    p_ts_bld.add_argument("--arch", required=True, help="Target architecture (x86_64 or aarch64)")
    p_ts_bld.add_argument("--step", help="Single step ID (e.g., 03-bash)")
    p_ts_bld.add_argument("--execute", action="store_true", help="Actually invoke build scripts if all checks pass")

    p_clean = sub.add_parser("clean", help="Clean temporary object, stamp, and log directories")
    p_clean.add_argument("--arch", default="all", help="x86_64, aarch64, or all")
    p_clean.add_argument("--dry-run", action="store_true", help="Show paths without deleting")
    p_clean.add_argument("--include-toolchain", action="store_true", help="Also remove built toolchain directory")

    p_build = sub.add_parser("build", help="Build base system, Linux kernel, or system init layers")
    p_build.add_argument("target", choices=("base", "kernel", "system"), help="Build target")
    p_build.add_argument("--arch", default="x86_64", help="Target architecture (x86_64 or aarch64)")
    p_build.add_argument("--dry-run", action="store_true", help="Print plan without executing build")
    p_build.add_argument("--json", action="store_true", help="Emit structured JSON plan")
    p_build.add_argument("--step", help="Single Phase 4/5 step ID (e.g., 03-kernel or 01-systemd)")
    p_build.add_argument("--execute", action="store_true", help="Execute scripts if all prerequisites pass")

    p_img = sub.add_parser("image", help="Plan or assemble bootable GPT UEFI disk image")
    p_img.add_argument("--arch", default="x86_64", help="Target architecture (x86_64 or aarch64)")
    p_img.add_argument("--size-mb", type=int, default=4096, help="Total disk image size in MiB (default: 4096)")
    p_img.add_argument("--dry-run", action="store_true", help="Print plan without assembling image")
    p_img.add_argument("--json", action="store_true", help="Emit structured JSON plan")
    p_img.add_argument("--execute", action="store_true", help="Execute image builder if all checks pass")

    p_test = sub.add_parser("test", help="Run verification, security audit, arch checks, and QEMU readiness probes")
    p_test.add_argument("--arch", default="all", help="x86_64, aarch64, or all")
    p_test.add_argument("--suite", choices=("all", "unit", "security", "arch", "qemu"), default="all", help="Test suite to run")
    p_test.add_argument("--json", action="store_true", help="Emit structured JSON report")
    p_test.add_argument("--execute", action="store_true", help="Attempt real QEMU boot if prerequisites exist")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        repo_root = find_repo_root()
        if args.command == "init":
            return cmd_init(args, repo_root)
        if args.command == "configure":
            return cmd_configure(args, repo_root)
        if args.command == "doctor":
            return cmd_doctor(args, repo_root)
        if args.command == "status":
            return cmd_status(args, repo_root)
        if args.command == "toolchain":
            return cmd_toolchain(args, repo_root)
        if args.command == "temp-system":
            return cmd_temp_system(args, repo_root)
        if args.command == "clean":
            return cmd_clean(args, repo_root)
        if args.command == "build":
            if args.target in ("base", "kernel"):
                if args.json:
                    plan = build_base_system_plan(repo_root, args.arch, target=args.target)
                    print(json.dumps(plan, indent=2))
                    return 0
                return run_base_system_build(
                    repo_root,
                    arch=args.arch,
                    target=args.target,
                    step_id=args.step,
                    execute=args.execute and not args.dry_run,
                )
            if args.json:
                plan = build_system_init_plan(repo_root, args.arch)
                print(json.dumps(plan, indent=2))
                return 0
            return run_system_init_build(
                repo_root,
                arch=args.arch,
                step_id=args.step,
                execute=args.execute and not args.dry_run,
            )
        if args.command == "image":
            if args.json:
                plan = build_image_plan(repo_root, args.arch, size_mb=args.size_mb)
                print(json.dumps(plan, indent=2))
                return 0
            return run_image_build(
                repo_root,
                arch=args.arch,
                size_mb=args.size_mb,
                execute=args.execute and not args.dry_run,
            )
        if args.command == "test":
            return run_test_command(
                repo_root,
                arch=args.arch,
                suite=args.suite,
                as_json=args.json,
                execute_qemu=args.execute,
            )
        parser.error(f"Unknown command: {args.command}")
    except ConfigError as exc:
        print(f"[jbuild] Configuration error: {exc}", file=sys.stderr)
        return 1
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
