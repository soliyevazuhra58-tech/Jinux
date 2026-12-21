"""Command-line interface for JPM (Jinux Package Manager)."""

from __future__ import annotations

import argparse
import json
import platform
import sys
from pathlib import Path

from engine import JPMEngine
from errors import JPMError


def _detect_arch() -> str:
    machine = platform.machine().lower()
    if machine in ("x86_64", "amd64"):
        return "x86_64"
    if machine in ("aarch64", "arm64"):
        return "aarch64"
    return "x86_64"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="jpm", description="Jinux Package Manager (.jpk v1)")
    parser.add_argument("--root", default="/", help="Target root filesystem (default: /)")
    parser.add_argument("--arch", default=_detect_arch(), choices=("x86_64", "aarch64"), help="Target architecture")
    parser.add_argument("--keys-dir", help="Override trusted Ed25519 public keys directory")
    parser.add_argument("--cache-dir", help="Override cache directory")
    parser.add_argument("--db-path", help="Override SQLite package DB path")
    parser.add_argument("--json", action="store_true", help="Emit structured JSON output")

    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("init", help="Initialize JPM directories and SQLite database")
    sub.add_parser("status", help="Show JPM database, keyring, and repository status")

    p_kg = sub.add_parser("keygen", help="Generate an Ed25519 signing keypair using OpenSSL")
    p_kg.add_argument("--priv", required=True, help="Output private key path (0600)")
    p_kg.add_argument("--pub", required=True, help="Output public key path (0644)")

    p_bld = sub.add_parser("build", help="Build a deterministic signed .jpk package")
    p_bld.add_argument("--staging", required=True, help="Staging root directory containing payload files")
    p_bld.add_argument("--output", required=True, help="Output .jpk file path")
    p_bld.add_argument("--name", required=True)
    p_bld.add_argument("--version", required=True)
    p_bld.add_argument("--release", type=int, default=1)
    p_bld.add_argument("--pkg-arch", required=True, choices=("x86_64", "aarch64", "noarch"))
    p_bld.add_argument("--description", required=True)
    p_bld.add_argument("--license", required=True)
    p_bld.add_argument("--maintainer", default="Jinux Packaging Team")
    p_bld.add_argument("--dep", action="append", default=[], help="Dependency specifier (repeatable)")
    p_bld.add_argument("--conflict", action="append", default=[], help="Conflict specifier (repeatable)")
    p_bld.add_argument("--key", help="Ed25519 private key PEM path for signing")

    p_ver = sub.add_parser("verify", help="Verify .jpk archive integrity, Ed25519 signature, and file hashes")
    p_ver.add_argument("package", help="Path to .jpk file")

    p_idx = sub.add_parser("repo-index", help="Generate signed repository.json index for a directory of .jpk files")
    p_idx.add_argument("repo_dir")
    p_idx.add_argument("--repo-name", required=True)
    p_idx.add_argument("--repo-arch", required=True, choices=("x86_64", "aarch64", "noarch"))
    p_idx.add_argument("--priv", required=True)
    p_idx.add_argument("--pub", required=True)

    p_upd = sub.add_parser("update", help="Sync and verify a local JPM repository index")
    p_upd.add_argument("repo_dir", help="Local directory containing repository.json and .sig")

    sub.add_parser("upgrade", help="Upgrade installed packages from synced repositories")

    p_ins = sub.add_parser("install", help="Install a package from synced repo or local .jpk file")
    p_ins.add_argument("target", help="Package name or path to .jpk file")

    p_rm = sub.add_parser("remove", help="Remove an installed package")
    p_rm.add_argument("name")
    p_rm.add_argument("--force", action="store_true", help="Ignore reverse dependencies")

    p_srch = sub.add_parser("search", help="Search available packages in synced repositories")
    p_srch.add_argument("query", nargs="?", default="")

    p_info = sub.add_parser("info", help="Show installed/available metadata for a package")
    p_info.add_argument("name")

    sub.add_parser("list", help="List installed packages")
    sub.add_parser("clean", help="Clean JPM package cache")
    sub.add_parser("history", help="List recent JPM transactions")

    p_rb = sub.add_parser("rollback", help="Roll back a committed transaction using its saved snapshot")
    p_rb.add_argument("txn_id", type=int)
    return parser


def _emit(payload: object, as_json: bool) -> None:
    if as_json:
        print(json.dumps(payload, indent=2))
        return
    print(json.dumps(payload, indent=2))


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    engine = JPMEngine(
        Path(args.root),
        args.arch,
        keys_dir=Path(args.keys_dir) if args.keys_dir else None,
        cache_dir=Path(args.cache_dir) if args.cache_dir else None,
        db_path=Path(args.db_path) if args.db_path else None,
    )
    try:
        cmd = args.command
        if cmd == "init":
            _emit({"initialized": engine.init_layout()}, args.json)
        elif cmd == "status":
            _emit(engine.status(), args.json)
        elif cmd == "keygen":
            _emit(engine.keygen(Path(args.priv), Path(args.pub)), args.json)
        elif cmd == "build":
            res = engine.build_package(
                Path(args.staging),
                Path(args.output),
                name=args.name,
                version=args.version,
                release=args.release,
                arch=args.pkg_arch,
                description=args.description,
                license_name=args.license,
                maintainer=args.maintainer,
                dependencies=args.dep,
                conflicts=args.conflict,
                private_key_path=Path(args.key) if args.key else None,
                signature_required=True,
            )
            _emit(res, args.json)
        elif cmd == "verify":
            _emit(engine.verify_package(Path(args.package)), args.json)
        elif cmd == "repo-index":
            _emit(
                engine.generate_repo_index(
                    Path(args.repo_dir),
                    repo_name=args.repo_name,
                    arch=args.repo_arch,
                    private_key_path=Path(args.priv),
                    public_key_path=Path(args.pub),
                ),
                args.json,
            )
        elif cmd == "update":
            _emit(engine.update_from_local_repo(Path(args.repo_dir)), args.json)
        elif cmd == "upgrade":
            _emit(engine.upgrade_all(), args.json)
        elif cmd == "install":
            target_path = Path(args.target)
            if target_path.suffix == ".jpk" and target_path.exists():
                _emit(engine.install_jpk(target_path), args.json)
            else:
                _emit(engine.install_from_repo(args.target), args.json)
        elif cmd == "remove":
            _emit(engine.remove(args.name, force=args.force), args.json)
        elif cmd == "search":
            _emit(engine.search(args.query), args.json)
        elif cmd == "info":
            _emit(engine.info(args.name), args.json)
        elif cmd == "list":
            _emit(engine.list_installed(), args.json)
        elif cmd == "clean":
            _emit(engine.clean_cache(), args.json)
        elif cmd == "history":
            _emit(engine.db.list_transactions(), args.json)
        elif cmd == "rollback":
            _emit(engine.rollback(args.txn_id), args.json)
        return 0
    except JPMError as exc:
        print(f"[jpm] Error: {exc}", file=sys.stderr)
        return 2
    finally:
        engine.close()


if __name__ == "__main__":
    raise SystemExit(main())
