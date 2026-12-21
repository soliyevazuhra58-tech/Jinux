"""Unit tests for JBuild Phase 1 foundation."""

from __future__ import annotations

import io
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "jbuild" / "src"))

import cli  # noqa: E402
import config  # noqa: E402
import env_check  # noqa: E402


class TestJBuildConfig(unittest.TestCase):
    def test_find_repo_root(self) -> None:
        root = config.find_repo_root(REPO_ROOT / "jbuild" / "src")
        self.assertEqual(root, REPO_ROOT)

    def test_load_x86_64_bundle(self) -> None:
        bundle = config.load_build_bundle(REPO_ROOT, "x86_64")
        self.assertEqual(bundle["jinux_version"], "0.1.0-alpha")
        self.assertEqual(bundle["target"]["triplet"], "x86_64-jinux-linux-gnu")
        self.assertEqual(bundle["target"]["grub_platform"], "x86_64-efi")
        self.assertEqual(bundle["target"]["kernel_image"], "arch/x86/boot/bzImage")
        self.assertIn("linux", bundle["upstream_packages"])
        self.assertIn("glibc", bundle["upstream_packages"])

    def test_load_aarch64_bundle_and_arm64_alias(self) -> None:
        b1 = config.load_build_bundle(REPO_ROOT, "aarch64")
        b2 = config.load_build_bundle(REPO_ROOT, "arm64")
        self.assertEqual(b1["target"]["triplet"], "aarch64-jinux-linux-gnu")
        self.assertEqual(b1["target"]["grub_platform"], "arm64-efi")
        self.assertEqual(b1["target"]["kernel_image"], "arch/arm64/boot/Image")
        self.assertEqual(b1["target"], b2["target"])

    def test_reject_unsupported_arch(self) -> None:
        with self.assertRaises(config.ConfigError):
            config.load_build_bundle(REPO_ROOT, "mips64")

    def test_architectures_have_isolated_paths(self) -> None:
        x86 = config.load_build_bundle(REPO_ROOT, "x86_64")
        arm = config.load_build_bundle(REPO_ROOT, "aarch64")
        self.assertNotEqual(x86["paths"]["toolchain_dir"], arm["paths"]["toolchain_dir"])
        self.assertNotEqual(x86["paths"]["sysroot_dir"], arm["paths"]["sysroot_dir"])


class TestJBuildEnvAndCLI(unittest.TestCase):
    def test_inspect_host_structure(self) -> None:
        report = env_check.inspect_host(REPO_ROOT)
        self.assertIn("host", report)
        self.assertIn("tools", report)
        self.assertIn("summary", report)
        self.assertGreater(report["summary"]["required_total"], 10)
        tool_names = {t["command"] for t in report["tools"]}
        self.assertIn("python3", tool_names)
        self.assertIn("bash", tool_names)
        self.assertIn("gcc", tool_names)

    def test_cli_status_and_configure_dry_run(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["status", "--json"])
        self.assertEqual(rc, 0)
        self.assertIn('"0.1.0-alpha"', out.getvalue())

        cfg_out = io.StringIO()
        with redirect_stdout(cfg_out):
            rc2 = cli.main(["configure", "--arch", "aarch64", "--dry-run"])
        self.assertEqual(rc2, 0)
        self.assertIn("aarch64-jinux-linux-gnu", cfg_out.getvalue())

    def test_cli_all_planned_commands_implemented(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["status", "--json"])
        self.assertEqual(rc, 0)
        self.assertIn('"planned_commands": {}', out.getvalue())
        self.assertIn('"test"', out.getvalue())


if __name__ == "__main__":
    unittest.main()
