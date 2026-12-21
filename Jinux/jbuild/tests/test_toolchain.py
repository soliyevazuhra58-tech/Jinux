"""Unit tests for Phase 2 cross-toolchain planner, manifest, and clean commands."""

from __future__ import annotations

import io
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "jbuild" / "src"))

import cli  # noqa: E402
import toolchain  # noqa: E402


class TestToolchainPhase2(unittest.TestCase):
    def test_source_manifest_contains_all_lfs_packages(self) -> None:
        manifest = toolchain.load_toolchain_sources(REPO_ROOT)
        names = {p["name"] for p in manifest["packages"]}
        self.assertEqual(names, {"binutils", "gcc", "gmp", "mpfr", "mpc", "linux", "glibc"})
        self.assertEqual(manifest["checksum_policy"], "strict")

    def test_plan_x86_64_and_aarch64(self) -> None:
        x86 = toolchain.build_toolchain_plan(REPO_ROOT, "x86_64")
        arm = toolchain.build_toolchain_plan(REPO_ROOT, "aarch64")

        self.assertEqual(x86["target_triplet"], "x86_64-jinux-linux-gnu")
        self.assertEqual(arm["target_triplet"], "aarch64-jinux-linux-gnu")
        self.assertEqual(x86["kernel_arch"], "x86_64")
        self.assertEqual(arm["kernel_arch"], "arm64")
        self.assertEqual(len(x86["steps"]), 5)
        self.assertTrue(all(s["script_exists"] for s in x86["steps"]))
        self.assertTrue(all(s["script_exists"] for s in arm["steps"]))

    def test_execute_refuses_when_blockers_present(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["toolchain", "build", "--arch", "x86_64", "--execute"])
        self.assertEqual(rc, 2)
        self.assertIn("Refusing to execute", out.getvalue())

    def test_verify_env_reports_blockers_honestly(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["toolchain", "verify-env", "--arch", "aarch64", "--json"])
        self.assertEqual(rc, 2)
        self.assertIn('"ready": false', out.getvalue())

    def test_clean_dry_run_is_safe(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["clean", "--arch", "x86_64", "--dry-run"])
        self.assertEqual(rc, 0)
        self.assertIn("build/work/x86_64/obj", out.getvalue())


if __name__ == "__main__":
    unittest.main()
