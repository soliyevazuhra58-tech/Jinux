"""Unit tests for Phase 4 Jinux Base System & Linux Kernel planner and gates."""

from __future__ import annotations

import io
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "jbuild" / "src"))

import base_system  # noqa: E402
import cli  # noqa: E402


class TestBaseSystemPhase4(unittest.TestCase):
    def test_manifest_contains_kernel_and_core_packages(self) -> None:
        manifest = base_system.load_base_sources(REPO_ROOT)
        self.assertEqual(manifest["checksum_policy"], "strict")
        names = {p["name"] for p in manifest["packages"]}
        for pkg in ("linux", "glibc", "binutils", "gcc", "bash", "coreutils", "util-linux", "e2fsprogs", "kmod", "shadow"):
            self.assertIn(pkg, names)

    def test_plan_base_and_kernel_for_both_arches(self) -> None:
        x86_base = base_system.build_base_system_plan(REPO_ROOT, "x86_64", target="base")
        arm_kernel = base_system.build_base_system_plan(REPO_ROOT, "aarch64", target="kernel")

        self.assertEqual(len(x86_base["steps"]), 6)
        self.assertTrue(all(s["script_exists"] for s in x86_base["steps"]))
        self.assertEqual(len(arm_kernel["steps"]), 1)
        self.assertEqual(arm_kernel["steps"][0]["id"], "03-kernel")
        self.assertEqual(arm_kernel["kernel_image"], "arch/arm64/boot/Image")
        self.assertFalse(x86_base["phase3_ready"])

    def test_execute_refuses_when_prereqs_missing(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["build", "base", "--arch", "x86_64", "--execute"])
        self.assertEqual(rc, 2)
        self.assertIn("Refusing to execute", out.getvalue())

    def test_kernel_dry_run_and_json(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["build", "kernel", "--arch", "aarch64", "--json"])
        self.assertEqual(rc, 0)
        self.assertIn("aarch64-jinux-linux-gnu", out.getvalue())


if __name__ == "__main__":
    unittest.main()
