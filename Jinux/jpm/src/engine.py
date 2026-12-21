"""Core JPM transaction engine: install, upgrade, remove, rollback, repo sync."""

from __future__ import annotations

import json
import os
import shutil
import tempfile
from pathlib import Path
from typing import Any

from archive import build_jpk, inspect_and_extract_jpk
from crypto import (
    generate_ed25519_keypair,
    key_id_from_public_key,
    sha256_file,
    sign_file_ed25519,
    verify_signature_ed25519,
)
from database import PackageDatabase, utc_now
from errors import (
    ConflictError,
    DependencyError,
    PackageNotFoundError,
    SecurityError,
    TransactionError,
)
from manifest import validate_safe_relpath
from resolver import (
    check_declared_conflicts,
    check_installed_dependencies,
    is_newer_package,
    resolve_install_order,
)


class JPMEngine:
    def __init__(
        self,
        root_dir: Path,
        arch: str,
        *,
        keys_dir: Path | None = None,
        cache_dir: Path | None = None,
        db_path: Path | None = None,
    ) -> None:
        if arch not in ("x86_64", "aarch64"):
            raise ValueError(f"Unsupported system architecture: {arch!r}")
        self.root_dir = root_dir.resolve()
        self.arch = arch
        self.keys_dir = (keys_dir or (self.root_dir / "etc" / "jpm" / "keys")).resolve()
        self.cache_dir = (cache_dir or (self.root_dir / "var" / "cache" / "jpm")).resolve()
        self.txn_dir = (self.root_dir / "var" / "lib" / "jpm" / "txn").resolve()
        self.db_path = (db_path or (self.root_dir / "var" / "lib" / "jpm" / "jpm.db")).resolve()
        self.db = PackageDatabase(self.db_path)

    def close(self) -> None:
        self.db.close()

    def init_layout(self) -> list[str]:
        dirs = [self.keys_dir, self.cache_dir, self.txn_dir, self.db_path.parent]
        for d in dirs:
            d.mkdir(parents=True, exist_ok=True)
        return [str(d) for d in dirs]

    def status(self) -> dict[str, Any]:
        pkgs = self.db.list_packages()
        repos = self.db.list_repositories()
        pub_keys = sorted(p.name for p in self.keys_dir.glob("*.pub")) if self.keys_dir.is_dir() else []
        return {
            "engine": "jpm",
            "version": "0.1.0-alpha",
            "schema_version": 1,
            "arch": self.arch,
            "root_dir": str(self.root_dir),
            "db_path": str(self.db_path),
            "keys_dir": str(self.keys_dir),
            "trusted_keys": pub_keys,
            "installed_count": len(pkgs),
            "repository_count": len(repos),
            "transaction_count": len(self.db.list_transactions(limit=100)),
        }

    def keygen(self, private_key_path: Path, public_key_path: Path) -> dict[str, str]:
        key_id = generate_ed25519_keypair(private_key_path, public_key_path)
        return {
            "key_id": key_id,
            "private_key": str(private_key_path),
            "public_key": str(public_key_path),
        }

    def build_package(self, staging_dir: Path, output_path: Path, **kwargs: Any) -> dict[str, Any]:
        return build_jpk(staging_dir, output_path, **kwargs)

    def verify_package(self, jpk_path: Path, *, allow_unsigned: bool = False) -> dict[str, Any]:
        with tempfile.TemporaryDirectory(prefix="jpm-check-") as tmp:
            return inspect_and_extract_jpk(
                jpk_path,
                Path(tmp) / "payload",
                system_arch=self.arch,
                trusted_keys_dir=self.keys_dir,
                allow_unsigned=allow_unsigned,
            )

    def generate_repo_index(
        self,
        repo_dir: Path,
        *,
        repo_name: str,
        arch: str,
        private_key_path: Path,
        public_key_path: Path,
    ) -> dict[str, Any]:
        if not repo_dir.is_dir():
            raise PackageNotFoundError(f"Repository directory does not exist: {repo_dir}")
        key_id = key_id_from_public_key(public_key_path)
        packages: list[dict[str, Any]] = []
        for jpk_file in sorted(repo_dir.glob("*.jpk")):
            with tempfile.TemporaryDirectory(prefix="jpm-index-") as tmp:
                # Inspect archive metadata without rejecting foreign arch in multi-arch dirs.
                res = inspect_and_extract_jpk(
                    jpk_file,
                    Path(tmp) / "out",
                    system_arch=arch if arch != "noarch" else "x86_64",
                    trusted_keys_dir=public_key_path.parent,
                    allow_unsigned=False,
                )
            m = res["manifest"]
            packages.append({
                "name": m["name"],
                "version": m["version"],
                "release": m["release"],
                "arch": m["arch"],
                "filename": jpk_file.name,
                "sha256": res["archive_sha256"],
                "size_bytes": jpk_file.stat().st_size,
                "dependencies": m["dependencies"],
                "conflicts": m["conflicts"],
            })

        index_data = {
            "schema_version": 1,
            "repository": repo_name,
            "arch": arch,
            "generated_at": utc_now(),
            "signing_key_id": key_id,
            "packages": packages,
        }
        index_path = repo_dir / "repository.json"
        index_path.write_text(json.dumps(index_data, indent=2) + "\n", encoding="utf-8")
        sig_path = repo_dir / "repository.json.sig"
        sign_file_ed25519(index_path, private_key_path, sig_path)
        return {"index_path": str(index_path), "signature_path": str(sig_path), "count": len(packages), "key_id": key_id}

    def update_from_local_repo(self, repo_dir: Path, *, allow_unsigned: bool = False) -> dict[str, Any]:
        index_path = repo_dir / "repository.json"
        sig_path = repo_dir / "repository.json.sig"
        if not index_path.is_file():
            raise PackageNotFoundError(f"Repository index not found: {index_path}")
        if not allow_unsigned:
            verified_key = verify_signature_ed25519(index_path, sig_path, self.keys_dir)
        else:
            verified_key = "UNSIGNED"
        data = json.loads(index_path.read_text(encoding="utf-8"))
        if data.get("schema_version") != 1 or not isinstance(data.get("packages"), list):
            raise SecurityError("Invalid repository.json schema_version or packages array.")
        self.db.save_repository(
            name=str(data["repository"]),
            source_path=str(repo_dir.resolve()),
            arch=str(data["arch"]),
            signing_key_id=verified_key,
            index_data=data,
        )
        return {
            "repository": data["repository"],
            "arch": data["arch"],
            "packages_indexed": len(data["packages"]),
            "signing_key_id": verified_key,
        }

    def _available_packages(self) -> dict[str, dict[str, Any]]:
        available: dict[str, dict[str, Any]] = {}
        for repo in self.db.list_repositories():
            repo_dir = Path(repo["source_path"])
            for pkg in repo["index"].get("packages", []):
                if pkg.get("arch") not in (self.arch, "noarch"):
                    continue
                name = str(pkg["name"])
                existing = available.get(name)
                if not existing or is_newer_package(
                    str(pkg["version"]),
                    int(pkg["release"]),
                    str(existing["version"]),
                    int(existing["release"]),
                ):
                    available[name] = {
                        **pkg,
                        "_repo_dir": str(repo_dir),
                        "_repository": repo["name"],
                    }
        return available

    def search(self, query: str) -> list[dict[str, Any]]:
        q = query.lower().strip()
        results = []
        for name, pkg in sorted(self._available_packages().items()):
            if not q or q in name.lower():
                installed = self.db.get_package(name)
                results.append({
                    "name": name,
                    "version": pkg["version"],
                    "release": pkg["release"],
                    "arch": pkg["arch"],
                    "repository": pkg["_repository"],
                    "installed_version": installed["version"] if installed else None,
                })
        return results

    def info(self, name: str) -> dict[str, Any]:
        installed = self.db.get_package(name)
        available = self._available_packages().get(name)
        if not installed and not available:
            raise PackageNotFoundError(f"Package '{name}' not found (installed or in synced repositories).")
        return {
            "name": name,
            "installed": installed,
            "available": available,
        }

    def list_installed(self) -> list[dict[str, Any]]:
        return self.db.list_packages()

    def _backup_existing_files(self, backup_dir: Path, relpaths: list[str]) -> dict[str, Any]:
        """Snapshot existing target files (and track newly created paths) for atomic rollback."""
        backup_dir.mkdir(parents=True, exist_ok=True)
        existed: list[dict[str, str]] = []
        created: list[str] = []
        for relpath in relpaths:
            validate_safe_relpath(relpath)
            target = self.root_dir / relpath
            if target.is_file() or target.is_symlink():
                bkp_target = backup_dir / "files" / relpath
                bkp_target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(target, bkp_target)
                mode = f"0{target.stat().st_mode & 0o777:03o}"
                existed.append({"path": relpath, "mode": mode})
            else:
                created.append(relpath)
        meta = {"existed": existed, "created": created}
        (backup_dir / "rollback.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
        return meta

    def _restore_snapshot(self, backup_dir: Path, prev_manifest: dict[str, Any] | None) -> None:
        rollback_file = backup_dir / "rollback.json"
        if not rollback_file.is_file():
            raise TransactionError(f"Rollback metadata missing in {backup_dir}")
        meta = json.loads(rollback_file.read_text(encoding="utf-8"))
        for relpath in meta.get("created", []):
            validate_safe_relpath(relpath)
            target = self.root_dir / relpath
            if target.exists() or target.is_symlink():
                target.unlink()
        for entry in meta.get("existed", []):
            relpath = entry["path"]
            validate_safe_relpath(relpath)
            src = backup_dir / "files" / relpath
            target = self.root_dir / relpath
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, target)
            target.chmod(int(entry["mode"], 8))
        if prev_manifest is not None:
            self.db.record_install(prev_manifest, explicit=bool(prev_manifest.get("explicit", 1)))

    def install_jpk(
        self,
        jpk_path: Path,
        *,
        allow_unsigned: bool = False,
        expected_sha256: str | None = None,
        explicit: bool = True,
        _fail_after_files: int | None = None,
    ) -> dict[str, Any]:
        """Verify and transactionally install a single .jpk archive with atomic rollback."""
        self.init_layout()
        with tempfile.TemporaryDirectory(prefix="jpm-stage-") as tmp:
            stage_dir = Path(tmp) / "payload"
            result = inspect_and_extract_jpk(
                jpk_path,
                stage_dir,
                system_arch=self.arch,
                trusted_keys_dir=self.keys_dir,
                allow_unsigned=allow_unsigned,
                expected_sha256=expected_sha256,
            )
            manifest = result["manifest"]
            pkg_name = manifest["name"]
            installed_map = {p["name"]: self.db.get_package(p["name"]) or p for p in self.db.list_packages()}

            check_installed_dependencies(manifest, installed_map)
            check_declared_conflicts(
                pkg_name,
                manifest["conflicts"],
                installed_map,
                candidate_version=manifest["version"],
            )

            # Check file ownership collisions against other packages.
            for fentry in manifest["files"]:
                owner = self.db.get_file_owner(fentry["path"])
                if owner and owner != pkg_name:
                    raise ConflictError(
                        f"File collision: '{fentry['path']}' is already owned by package '{owner}'."
                    )

            prev_pkg = self.db.get_package(pkg_name)
            action = "upgrade" if prev_pkg else "install"
            all_relpaths = sorted(
                {f["path"] for f in manifest["files"]}
                | ({f["path"] for f in prev_pkg["files"]} if prev_pkg else set())
            )
            backup_dir = self.txn_dir / f"pending-{pkg_name}-{os.getpid()}"
            if backup_dir.exists():
                shutil.rmtree(backup_dir)
            self._backup_existing_files(backup_dir, all_relpaths)
            if prev_pkg:
                (backup_dir / "prev_manifest.json").write_text(json.dumps(prev_pkg, indent=2), encoding="utf-8")

            txn_id = self.db.create_transaction(
                action=action,
                package_name=pkg_name,
                from_version=prev_pkg["version"] if prev_pkg else None,
                to_version=manifest["version"],
                backup_dir=str(backup_dir),
                detail={"archive": jpk_path.name, "verified_key_id": result["verified_key_id"]},
            )
            final_backup = self.txn_dir / f"txn-{txn_id}"
            backup_dir.rename(final_backup)
            # Store final path in DB detail.
            with_path = {"archive": jpk_path.name, "verified_key_id": result["verified_key_id"], "backup_dir": str(final_backup)}

            try:
                written = 0
                for fentry in manifest["files"]:
                    relpath = fentry["path"]
                    src = stage_dir / relpath
                    dst = self.root_dir / relpath
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    tmp_dst = dst.parent / f".{dst.name}.jpm-tmp-{txn_id}"
                    shutil.copy2(src, tmp_dst)
                    tmp_dst.chmod(int(fentry["mode"], 8))
                    os.replace(tmp_dst, dst)
                    written += 1
                    if _fail_after_files is not None and written >= _fail_after_files:
                        raise RuntimeError("Simulated mid-transaction failure")

                # Remove obsolete files owned by the previous version on upgrade.
                new_paths = {f["path"] for f in manifest["files"]}
                if prev_pkg:
                    for old_f in prev_pkg["files"]:
                        if old_f["path"] not in new_paths:
                            old_target = self.root_dir / old_f["path"]
                            if old_target.exists():
                                old_target.unlink()

                self.db.record_install(manifest, explicit=explicit)
                self.db.finish_transaction(txn_id, "committed", with_path)
                return {
                    "txn_id": txn_id,
                    "action": action,
                    "name": pkg_name,
                    "version": manifest["version"],
                    "arch": manifest["arch"],
                    "verified_key_id": result["verified_key_id"],
                    "files_installed": len(manifest["files"]),
                }
            except Exception as exc:
                self._restore_snapshot(final_backup, prev_pkg)
                if prev_pkg is None:
                    self.db.remove_package(pkg_name)
                self.db.finish_transaction(txn_id, "rolled_back", {**with_path, "error": str(exc)})
                raise TransactionError(f"Transaction {txn_id} failed and was rolled back: {exc}") from exc

    def install_from_repo(self, package_name: str, *, allow_unsigned: bool = False) -> list[dict[str, Any]]:
        available = self._available_packages()
        installed = {p["name"]: self.db.get_package(p["name"]) or p for p in self.db.list_packages()}
        order = resolve_install_order(package_name, installed, available)
        results: list[dict[str, Any]] = []
        for idx, name in enumerate(order):
            meta = available[name]
            jpk_path = Path(meta["_repo_dir"]) / meta["filename"]
            is_root = idx == len(order) - 1
            res = self.install_jpk(
                jpk_path,
                allow_unsigned=allow_unsigned,
                expected_sha256=meta["sha256"],
                explicit=is_root,
            )
            results.append(res)
        return results

    def upgrade_all(self, *, allow_unsigned: bool = False) -> list[dict[str, Any]]:
        available = self._available_packages()
        upgraded: list[dict[str, Any]] = []
        for pkg in self.db.list_packages():
            cand = available.get(pkg["name"])
            if cand and is_newer_package(str(cand["version"]), int(cand["release"]), str(pkg["version"]), int(pkg["release"])):
                upgraded.extend(self.install_from_repo(pkg["name"], allow_unsigned=allow_unsigned))
        return upgraded

    def remove(self, name: str, *, force: bool = False) -> dict[str, Any]:
        pkg = self.db.get_package(name)
        if not pkg:
            raise PackageNotFoundError(f"Package '{name}' is not installed.")
        rdeps = self.db.reverse_dependencies(name)
        if rdeps and not force:
            dep_list = ", ".join(f"{p} ({s})" for p, s in rdeps)
            raise DependencyError(f"Cannot remove '{name}'; required by: {dep_list}")

        backup_dir = self.txn_dir / f"pending-rm-{name}-{os.getpid()}"
        if backup_dir.exists():
            shutil.rmtree(backup_dir)
        self._backup_existing_files(backup_dir, [f["path"] for f in pkg["files"]])
        (backup_dir / "prev_manifest.json").write_text(json.dumps(pkg, indent=2), encoding="utf-8")

        txn_id = self.db.create_transaction(
            action="remove",
            package_name=name,
            from_version=pkg["version"],
            to_version=None,
            backup_dir=str(backup_dir),
            detail={"files": len(pkg["files"])},
        )
        final_backup = self.txn_dir / f"txn-{txn_id}"
        backup_dir.rename(final_backup)

        try:
            for fentry in pkg["files"]:
                target = self.root_dir / fentry["path"]
                if target.exists() or target.is_symlink():
                    target.unlink()
            self.db.remove_package(name)
            self.db.finish_transaction(txn_id, "committed", {"backup_dir": str(final_backup), "files": len(pkg["files"])})
            return {"txn_id": txn_id, "action": "remove", "name": name, "removed_version": pkg["version"]}
        except Exception as exc:
            self._restore_snapshot(final_backup, pkg)
            self.db.finish_transaction(txn_id, "rolled_back", {"error": str(exc)})
            raise TransactionError(f"Removal transaction {txn_id} failed and was rolled back: {exc}") from exc

    def rollback(self, txn_id: int) -> dict[str, Any]:
        txn = self.db.get_transaction(txn_id)
        if not txn:
            raise PackageNotFoundError(f"Transaction {txn_id} not found.")
        if txn["status"] != "committed":
            raise TransactionError(f"Only committed transactions can be rolled back (status={txn['status']}).")
        backup_dir = Path(txn["detail"].get("backup_dir") or txn["backup_dir"] or "")
        if not backup_dir.is_dir():
            raise TransactionError(f"Backup snapshot directory missing for transaction {txn_id}.")
        prev_file = backup_dir / "prev_manifest.json"
        prev_manifest = json.loads(prev_file.read_text(encoding="utf-8")) if prev_file.is_file() else None
        self._restore_snapshot(backup_dir, prev_manifest)
        if prev_manifest is None:
            self.db.remove_package(txn["package_name"])
        self.db.finish_transaction(txn_id, "rolled_back", {**txn["detail"], "rolled_back_at": utc_now()})
        return {
            "txn_id": txn_id,
            "package": txn["package_name"],
            "restored_version": prev_manifest["version"] if prev_manifest else None,
        }

    def clean_cache(self) -> dict[str, Any]:
        removed = 0
        if self.cache_dir.is_dir():
            for child in list(self.cache_dir.iterdir()):
                if child.is_dir():
                    shutil.rmtree(child)
                else:
                    child.unlink()
                removed += 1
        return {"cache_dir": str(self.cache_dir), "removed_entries": removed}
