#!/usr/bin/env python3
"""Phase 10 security & repository hygiene audit for Jinux Linux Distribution."""

from __future__ import annotations

import argparse
import json
import os
import re
import stat
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]

SCAN_DIRS = (
    "build",
    "init",
    "installer",
    "jbuild",
    "jpm",
    "utilities",
    "packages",
    "scripts",
    "configs",
)

SECRET_PATTERNS = [
    ("private_key_block", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")),
    ("hardcoded_password", re.compile(r"(?i)(?:password|passwd|secret|api_key)\s*[:=]\s*['\"](?!<|changeme|example|placeholder)[^'\"]{8,}['\"]")),
    ("chpasswd_literal", re.compile(r"(?i)chpasswd.*<<<\s*['\"]?root:[^'\"\s]+")),
    ("github_token", re.compile(r"gh[pousr]_[A-Za-z0-9_]{20,}")),
]

FAKE_SHA_ZERO = "0" * 64


def _iter_repo_files(subdirs: tuple[str, ...]) -> list[Path]:
    files: list[Path] = []
    for sub in subdirs:
        base = REPO_ROOT / sub
        if not base.exists():
            continue
        for root, dirs, names in os.walk(base):
            dirs[:] = [d for d in dirs if d not in ("__pycache__", ".git")]
            for name in names:
                files.append(Path(root) / name)
    return sorted(files)


def check_ssh_hardening() -> dict:
    sshd = REPO_ROOT / "init" / "ssh" / "sshd_config"
    preset = REPO_ROOT / "init" / "systemd" / "90-jinux-default.preset"
    findings: list[str] = []
    if not sshd.exists():
        findings.append("Missing init/ssh/sshd_config")
    else:
        text = sshd.read_text(encoding="utf-8")
        if not re.search(r"^\s*PermitRootLogin\s+no\b", text, re.MULTILINE):
            findings.append("sshd_config missing 'PermitRootLogin no'")
        if not re.search(r"^\s*PasswordAuthentication\s+no\b", text, re.MULTILINE):
            findings.append("sshd_config missing 'PasswordAuthentication no'")
    if not preset.exists():
        findings.append("Missing init/systemd/90-jinux-default.preset")
    else:
        ptext = preset.read_text(encoding="utf-8")
        if not re.search(r"^\s*disable\s+sshd\.service\b", ptext, re.MULTILINE):
            findings.append("90-jinux-default.preset does not disable sshd.service by default")
    return {
        "id": "ssh-hardening",
        "title": "Hardened OpenSSH Defaults",
        "passed": len(findings) == 0,
        "detail": "PermitRootLogin no, PasswordAuthentication no, sshd.service disabled" if not findings else "; ".join(findings),
        "findings": findings,
    }


def check_no_secrets() -> dict:
    findings: list[str] = []
    for path in _iter_repo_files(SCAN_DIRS):
        if path.suffix in (".png", ".jpg", ".gz", ".tar", ".img", ".sqlite", ".db"):
            continue
        if "tests" in path.parts:
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        rel = str(path.relative_to(REPO_ROOT))
        for label, regex in SECRET_PATTERNS:
            if regex.search(text):
                findings.append(f"{rel}: matched {label}")
    return {
        "id": "no-hardcoded-secrets",
        "title": "No Hardcoded Secrets or Passwords",
        "passed": len(findings) == 0,
        "detail": "No private keys, tokens, or root passwords detected in source files" if not findings else f"{len(findings)} potential finding(s)",
        "findings": findings,
    }


def check_strict_shell_headers() -> dict:
    findings: list[str] = []
    checked = 0
    for path in _iter_repo_files(("build", "installer", "scripts", "packages", "tests")):
        if path.suffix != ".sh":
            continue
        checked += 1
        text = path.read_text(encoding="utf-8")
        rel = str(path.relative_to(REPO_ROOT))
        # Library files sourced by parents don't always carry their own set -e header
        if path.name == "lib.sh" or path.name == "common.sh" or path.name == "env-setup.sh":
            continue
        if not re.search(r"^\s*set\s+-E?euo\s+pipefail", text, re.MULTILINE):
            findings.append(f"{rel}: missing 'set -euo pipefail' or 'set -Eeuo pipefail'")
    return {
        "id": "strict-shell-mode",
        "title": "Strict Bash Error Handling",
        "passed": len(findings) == 0,
        "detail": f"Checked {checked} shell scripts; strict mode enforced" if not findings else f"{len(findings)} script(s) missing strict mode",
        "findings": findings,
    }


def check_world_writable() -> dict:
    findings: list[str] = []
    for path in _iter_repo_files(SCAN_DIRS + ("tests",)):
        try:
            mode = path.lstat().st_mode
        except OSError:
            continue
        if not stat.S_ISLNK(mode) and (mode & stat.S_IWOTH):
            findings.append(str(path.relative_to(REPO_ROOT)))
    return {
        "id": "file-permissions",
        "title": "No World-Writable Files",
        "passed": len(findings) == 0,
        "detail": "Zero world-writable files detected" if not findings else f"{len(findings)} world-writable path(s)",
        "findings": findings,
    }


def check_checksum_integrity() -> dict:
    findings: list[str] = []
    unpinned = 0
    pinned = 0
    manifests = list((REPO_ROOT / "build" / "common").glob("*-sources.json"))
    manifests.extend((REPO_ROOT / "packages").rglob("*.json"))
    for path in sorted(manifests):
        if path.name == "catalog.json" or "tests" in path.parts:
            continue
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        rel = str(path.relative_to(REPO_ROOT))
        # Handle both list-of-packages manifests and single recipe JSON
        entries = data.get("packages", [data]) if isinstance(data, dict) else []
        for item in entries:
            if not isinstance(item, dict):
                continue
            digest = item.get("sha256")
            if digest is None:
                continue
            if digest == FAKE_SHA_ZERO:
                findings.append(f"{rel}: placeholder all-zero SHA-256 digest forbidden")
            elif digest == "UNPINNED":
                unpinned += 1
            elif isinstance(digest, str) and re.fullmatch(r"[0-9a-f]{64}", digest):
                pinned += 1
    return {
        "id": "checksum-honesty",
        "title": "Strict SHA-256 Manifest Policy",
        "passed": len(findings) == 0,
        "detail": f"{pinned} pinned, {unpinned} UNPINNED (strict policy; no fabricated digests)" if not findings else "; ".join(findings),
        "findings": findings,
        "pinned_count": pinned,
        "unpinned_count": unpinned,
    }


def check_arch_isolation() -> dict:
    required = [
        "build/x86_64/arch.conf",
        "build/aarch64/arch.conf",
        "build/x86_64/toolchain.sh",
        "build/aarch64/toolchain.sh",
        "build/x86_64/temp-system.sh",
        "build/aarch64/temp-system.sh",
        "build/x86_64/base-system.sh",
        "build/aarch64/base-system.sh",
        "build/x86_64/system-init.sh",
        "build/aarch64/system-init.sh",
        "build/x86_64/image.sh",
        "build/aarch64/image.sh",
        "configs/kernel/x86_64.config.template",
        "configs/kernel/aarch64.config.template",
        "init/grub/grub-x86_64.cfg.template",
        "init/grub/grub-aarch64.cfg.template",
    ]
    missing = [p for p in required if not (REPO_ROOT / p).is_file()]
    return {
        "id": "arch-isolation",
        "title": "x86_64 / ARM64 Target Isolation",
        "passed": len(missing) == 0,
        "detail": f"All {len(required)} dual-architecture configs and runners present" if not missing else f"Missing: {', '.join(missing)}",
        "findings": missing,
    }


def run_audit() -> dict:
    checks = [
        check_ssh_hardening(),
        check_no_secrets(),
        check_strict_shell_headers(),
        check_world_writable(),
        check_checksum_integrity(),
        check_arch_isolation(),
    ]
    passed = sum(1 for c in checks if c["passed"])
    return {
        "phase": 10,
        "overall_passed": passed == len(checks),
        "passed_count": passed,
        "total_count": len(checks),
        "checks": checks,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Jinux Phase 10 security & hygiene audit")
    parser.add_argument("--json", action="store_true", help="Emit JSON report")
    args = parser.parse_args(argv)

    report = run_audit()
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(f"Jinux Security Audit — {report['passed_count']}/{report['total_count']} checks passed")
        print("=" * 60)
        for c in report["checks"]:
            tag = "PASS" if c["passed"] else "FAIL"
            print(f"  [{tag}] {c['title']:<36} {c['detail']}")
            for f in c["findings"]:
                print(f"         - {f}")
    return 0 if report["overall_passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
