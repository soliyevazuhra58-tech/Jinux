"""SQLite package database and transaction log for JPM."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS packages (
    name TEXT PRIMARY KEY,
    version TEXT NOT NULL,
    release INTEGER NOT NULL,
    arch TEXT NOT NULL,
    description TEXT NOT NULL,
    license TEXT NOT NULL,
    maintainer TEXT NOT NULL,
    sha256 TEXT NOT NULL,
    installed_at TEXT NOT NULL,
    explicit INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS package_files (
    package_name TEXT NOT NULL REFERENCES packages(name) ON DELETE CASCADE,
    path TEXT NOT NULL UNIQUE,
    sha256 TEXT NOT NULL,
    mode TEXT NOT NULL,
    PRIMARY KEY (package_name, path)
);

CREATE TABLE IF NOT EXISTS dependencies (
    package_name TEXT NOT NULL REFERENCES packages(name) ON DELETE CASCADE,
    spec TEXT NOT NULL,
    PRIMARY KEY (package_name, spec)
);

CREATE TABLE IF NOT EXISTS conflicts (
    package_name TEXT NOT NULL REFERENCES packages(name) ON DELETE CASCADE,
    spec TEXT NOT NULL,
    PRIMARY KEY (package_name, spec)
);

CREATE TABLE IF NOT EXISTS repositories (
    name TEXT PRIMARY KEY,
    source_path TEXT NOT NULL,
    arch TEXT NOT NULL,
    signing_key_id TEXT NOT NULL,
    synced_at TEXT NOT NULL,
    index_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    status TEXT NOT NULL,
    package_name TEXT NOT NULL,
    from_version TEXT,
    to_version TEXT,
    backup_dir TEXT,
    detail_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    completed_at TEXT
);
"""


class PackageDatabase:
    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(str(self.db_path))
        self._conn.row_factory = sqlite3.Row
        self._conn.executescript(SCHEMA_SQL)
        self._conn.commit()

    def close(self) -> None:
        self._conn.close()

    def list_packages(self) -> list[dict[str, Any]]:
        rows = self._conn.execute("SELECT * FROM packages ORDER BY name ASC").fetchall()
        return [dict(r) for r in rows]

    def get_package(self, name: str) -> dict[str, Any] | None:
        row = self._conn.execute("SELECT * FROM packages WHERE name = ?", (name,)).fetchone()
        if not row:
            return None
        pkg = dict(row)
        pkg["files"] = [
            dict(r)
            for r in self._conn.execute(
                "SELECT path, sha256, mode FROM package_files WHERE package_name = ? ORDER BY path ASC",
                (name,),
            ).fetchall()
        ]
        pkg["dependencies"] = [
            r["spec"]
            for r in self._conn.execute(
                "SELECT spec FROM dependencies WHERE package_name = ? ORDER BY spec ASC",
                (name,),
            ).fetchall()
        ]
        pkg["conflicts"] = [
            r["spec"]
            for r in self._conn.execute(
                "SELECT spec FROM conflicts WHERE package_name = ? ORDER BY spec ASC",
                (name,),
            ).fetchall()
        ]
        return pkg

    def get_file_owner(self, relpath: str) -> str | None:
        row = self._conn.execute(
            "SELECT package_name FROM package_files WHERE path = ?",
            (relpath,),
        ).fetchone()
        return str(row["package_name"]) if row else None

    def record_install(self, manifest: dict[str, Any], explicit: bool = True) -> None:
        name = manifest["name"]
        with self._conn:
            self._conn.execute("DELETE FROM package_files WHERE package_name = ?", (name,))
            self._conn.execute("DELETE FROM dependencies WHERE package_name = ?", (name,))
            self._conn.execute("DELETE FROM conflicts WHERE package_name = ?", (name,))
            self._conn.execute(
                """
                INSERT INTO packages (name, version, release, arch, description, license, maintainer, sha256, installed_at, explicit)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(name) DO UPDATE SET
                    version = excluded.version,
                    release = excluded.release,
                    arch = excluded.arch,
                    description = excluded.description,
                    license = excluded.license,
                    maintainer = excluded.maintainer,
                    sha256 = excluded.sha256,
                    installed_at = excluded.installed_at,
                    explicit = excluded.explicit
                """,
                (
                    name,
                    manifest["version"],
                    manifest["release"],
                    manifest["arch"],
                    manifest["description"],
                    manifest["license"],
                    manifest["maintainer"],
                    manifest["sha256"],
                    utc_now(),
                    1 if explicit else 0,
                ),
            )
            self._conn.executemany(
                "INSERT INTO package_files (package_name, path, sha256, mode) VALUES (?, ?, ?, ?)",
                [(name, f["path"], f["sha256"], f["mode"]) for f in manifest["files"]],
            )
            self._conn.executemany(
                "INSERT INTO dependencies (package_name, spec) VALUES (?, ?)",
                [(name, spec) for spec in manifest["dependencies"]],
            )
            self._conn.executemany(
                "INSERT INTO conflicts (package_name, spec) VALUES (?, ?)",
                [(name, spec) for spec in manifest["conflicts"]],
            )

    def remove_package(self, name: str) -> None:
        with self._conn:
            self._conn.execute("DELETE FROM packages WHERE name = ?", (name,))

    def reverse_dependencies(self, target_name: str) -> list[tuple[str, str]]:
        rows = self._conn.execute(
            "SELECT package_name, spec FROM dependencies WHERE package_name != ?",
            (target_name,),
        ).fetchall()
        dependents: list[tuple[str, str]] = []
        for row in rows:
            spec = str(row["spec"])
            base = spec.split(">=")[0].split("<=")[0].split("==")[0].split(">")[0].split("<")[0].split("=")[0].strip()
            if base == target_name:
                dependents.append((str(row["package_name"]), spec))
        return dependents

    def save_repository(
        self,
        name: str,
        source_path: str,
        arch: str,
        signing_key_id: str,
        index_data: dict[str, Any],
    ) -> None:
        with self._conn:
            self._conn.execute(
                """
                INSERT INTO repositories (name, source_path, arch, signing_key_id, synced_at, index_json)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(name) DO UPDATE SET
                    source_path = excluded.source_path,
                    arch = excluded.arch,
                    signing_key_id = excluded.signing_key_id,
                    synced_at = excluded.synced_at,
                    index_json = excluded.index_json
                """,
                (name, source_path, arch, signing_key_id, utc_now(), json.dumps(index_data)),
            )

    def list_repositories(self) -> list[dict[str, Any]]:
        rows = self._conn.execute("SELECT * FROM repositories ORDER BY name ASC").fetchall()
        result: list[dict[str, Any]] = []
        for r in rows:
            item = dict(r)
            item["index"] = json.loads(item.pop("index_json"))
            result.append(item)
        return result

    def create_transaction(
        self,
        action: str,
        package_name: str,
        from_version: str | None,
        to_version: str | None,
        backup_dir: str | None,
        detail: dict[str, Any],
    ) -> int:
        with self._conn:
            cur = self._conn.execute(
                """
                INSERT INTO transactions (action, status, package_name, from_version, to_version, backup_dir, detail_json, created_at)
                VALUES (?, 'started', ?, ?, ?, ?, ?, ?)
                """,
                (action, package_name, from_version, to_version, backup_dir, json.dumps(detail), utc_now()),
            )
            return int(cur.lastrowid)

    def finish_transaction(self, txn_id: int, status: str, detail: dict[str, Any] | None = None) -> None:
        with self._conn:
            if detail is not None:
                self._conn.execute(
                    "UPDATE transactions SET status = ?, detail_json = ?, completed_at = ? WHERE id = ?",
                    (status, json.dumps(detail), utc_now(), txn_id),
                )
            else:
                self._conn.execute(
                    "UPDATE transactions SET status = ?, completed_at = ? WHERE id = ?",
                    (status, utc_now(), txn_id),
                )

    def get_transaction(self, txn_id: int) -> dict[str, Any] | None:
        row = self._conn.execute("SELECT * FROM transactions WHERE id = ?", (txn_id,)).fetchone()
        if not row:
            return None
        item = dict(row)
        item["detail"] = json.loads(item.pop("detail_json"))
        return item

    def list_transactions(self, limit: int = 30) -> list[dict[str, Any]]:
        rows = self._conn.execute(
            "SELECT * FROM transactions ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
        result: list[dict[str, Any]] = []
        for r in rows:
            item = dict(r)
            item["detail"] = json.loads(item.pop("detail_json"))
            result.append(item)
        return result
