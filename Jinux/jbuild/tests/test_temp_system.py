"""Unit tests for Phase 3 temporary system planner, manifest, and strict gates."""

from __future__ import annotations

import io
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "jbuild" / "src"))

import cli  # noqa: E402
import temp_system  # noqa: E402


class TestTempSystemPhase3(unittest.TestCase):
    def test_manifest_has_expected_packages_and_strict_policy(self) -> None:
        manifest = temp_system.load_temp_sources(REPO_ROOT)
        self.assertEqual(manifest["checksum_policy"], "strict")
        names = {p["name"] for p in manifest["packages"]}
        for required in ("m4", "ncurses", "bash", "coreutils", "file", "gawk", "xz", "binutils", "gcc"):
            self.assertIn(required, names)

    def test_plan_covers_all_17_steps_for_both_arches(self) -> None:
        x86 = temp_system.build_temp_system_plan(REPO_ROOT, "x86_64")
        arm = temp_system.build_temp_system_plan(REPO_ROOT, "aarch64")

        self.assertEqual(len(x86["steps"]), 17)
        self.assertEqual(len(arm["steps"]), 17)
        self.assertTrue(all(s["script_exists"] for s in x86["steps"]))
        self.assertTrue(all(s["script_exists"] for s in arm["steps"]))
        self.assertFalse(x86["phase2_ready"])
        self.assertEqual(len(x86["missing_phase2_stamps"]), 5)

    def test_execute_refuses_without_phase2_and_host_prereqs(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["temp-system", "build", "--arch", "x86_64", "--execute"])
        self.assertEqual(rc, 2)
        self.assertIn("Refusing to execute", out.getvalue())

    def test_verify_env_json_reports_not_ready(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["temp-system", "verify-env", "--arch", "aarch64", "--json"])
        self.assertEqual(rc, 2)
        self.assertIn('"phase2_ready": false', out.getvalue())
        self.assertIn('"ready": false', out.getvalue())


if __name__ == "__main__":
    unittest.main()
