"""Unit tests for Phase 5 System Initialization planner, security rules, and CLI gating."""

from __future__ import annotations

import io
import json
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "jbuild" / "src"))

import cli  # noqa: E402
import system_init  # noqa: E402


class TestSystemInit(unittest.TestCase):
    def test_manifest_strict_policy_and_packages(self) -> None:
        manifest = system_init.load_sysinit_sources(REPO_ROOT)
        self.assertEqual(manifest["phase"], 5)
        self.assertEqual(manifest["checksum_policy"], "strict")
        names = {p["name"] for p in manifest["packages"]}
        for required in ("systemd", "iproute2", "nftables", "openssh", "grub"):
            self.assertIn(required, names)

    def test_plan_scripts_and_configs_exist_for_both_arches(self) -> None:
        for arch, expected_grub in (("x86_64", "x86_64-efi"), ("aarch64", "arm64-efi")):
            plan = system_init.build_system_init_plan(REPO_ROOT, arch)
            self.assertEqual(plan["phase"], 5)
            self.assertEqual(plan["grub_platform"], expected_grub)
            self.assertEqual(len(plan["steps"]), 6)
            for step in plan["steps"]:
                self.assertTrue(step["script_exists"], f"Missing script {step['script']}")
            for asset in plan["config_assets"]:
                self.assertTrue(asset["exists"], f"Missing config asset {asset['path']}")
            self.assertTrue((REPO_ROOT / plan["entry_script"]).is_file())
            self.assertFalse(plan["ready_to_execute"])
            self.assertGreater(len(plan["blockers"]), 0)

    def test_hardened_ssh_and_preset_defaults(self) -> None:
        sshd_cfg = (REPO_ROOT / "init" / "ssh" / "sshd_config").read_text(encoding="utf-8")
        self.assertIn("PermitRootLogin no", sshd_cfg)
        self.assertIn("PasswordAuthentication no", sshd_cfg)
        self.assertIn("PubkeyAuthentication yes", sshd_cfg)
        preset = (REPO_ROOT / "init" / "systemd" / "90-jinux-default.preset").read_text(encoding="utf-8")
        self.assertIn("disable sshd.service", preset)
        self.assertIn("enable nftables.service", preset)

    def test_cli_build_system_dry_run_json_and_gated_execute(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["build", "system", "--arch", "aarch64", "--json"])
        self.assertEqual(rc, 0)
        payload = json.loads(out.getvalue())
        self.assertEqual(payload["arch"], "aarch64")
        self.assertEqual(payload["grub_platform"], "arm64-efi")

        exec_out = io.StringIO()
        with redirect_stdout(exec_out):
            rc_exec = cli.main(["build", "system", "--arch", "x86_64", "--execute"])
        self.assertEqual(rc_exec, 2)
        self.assertIn("Refusing to execute", exec_out.getvalue())


if __name__ == "__main__":
    unittest.main()
