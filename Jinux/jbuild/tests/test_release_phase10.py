"""Unit tests for Phase 10 testing, security audit, QEMU harness, and release manifest."""

from __future__ import annotations

import io
import json
import subprocess
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "jbuild" / "src"))

import cli  # noqa: E402


class TestReleasePhase10(unittest.TestCase):
    def test_security_audit_passes_json(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(REPO_ROOT / "tests" / "security-audit.py"), "--json"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        data = json.loads(proc.stdout)
        self.assertEqual(proc.returncode, 0, f"Security audit failed: {data}")
        self.assertTrue(data["overall_passed"])
        self.assertEqual(data["passed_count"], data["total_count"])
        ids = {c["id"] for c in data["checks"]}
        self.assertIn("ssh-hardening", ids)
        self.assertIn("no-hardcoded-secrets", ids)
        self.assertIn("checksum-honesty", ids)
        self.assertIn("arch-isolation", ids)

    def test_qemu_boot_harness_dry_run_and_gated_execute(self) -> None:
        script = REPO_ROOT / "tests" / "qemu-boot-test.sh"
        for arch in ("x86_64", "aarch64"):
            dry = subprocess.run(
                [str(script), "--arch", arch, "--json"],
                cwd=REPO_ROOT,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(dry.returncode, 0, dry.stderr)
            payload = json.loads(dry.stdout)
            self.assertEqual(payload["arch"], arch)
            self.assertIn("blockers", payload)

        # Without a built .img file, --execute must refuse honestly with exit 2.
        gated = subprocess.run(
            [str(script), "--arch", "x86_64", "--image", "/nonexistent/jinux.img", "--execute"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(gated.returncode, 2)

    def test_cli_jbuild_test_and_status_phase10(self) -> None:
        st_out = io.StringIO()
        with redirect_stdout(st_out):
            rc = cli.main(["status", "--json"])
        self.assertEqual(rc, 0)
        status = json.loads(st_out.getvalue())
        self.assertEqual(status["phase"], 10)
        self.assertIn("test", status["implemented_commands"])
        self.assertEqual(status["planned_commands"], {})

        sec_out = io.StringIO()
        with redirect_stdout(sec_out):
            rc2 = cli.main(["test", "--suite", "security", "--json"])
        self.assertEqual(rc2, 0)
        sec = json.loads(sec_out.getvalue())
        self.assertTrue(sec["overall_passed"])

    def test_release_manifest_summary(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(REPO_ROOT / "scripts" / "release-manifest.py"), "--summary"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        data = json.loads(proc.stdout)
        self.assertEqual(data["version"], "0.1.0-alpha")
        self.assertEqual(data["phase"], 10)
        self.assertGreater(data["file_count"], 100)
        self.assertEqual(len(data["artifacts"]), 2)


if __name__ == "__main__":
    unittest.main()
