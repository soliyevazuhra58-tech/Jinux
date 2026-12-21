"""End-to-end unit tests for the Phase 6 JPM Package Manager engine."""

from __future__ import annotations

import io
import json
import sys
import tarfile
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "jpm" / "src"))

import cli  # noqa: E402
from engine import JPMEngine  # noqa: E402
from errors import (  # noqa: E402
    ArchitectureError,
    ConflictError,
    DependencyError,
    SecurityError,
    TransactionError,
)


def _create_staged_files(base: Path, files: dict[str, tuple[str, int]]) -> Path:
    base.mkdir(parents=True, exist_ok=True)
    for relpath, (content, mode) in files.items():
        target = base / relpath
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        target.chmod(mode)
    return base


class TestJPMEngine(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory(prefix="jpm-test-")
        self.base = Path(self.tmp.name)
        self.root = self.base / "rootfs"
        self.keys_priv_dir = self.base / "signing"
        self.keys_pub_dir = self.root / "etc" / "jpm" / "keys"
        self.repo_dir = self.base / "repo"
        self.repo_dir.mkdir(parents=True, exist_ok=True)

        self.engine = JPMEngine(self.root, "x86_64")
        self.engine.init_layout()
        self.priv_key = self.keys_priv_dir / "jinux.key"
        self.pub_key = self.keys_pub_dir / "jinux.pub"
        self.key_info = self.engine.keygen(self.priv_key, self.pub_key)

    def tearDown(self) -> None:
        self.engine.close()
        self.tmp.cleanup()

    def _build_pkg(
        self,
        name: str,
        version: str,
        files: dict[str, tuple[str, int]],
        *,
        arch: str = "x86_64",
        deps: list[str] | None = None,
        conflicts: list[str] | None = None,
        release: int = 1,
    ) -> Path:
        stage = _create_staged_files(self.base / f"stage-{name}-{version}-{arch}", files)
        out = self.repo_dir / f"{name}-{version}-{arch}.jpk"
        self.engine.build_package(
            stage,
            out,
            name=name,
            version=version,
            release=release,
            arch=arch,
            description=f"Test package {name}",
            license_name="MIT",
            maintainer="Jinux Test",
            dependencies=deps or [],
            conflicts=conflicts or [],
            private_key_path=self.priv_key,
            signature_required=True,
        )
        return out

    def test_build_verify_install_remove_and_rollback(self) -> None:
        jpk = self._build_pkg("hello", "1.0.0", {"usr/bin/hello": ("#!/bin/sh\necho hi\n", 0o755)})
        verified = self.engine.verify_package(jpk)
        self.assertEqual(verified["verified_key_id"], self.key_info["key_id"])

        res = self.engine.install_jpk(jpk)
        self.assertEqual(res["action"], "install")
        self.assertTrue((self.root / "usr" / "bin" / "hello").is_file())

        # Roll back the install -> file removed & package unregistered.
        rb = self.engine.rollback(res["txn_id"])
        self.assertIsNone(rb["restored_version"])
        self.assertFalse((self.root / "usr" / "bin" / "hello").exists())
        self.assertEqual(self.engine.list_installed(), [])

        # Re-install and remove cleanly.
        self.engine.install_jpk(jpk)
        rm = self.engine.remove("hello")
        self.assertEqual(rm["removed_version"], "1.0.0")
        self.assertFalse((self.root / "usr" / "bin" / "hello").exists())

    def test_rejects_tampered_manifest_and_untrusted_key(self) -> None:
        jpk = self._build_pkg("core", "1.0.0", {"usr/share/core/info": ("ok", 0o644)})
        tampered = self.base / "tampered.jpk"
        with tarfile.open(jpk, "r:gz") as src, tarfile.open(tampered, "w:gz") as dst:
            for member in src.getmembers():
                raw = src.extractfile(member).read()  # type: ignore[union-attr]
                if member.name == "manifest.json":
                    m = json.loads(raw.decode("utf-8"))
                    m["description"] = "TAMPERED DESCRIPTION"
                    raw = json.dumps(m).encode("utf-8")
                info = tarfile.TarInfo(name=member.name)
                info.size = len(raw)
                info.mode = 0o644
                dst.addfile(info, io.BytesIO(raw))

        with self.assertRaises(SecurityError):
            self.engine.verify_package(tampered)

        # Untrusted key dir must also reject valid package.
        other_engine = JPMEngine(self.base / "other-root", "x86_64")
        other_engine.init_layout()
        try:
            with self.assertRaises(SecurityError):
                other_engine.verify_package(jpk)
        finally:
            other_engine.close()

    def test_rejects_architecture_mismatch_and_path_traversal(self) -> None:
        arm_jpk = self._build_pkg("armtool", "1.0.0", {"usr/bin/armtool": ("arm", 0o755)}, arch="aarch64")
        with self.assertRaises(ArchitectureError):
            self.engine.install_jpk(arm_jpk)

        evil_jpk = self.base / "evil.jpk"
        with tarfile.open(evil_jpk, "w:gz") as tar:
            data = b"pwn"
            info = tarfile.TarInfo(name="../escape.txt")
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
        with self.assertRaises(SecurityError):
            self.engine.verify_package(evil_jpk)

    def test_repo_sync_dependencies_upgrade_and_reverse_dep_guard(self) -> None:
        self._build_pkg("libz", "1.3.0", {"usr/lib/libz.so": ("v1", 0o644)})
        self._build_pkg("git", "2.46.0", {"usr/bin/git": ("git", 0o755)}, deps=["libz>=1.2"])
        self.engine.generate_repo_index(
            self.repo_dir,
            repo_name="core",
            arch="x86_64",
            private_key_path=self.priv_key,
            public_key_path=self.pub_key,
        )
        sync = self.engine.update_from_local_repo(self.repo_dir)
        self.assertEqual(sync["packages_indexed"], 2)
        self.assertEqual(sync["signing_key_id"], self.key_info["key_id"])

        results = self.engine.install_from_repo("git")
        self.assertEqual([r["name"] for r in results], ["libz", "git"])

        # Reverse dependency prevents removing libz while git is installed.
        with self.assertRaises(DependencyError):
            self.engine.remove("libz")

        # Upgrade libz via repo sync.
        self._build_pkg("libz", "1.4.0", {"usr/lib/libz.so": ("v2", 0o644)})
        self.engine.generate_repo_index(
            self.repo_dir,
            repo_name="core",
            arch="x86_64",
            private_key_path=self.priv_key,
            public_key_path=self.pub_key,
        )
        self.engine.update_from_local_repo(self.repo_dir)
        upgraded = self.engine.upgrade_all()
        self.assertEqual(len(upgraded), 1)
        self.assertEqual(upgraded[0]["version"], "1.4.0")
        self.assertEqual((self.root / "usr" / "lib" / "libz.so").read_text(encoding="utf-8"), "v2")

        # Search and info reflect installed state.
        hits = self.engine.search("lib")
        self.assertEqual(hits[0]["installed_version"], "1.4.0")
        info = self.engine.info("git")
        self.assertEqual(info["installed"]["version"], "2.46.0")

    def test_conflict_detection_declared_and_file_collision(self) -> None:
        p1 = self._build_pkg("vi-compat", "1.0.0", {"usr/bin/vi": ("vi1", 0o755)})
        p2 = self._build_pkg("nano-compat", "1.0.0", {"usr/bin/nano": ("nano", 0o755)}, conflicts=["vi-compat"])
        p3 = self._build_pkg("other-vi", "1.0.0", {"usr/bin/vi": ("vi2", 0o755)})
        self.engine.install_jpk(p1)
        with self.assertRaises(ConflictError):
            self.engine.install_jpk(p2)
        with self.assertRaises(ConflictError):
            self.engine.install_jpk(p3)

    def test_mid_transaction_failure_triggers_atomic_rollback(self) -> None:
        v1 = self._build_pkg(
            "app",
            "1.0.0",
            {"usr/bin/app": ("v1-bin", 0o755), "etc/app.conf": ("v1-cfg", 0o644)},
        )
        v2 = self._build_pkg(
            "app",
            "2.0.0",
            {"usr/bin/app": ("v2-bin", 0o755), "etc/app.conf": ("v2-cfg", 0o644)},
        )
        self.engine.install_jpk(v1)
        with self.assertRaises(TransactionError):
            self.engine.install_jpk(v2, _fail_after_files=1)

        # Target files and DB version must still match 1.0.0.
        self.assertEqual((self.root / "etc" / "app.conf").read_text(encoding="utf-8"), "v1-cfg")
        self.assertEqual((self.root / "usr" / "bin" / "app").read_text(encoding="utf-8"), "v1-bin")
        self.assertEqual(self.engine.db.get_package("app")["version"], "1.0.0")  # type: ignore[index]

    def test_cli_status_and_clean(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = cli.main(["--root", str(self.root), "--arch", "x86_64", "--json", "status"])
        self.assertEqual(rc, 0)
        payload = json.loads(out.getvalue())
        self.assertEqual(payload["engine"], "jpm")
        self.assertEqual(payload["trusted_keys"], ["jinux.pub"])


if __name__ == "__main__":
    unittest.main()
