#!/usr/bin/env python3
"""Generate a deterministic SHA-256 source manifest for Jinux 0.1.0-alpha."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SKIP_DIRS = {"__pycache__", ".git", "work", "out", "logs", "staging"}


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def build_manifest() -> dict:
    version = (REPO_ROOT / "VERSION").read_text(encoding="utf-8").strip()
    files: list[dict] = []
    for root, dirs, names in os.walk(REPO_ROOT):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for name in sorted(names):
            path = Path(root) / name
            rel = str(path.relative_to(REPO_ROOT))
            if rel == f"releases/jinux-{version}-manifest.json":
                continue
            st = path.stat()
            files.append({
                "path": rel,
                "size": st.st_size,
                "executable": bool(st.st_mode & 0o111),
                "sha256": sha256_file(path),
            })

    unbuilt_artifacts = []
    for arch in ("x86_64", "aarch64"):
        img_rel = f"releases/{arch}/jinux-{version}-{arch}.img"
        exists = (REPO_ROOT / img_rel).is_file()
        unbuilt_artifacts.append({
            "arch": arch,
            "path": img_rel,
            "present": exists,
            "reason": None if exists else "Requires off-host LFS compilation (Phases 2-5), pinned SHA-256 digests, disk tools, and loop-mount privileges",
        })

    return {
        "name": "Jinux Linux Distribution",
        "version": version,
        "phase": 10,
        "status": "alpha-source-infrastructure",
        "file_count": len(files),
        "executable_count": sum(1 for f in files if f["executable"]),
        "artifacts": unbuilt_artifacts,
        "files": files,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build Jinux SHA-256 source release manifest")
    parser.add_argument("--write", action="store_true", help="Write releases/jinux-<version>-manifest.json")
    parser.add_argument("--summary", action="store_true", help="Print compact summary without full file list")
    args = parser.parse_args(argv)

    manifest = build_manifest()
    if args.write:
        out = REPO_ROOT / "releases" / f"jinux-{manifest['version']}-manifest.json"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        print(f"Wrote {out.relative_to(REPO_ROOT)} ({manifest['file_count']} files)")
        return 0

    if args.summary:
        slim = {k: v for k, v in manifest.items() if k != "files"}
        print(json.dumps(slim, indent=2))
        return 0

    print(json.dumps(manifest, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
