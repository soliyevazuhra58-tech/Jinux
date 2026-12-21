"""Validator for JPM .jpk v1 package manifests (Phase 1 foundation).

The full installation engine, signature verification, dependency solver, and
atomic rollback database are scheduled for Phase 6.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

NAME_RE = re.compile(r"^[a-z0-9][a-z0-9+.-]{0,63}$")
VERSION_RE = re.compile(r"^[0-9][a-zA-Z0-9.+~-]*$")
SHA256_RE = re.compile(r"^[a-f0-9]{64}$")
MODE_RE = re.compile(r"^0[0-7]{3}$")
VALID_ARCHES = frozenset({"x86_64", "aarch64", "noarch"})

REQUIRED_FIELDS = {
    "schema_version",
    "name",
    "version",
    "release",
    "arch",
    "description",
    "license",
    "maintainer",
    "sha256",
    "signature_required",
    "dependencies",
    "conflicts",
    "files",
}


class ManifestValidationError(ValueError):
    """Raised when a .jpk manifest violates v1 schema or security constraints."""


def validate_safe_relpath(relpath: str) -> None:
    """Reject absolute paths, empty paths, backslashes, and parent-directory traversal."""
    if not isinstance(relpath, str) or not relpath:
        raise ManifestValidationError("File path must be a non-empty string")
    if relpath.startswith("/") or "\\" in relpath:
        raise ManifestValidationError(f"Unsafe file path (must be relative POSIX path): {relpath!r}")
    parts = relpath.split("/")
    if any(part in ("", ".", "..") for part in parts):
        raise ManifestValidationError(f"Unsafe path segment detected: {relpath!r}")


def validate_manifest(data: dict[str, Any]) -> None:
    """Validate a parsed manifest.json dictionary against .jpk v1 rules."""
    if not isinstance(data, dict):
        raise ManifestValidationError("Manifest root must be a JSON object")

    missing = sorted(REQUIRED_FIELDS - set(data.keys()))
    if missing:
        raise ManifestValidationError(f"Missing required manifest fields: {', '.join(missing)}")

    if data["schema_version"] != 1:
        raise ManifestValidationError(f"Unsupported schema_version: {data['schema_version']!r}")
    if not isinstance(data["name"], str) or not NAME_RE.match(data["name"]):
        raise ManifestValidationError(f"Invalid package name: {data['name']!r}")
    if not isinstance(data["version"], str) or not VERSION_RE.match(data["version"]):
        raise ManifestValidationError(f"Invalid package version: {data['version']!r}")
    if not isinstance(data["release"], int) or isinstance(data["release"], bool) or data["release"] < 1:
        raise ManifestValidationError(f"Invalid release integer: {data['release']!r}")
    if data["arch"] not in VALID_ARCHES:
        raise ManifestValidationError(f"Unsupported package arch: {data['arch']!r}")
    if not isinstance(data["sha256"], str) or not SHA256_RE.match(data["sha256"]):
        raise ManifestValidationError("Package sha256 must be 64 lowercase hex characters")
    if not isinstance(data["signature_required"], bool):
        raise ManifestValidationError("signature_required must be a boolean")
    if not isinstance(data["dependencies"], list) or not all(isinstance(x, str) for x in data["dependencies"]):
        raise ManifestValidationError("dependencies must be an array of strings")
    if not isinstance(data["conflicts"], list) or not all(isinstance(x, str) for x in data["conflicts"]):
        raise ManifestValidationError("conflicts must be an array of strings")
    if not isinstance(data["files"], list):
        raise ManifestValidationError("files must be an array of file entry objects")

    seen_paths: set[str] = set()
    for entry in data["files"]:
        if not isinstance(entry, dict):
            raise ManifestValidationError("Each file entry must be an object")
        for key in ("path", "sha256", "mode"):
            if key not in entry:
                raise ManifestValidationError(f"File entry missing required field: {key}")
        validate_safe_relpath(entry["path"])
        if entry["path"] in seen_paths:
            raise ManifestValidationError(f"Duplicate file path in manifest: {entry['path']}")
        seen_paths.add(entry["path"])
        if not isinstance(entry["sha256"], str) or not SHA256_RE.match(entry["sha256"]):
            raise ManifestValidationError(f"Invalid file sha256 for {entry['path']}")
        if not isinstance(entry["mode"], str) or not MODE_RE.match(entry["mode"]):
            raise ManifestValidationError(f"Invalid octal mode for {entry['path']}: {entry['mode']!r}")


def validate_manifest_file(path: Path) -> dict[str, Any]:
    """Load and validate a manifest JSON file from disk."""
    data = json.loads(path.read_text(encoding="utf-8"))
    validate_manifest(data)
    return data
