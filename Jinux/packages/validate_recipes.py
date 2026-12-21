#!/usr/bin/env python3
"""Validate Phase 8 package catalog and recipes (schema, policy, deps, cycles)."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

JINUX_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(JINUX_ROOT / "jpm" / "src"))

from version import parse_dep_spec  # noqa: E402

NAME_RE = re.compile(r"^[a-z0-9][a-z0-9+.-]{0,63}$")
SHA256_RE = re.compile(r"^[a-f0-9]{64}$")
VALID_ARCHES = frozenset({"x86_64", "aarch64", "noarch"})
VALID_CATEGORIES = frozenset({"base", "development", "networking", "server"})

REQUIRED_FIELDS = {
    "schema_version",
    "name",
    "version",
    "release",
    "category",
    "description",
    "license",
    "maintainer",
    "supported_arches",
    "filename",
    "url",
    "sha256",
    "dependencies",
    "build_dependencies",
    "conflicts",
    "build_system",
    "configure_flags",
}


def validate_catalog(repo_root: Path = JINUX_ROOT) -> dict[str, Any]:
    catalog_path = repo_root / "packages" / "catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    errors: list[str] = []
    recipes: dict[str, dict[str, Any]] = {}

    if catalog.get("schema_version") != 1:
        errors.append("catalog.json schema_version must be 1")
    if catalog.get("checksum_policy") != "strict":
        errors.append("catalog.json checksum_policy must be 'strict'")

    for relpath in catalog.get("recipes", []):
        rpath = repo_root / relpath
        if not rpath.is_file():
            errors.append(f"Missing recipe file: {relpath}")
            continue
        data = json.loads(rpath.read_text(encoding="utf-8"))
        missing = sorted(REQUIRED_FIELDS - set(data.keys()))
        if missing:
            errors.append(f"{relpath}: missing fields {missing}")
            continue
        name = str(data["name"])
        if not NAME_RE.match(name):
            errors.append(f"{relpath}: invalid name {name!r}")
        if data["category"] not in VALID_CATEGORIES:
            errors.append(f"{relpath}: invalid category {data['category']!r}")
        arches = data["supported_arches"]
        if not isinstance(arches, list) or not arches or any(a not in VALID_ARCHES for a in arches):
            errors.append(f"{relpath}: invalid supported_arches {arches!r}")
        sha = str(data["sha256"])
        if sha != "UNPINNED" and not SHA256_RE.match(sha):
            errors.append(f"{relpath}: sha256 must be 'UNPINNED' or 64 lowercase hex chars")
        if name in recipes:
            errors.append(f"Duplicate recipe name: {name}")
        recipes[name] = {**data, "_path": relpath}

    # Verify dependency references and detect cycles.
    visiting: set[str] = set()
    visited: set[str] = set()

    def check_cycle(pkg_name: str) -> None:
        if pkg_name in visited:
            return
        if pkg_name in visiting:
            errors.append(f"Dependency cycle detected at '{pkg_name}'")
            return
        visiting.add(pkg_name)
        for spec in recipes[pkg_name].get("dependencies", []):
            try:
                dep_name, _, _ = parse_dep_spec(spec)
            except ValueError as exc:
                errors.append(f"{pkg_name}: {exc}")
                continue
            if dep_name not in recipes:
                errors.append(f"{pkg_name}: unknown catalog dependency '{dep_name}'")
                continue
            check_cycle(dep_name)
        visiting.remove(pkg_name)
        visited.add(pkg_name)

    for pkg_name in sorted(recipes.keys()):
        check_cycle(pkg_name)

    pinned_count = sum(1 for r in recipes.values() if SHA256_RE.match(str(r["sha256"])))
    return {
        "valid": len(errors) == 0,
        "phase": 8,
        "recipe_count": len(recipes),
        "pinned_count": pinned_count,
        "unpinned_count": len(recipes) - pinned_count,
        "categories": sorted(VALID_CATEGORIES),
        "errors": errors,
        "recipes": [
            {
                "name": r["name"],
                "version": r["version"],
                "category": r["category"],
                "license": r["license"],
                "supported_arches": r["supported_arches"],
                "dependencies": r["dependencies"],
                "sha256_status": "pinned" if SHA256_RE.match(str(r["sha256"])) else "UNPINNED",
                "path": r["_path"],
                "description": r["description"],
            }
            for r in sorted(recipes.values(), key=lambda x: (x["category"], x["name"]))
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate Jinux Phase 8 package recipes")
    parser.add_argument("--json", action="store_true", help="Emit JSON output")
    args = parser.parse_args()

    report = validate_catalog(JINUX_ROOT)
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        state = "OK" if report["valid"] else "FAILED"
        print(
            f"Jinux Phase 8 Recipe Catalog [{state}] — "
            f"{report['recipe_count']} recipes ({report['pinned_count']} pinned, {report['unpinned_count']} UNPINNED)"
        )
        for err in report["errors"]:
            print(f"  [ERR] {err}")
    return 0 if report["valid"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
