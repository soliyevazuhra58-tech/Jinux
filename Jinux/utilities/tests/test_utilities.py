"""Unit tests for all 8 Phase 7 Jinux system utilities."""

from __future__ import annotations

import json
import subprocess
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BIN_DIR = REPO_ROOT / "utilities" / "bin"


def _run_util(name: str, *args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [str(BIN_DIR / name), *args],
        capture_output=True,
        text=True,
        check=False,
    )


class TestJinuxUtilities(unittest.TestCase):
    def test_jinfo_json(self) -> None:
        proc = _run_util("jinfo", "--json")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        data = json.loads(proc.stdout)
        self.assertIn("kernel", data)
        self.assertIn("arch", data)
        self.assertIn("disk_root", data)

    def test_jsetup_dry_run_and_apply_to_staging_root(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            dry = _run_util("jsetup", "--root", str(root), "--hostname", "jinux-01", "--json")
            self.assertEqual(dry.returncode, 0, dry.stderr)
            self.assertEqual(json.loads(dry.stdout)["mode"], "dry-run")
            self.assertFalse((root / "etc" / "hostname").exists())

            applied = _run_util("jsetup", "--root", str(root), "--hostname", "jinux-01", "--apply", "--json")
            self.assertEqual(applied.returncode, 0, applied.stderr)
            self.assertEqual((root / "etc" / "hostname").read_text(encoding="utf-8").strip(), "jinux-01")

            bad = _run_util("jsetup", "--root", str(root), "--hostname", "bad;host")
            self.assertEqual(bad.returncode, 2)

    def test_jservice_rejects_invalid_unit_name(self) -> None:
        bad = _run_util("jservice", "status", "sshd;rm -rf /")
        self.assertEqual(bad.returncode, 2)
        missing = _run_util("jservice", "status")
        self.assertEqual(missing.returncode, 2)

    def test_jupdate_dry_run_and_check_via_jpm(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            dry = _run_util("jupdate", "system", "--root", str(root), "--dry-run", "--json")
            self.assertEqual(dry.returncode, 0, dry.stderr)
            self.assertEqual(json.loads(dry.stdout)["mode"], "dry-run")

            check = _run_util("jupdate", "check", "--root", str(root), "--arch", "x86_64", "--json")
            self.assertEqual(check.returncode, 0, check.stderr)
            self.assertEqual(json.loads(check.stdout)["engine"], "jpm")

    def test_jdoctor_full_and_sshd_check(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ssh_dir = root / "etc" / "ssh"
            ssh_dir.mkdir(parents=True)
            (ssh_dir / "sshd_config").write_text(
                "PermitRootLogin no\nPasswordAuthentication no\n",
                encoding="utf-8",
            )
            proc = _run_util("jdoctor", "--full", "--root", str(root), "--json")
            self.assertEqual(proc.returncode, 0, proc.stderr)
            data = json.loads(proc.stdout)
            sshd_check = next(c for c in data["checks"] if c["name"] == "sshd_config")
            self.assertEqual(sshd_check["status"], "ok")

    def test_jlogs_validation(self) -> None:
        bad_lines = _run_util("jlogs", "--lines", "99999")
        self.assertEqual(bad_lines.returncode, 2)
        bad_unit = _run_util("jlogs", "--unit", "../etc/passwd")
        self.assertEqual(bad_unit.returncode, 2)

    def test_jusers_audit_and_safe_add(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            etc = root / "etc"
            etc.mkdir(parents=True)
            (etc / "passwd").write_text(
                "root:x:0:0:root:/root:/bin/bash\nalice:x:1000:1000::/home/alice:/bin/bash\n",
                encoding="utf-8",
            )
            (etc / "group").write_text("root:x:0:\nwheel:x:10:alice\n", encoding="utf-8")

            audit = _run_util("jusers", "audit", "--root", str(root), "--json")
            self.assertEqual(audit.returncode, 0, audit.stderr)
            payload = json.loads(audit.stdout)
            self.assertEqual(payload["uid_zero_accounts"], ["root"])
            self.assertEqual(payload["human_accounts"], ["alice"])

            dry_add = _run_util("jusers", "add", "bob", "--root", str(root), "--json")
            self.assertEqual(dry_add.returncode, 0, dry_add.stderr)
            self.assertEqual(json.loads(dry_add.stdout)["mode"], "dry-run")

            bad_user = _run_util("jusers", "add", "bob;evil", "--root", str(root))
            self.assertEqual(bad_user.returncode, 2)

    def test_jnetwork_check_config_and_dns(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            etc = root / "etc"
            etc.mkdir(parents=True)
            (etc / "resolv.conf").write_text("nameserver 1.1.1.1\n", encoding="utf-8")
            cfg = _run_util("jnetwork", "check-config", "--root", str(root), "--json")
            self.assertEqual(cfg.returncode, 0, cfg.stderr)
            dns = _run_util("jnetwork", "dns", "--root", str(root), "--json")
            self.assertEqual(dns.returncode, 0, dns.stderr)
            self.assertIn("1.1.1.1", json.loads(dns.stdout)["content"])


if __name__ == "__main__":
    unittest.main()
