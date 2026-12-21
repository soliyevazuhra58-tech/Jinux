"""Unit tests for Phase 8 curated package recipes and catalog validator."""

from __future__ import annotations

import subprocess
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "packages"))

import validate_recipes  # noqa: E402


class TestPackageEcosystem(unittest.TestCase):
    def test_catalog_is_valid_and_cycle_free(self) -> None:
        report = validate_recipes.validate_catalog(REPO_ROOT)
        self.assertTrue(report["valid"], f"Catalog errors: {report['errors']}")
        self.assertEqual(report["recipe_count"], 12)
        self.assertEqual(report["unpinned_count"], 12)
        names = {r["name"] for r in report["recipes"]}
        for expected in ("zlib", "openssl", "ca-certificates", "python", "git", "cmake", "ninja", "curl", "wget", "bind-utils", "nginx", "tmux"):
            self.assertIn(expected, names)

    def test_all_recipes_cover_x86_64_and_aarch64(self) -> None:
        report = validate_recipes.validate_catalog(REPO_ROOT)
        for rec in report["recipes"]:
            arches = set(rec["supported_arches"])
            self.assertTrue(
                "noarch" in arches or {"x86_64", "aarch64"}.issubset(arches),
                f"Recipe {rec['name']} missing arch coverage: {arches}",
            )

    def test_build_package_refuses_unpinned_digest(self) -> None:
        proc = subprocess.run(
            [str(REPO_ROOT / "packages" / "build-package.sh"), str(REPO_ROOT / "packages" / "base" / "zlib.json"), "x86_64"],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 2)
        self.assertIn("UNPINNED", proc.stderr)


if __name__ == "__main__":
    unittest.main()
