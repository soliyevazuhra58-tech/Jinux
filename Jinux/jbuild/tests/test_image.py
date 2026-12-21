"""Unit tests for Phase 9 Bootable UEFI Images & CLI installer."""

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
import image  # noqa: E402


class TestBootableImagesPhase9(unittest.TestCase):
    def test_image_plan_for_both_arches(self) -> None:
        for arch, efi in (("x86_64", "EFI/BOOT/BOOTX64.EFI"), ("aarch64", "EFI/BOOT/BOOTAA64.EFI")):
            plan = image.build_image_plan(REPO_ROOT, arch)
            self.assertEqual(plan["phase"], 9)
            self.assertEqual(plan["efi_binary"], efi)
            self.assertTrue((REPO_ROOT / plan["entry_script"]).is_file())
            self.assertTrue((REPO_ROOT / plan["installer_script"]).is_file())
            self.assertFalse(plan["ready_to_execute"])
            self.assertGreater(len(plan["blockers"]), 0)

    def test_cli_image_json_and_gated_execute(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["image", "--arch", "aarch64", "--json"])
        self.assertEqual(rc, 0)
        payload = json.loads(out.getvalue())
        self.assertEqual(payload["efi_binary"], "EFI/BOOT/BOOTAA64.EFI")

        exec_out = io.StringIO()
        with redirect_stdout(exec_out):
            rc_exec = cli.main(["image", "--arch", "x86_64", "--execute"])
        self.assertEqual(rc_exec, 2)
        self.assertIn("Refusing to assemble", exec_out.getvalue())

    def test_installer_dry_run_and_validation(self) -> None:
        proc = subprocess.run(
            [
                str(REPO_ROOT / "installer" / "jinux-install.sh"),
                "--disk",
                "/dev/nonexistent-test",
                "--arch",
                "x86_64",
                "--rootfs",
                "/tmp/jinux-missing",
                "--hostname",
                "jinux-node",
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("dry-run", proc.stdout)

        bad_host = subprocess.run(
            [
                str(REPO_ROOT / "installer" / "jinux-install.sh"),
                "--disk",
                "/dev/nonexistent-test",
                "--arch",
                "x86_64",
                "--rootfs",
                "/tmp/jinux-missing",
                "--hostname",
                "bad;host",
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(bad_host.returncode, 2)


if __name__ == "__main__":
    unittest.main()
