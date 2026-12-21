"""Phase 10 testing, security audit, and release readiness orchestration for JBuild."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

from config import validate_arch
from constants import SUPPORTED_ARCHES


def _run_json(cmd: list[str], cwd: Path) -> dict | None:
    try:
        proc = subprocess.run(
            cmd,
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=20,
            check=False,
        )
        if not proc.stdout.strip():
            return None
        return json.loads(proc.stdout)
    except (OSError, subprocess.SubprocessError, json.JSONDecodeError):
        return None


def probe_qemu(repo_root: Path, arch: str) -> dict:
    script = repo_root / "tests" / "qemu-boot-test.sh"
    data = _run_json([str(script), "--arch", arch, "--json"], cwd=repo_root)
    if data is not None:
        return data
    return {
        "arch": arch,
        "ready_to_boot": False,
        "blockers": ["Failed to probe qemu-boot-test.sh"],
    }


def probe_security(repo_root: Path) -> dict:
    script = repo_root / "tests" / "security-audit.py"
    data = _run_json([sys.executable, str(script), "--json"], cwd=repo_root)
    if data is not None:
        return data
    return {
        "overall_passed": False,
        "passed_count": 0,
        "total_count": 0,
        "checks": [],
    }


def build_release_report(repo_root: Path, arch: str = "all") -> dict:
    version = (repo_root / "VERSION").read_text(encoding="utf-8").strip()
    arches = list(SUPPORTED_ARCHES) if arch == "all" else [validate_arch(arch)]
    security = probe_security(repo_root)
    qemu = [probe_qemu(repo_root, a) for a in arches]
    release_notes = repo_root / "releases" / f"RELEASE_NOTES-{version}.md"
    return {
        "phase": 10,
        "version": version,
        "status": "alpha-ready-for-offhost-build",
        "release_notes_path": f"releases/RELEASE_NOTES-{version}.md",
        "release_notes_exists": release_notes.is_file(),
        "security": security,
        "qemu": qemu,
        "qemu_all_ready": all(q.get("ready_to_boot", False) for q in qemu),
    }


def run_test_command(
    repo_root: Path,
    arch: str = "all",
    suite: str = "all",
    as_json: bool = False,
    execute_qemu: bool = False,
) -> int:
    if suite == "security":
        report = probe_security(repo_root)
        if as_json:
            print(json.dumps(report, indent=2))
        else:
            print(f"[jbuild test] Security audit: {report['passed_count']}/{report['total_count']} passed")
            for c in report.get("checks", []):
                tag = "PASS" if c["passed"] else "FAIL"
                print(f"  [{tag}] {c['title']}: {c['detail']}")
        return 0 if report.get("overall_passed") else 1

    if suite == "qemu":
        arches = list(SUPPORTED_ARCHES) if arch == "all" else [validate_arch(arch)]
        results = [probe_qemu(repo_root, a) for a in arches]
        if as_json:
            print(json.dumps({"suite": "qemu", "results": results}, indent=2))
            return 0
        all_ready = all(r.get("ready_to_boot", False) for r in results)
        for r in results:
            state = "READY" if r.get("ready_to_boot") else "BLOCKED"
            print(f"[jbuild test] QEMU {r['arch']}: {state}")
            for b in r.get("blockers", []):
                print(f"  - {b}")
        if execute_qemu and not all_ready:
            print("[jbuild test] Refusing QEMU execution: missing emulator, firmware, or disk image.", file=sys.stderr)
            return 2
        return 0

    if suite == "unit":
        proc = subprocess.run([str(repo_root / "tests" / "run_tests.sh")], cwd=repo_root, check=False)
        return proc.returncode

    if suite == "arch":
        report = probe_security(repo_root)
        arch_check = next((c for c in report.get("checks", []) if c["id"] == "arch-isolation"), None)
        if as_json:
            print(json.dumps(arch_check or {"passed": False}, indent=2))
        else:
            ok = bool(arch_check and arch_check["passed"])
            print(f"[jbuild test] Architecture isolation: {'PASS' if ok else 'FAIL'}")
            if arch_check:
                print(f"  {arch_check['detail']}")
        return 0 if (arch_check and arch_check["passed"]) else 1

    # suite == "all"
    report = build_release_report(repo_root, arch=arch)
    if as_json:
        print(json.dumps(report, indent=2))
        return 0 if report["security"].get("overall_passed") else 1

    proc = subprocess.run([str(repo_root / "tests" / "run_tests.sh")], cwd=repo_root, check=False)
    print()
    for q in report["qemu"]:
        state = "READY" if q.get("ready_to_boot") else "BLOCKED (host prereqs missing)"
        print(f"[jbuild test] QEMU boot readiness ({q['arch']}): {state}")
    if execute_qemu and not report["qemu_all_ready"]:
        print("[jbuild test] QEMU boot execution skipped/refused honestly (exit 2).", file=sys.stderr)
        return 2
    return proc.returncode
