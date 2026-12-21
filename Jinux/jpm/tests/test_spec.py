"""Unit tests for JPM .jpk v1 specification and manifest validator."""

from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "jpm" / "src"))

import manifest  # noqa: E402


class TestJPMSpec(unittest.TestCase):
    def setUp(self) -> None:
        self.example_path = REPO_ROOT / "jpm" / "specs" / "example-manifest.json"
        self.schema_path = REPO_ROOT / "jpm" / "specs" / "repository.schema.json"
        self.example = json.loads(self.example_path.read_text(encoding="utf-8"))

    def test_example_manifest_is_valid(self) -> None:
        loaded = manifest.validate_manifest_file(self.example_path)
        self.assertEqual(loaded["name"], "python")
        self.assertEqual(loaded["arch"], "x86_64")

    def test_repository_schema_is_valid_json(self) -> None:
        schema = json.loads(self.schema_path.read_text(encoding="utf-8"))
        self.assertEqual(schema["properties"]["schema_version"]["const"], 1)
        self.assertIn("packages", schema["required"])

    def test_rejects_bad_sha256(self) -> None:
        bad = copy.deepcopy(self.example)
        bad["sha256"] = "not-a-valid-digest"
        with self.assertRaises(manifest.ManifestValidationError):
            manifest.validate_manifest(bad)

    def test_rejects_unsupported_arch(self) -> None:
        bad = copy.deepcopy(self.example)
        bad["arch"] = "sparc64"
        with self.assertRaises(manifest.ManifestValidationError):
            manifest.validate_manifest(bad)

    def test_rejects_path_traversal_and_absolute_paths(self) -> None:
        for unsafe in ("/etc/passwd", "../bin/evil", "usr/../etc/shadow", "usr\\bin\\test"):
            bad = copy.deepcopy(self.example)
            bad["files"][0]["path"] = unsafe
            with self.assertRaises(manifest.ManifestValidationError, msg=f"Should reject {unsafe}"):
                manifest.validate_manifest(bad)

    def test_rejects_duplicate_paths(self) -> None:
        bad = copy.deepcopy(self.example)
        bad["files"].append(dict(bad["files"][0]))
        with self.assertRaises(manifest.ManifestValidationError):
            manifest.validate_manifest(bad)


if __name__ == "__main__":
    unittest.main()
