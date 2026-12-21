"""Deterministic .jpk archive builder, safety validator, and verifier."""

from __future__ import annotations

import io
import json
import os
import stat
import tarfile
import tempfile
from pathlib import Path
from typing import Any

from crypto import sha256_file, sign_file_ed25519, verify_signature_ed25519
from errors import ArchitectureError, SecurityError
from manifest import ManifestValidationError, validate_manifest, validate_safe_relpath

PAYLOAD_ARCHIVE_NAME = "data.tar.gz"
MANIFEST_NAME = "manifest.json"
SIGNATURE_NAME = "manifest.sig"


def _check_safe_path(relpath: str) -> None:
    try:
        validate_safe_relpath(relpath)
    except ManifestValidationError as exc:
        raise SecurityError(str(exc)) from exc


def _reset_tarinfo(info: tarfile.TarInfo) -> tarfile.TarInfo:
    info.uid = 0
    info.gid = 0
    info.uname = "root"
    info.gname = "root"
    info.mtime = 0
    return info


def build_jpk(
    staging_dir: Path,
    output_path: Path,
    *,
    name: str,
    version: str,
    release: int,
    arch: str,
    description: str,
    license_name: str,
    maintainer: str,
    dependencies: list[str] | None = None,
    conflicts: list[str] | None = None,
    private_key_path: Path | None = None,
    signature_required: bool = True,
) -> dict[str, Any]:
    """Build a deterministic .jpk archive from staging_dir.

    If private_key_path is provided, creates a detached Ed25519 manifest.sig.
    """
    if not staging_dir.is_dir():
        raise SecurityError(f"Staging directory does not exist: {staging_dir}")

    files_meta: list[dict[str, str]] = []
    regular_files: list[tuple[str, Path, int]] = []

    for root, dirs, files in os.walk(staging_dir):
        dirs.sort()
        files.sort()
        for fname in files:
            full_path = Path(root) / fname
            lstat = full_path.lstat()
            if stat.S_ISLNK(lstat.st_mode):
                raise SecurityError(f"Symlinks are not permitted in v1 .jpk payload: {full_path}")
            if not stat.S_ISREG(lstat.st_mode):
                raise SecurityError(f"Only regular files are permitted in v1 .jpk payload: {full_path}")
            relpath = full_path.relative_to(staging_dir).as_posix()
            _check_safe_path(relpath)
            mode_val = stat.S_IMODE(lstat.st_mode) & 0o777
            files_meta.append({
                "path": relpath,
                "sha256": sha256_file(full_path),
                "mode": f"0{mode_val:03o}",
            })
            regular_files.append((relpath, full_path, mode_val))

    if not files_meta:
        raise SecurityError(f"Staging directory contains no regular files: {staging_dir}")

    with tempfile.TemporaryDirectory(prefix="jpm-build-") as tmp:
        tmp_dir = Path(tmp)
        payload_path = tmp_dir / PAYLOAD_ARCHIVE_NAME
        with tarfile.open(payload_path, "w:gz") as data_tar:
            for relpath, full_path, mode_val in regular_files:
                info = tarfile.TarInfo(name=relpath)
                info.size = full_path.stat().st_size
                info.mode = mode_val
                _reset_tarinfo(info)
                with full_path.open("rb") as fh:
                    data_tar.addfile(info, fh)

        payload_sha = sha256_file(payload_path)
        manifest_data: dict[str, Any] = {
            "schema_version": 1,
            "name": name,
            "version": version,
            "release": release,
            "arch": arch,
            "description": description,
            "license": license_name,
            "maintainer": maintainer,
            "sha256": payload_sha,
            "signature_required": signature_required,
            "dependencies": sorted(dependencies or []),
            "conflicts": sorted(conflicts or []),
            "files": files_meta,
        }
        try:
            validate_manifest(manifest_data)
        except ManifestValidationError as exc:
            raise SecurityError(str(exc)) from exc

        manifest_bytes = (json.dumps(manifest_data, indent=2, sort_keys=True) + "\n").encode("utf-8")
        manifest_path = tmp_dir / MANIFEST_NAME
        manifest_path.write_bytes(manifest_bytes)

        sig_path: Path | None = None
        if private_key_path is not None:
            sig_path = tmp_dir / SIGNATURE_NAME
            sign_file_ed25519(manifest_path, private_key_path, sig_path)
        elif signature_required:
            raise SecurityError(
                "signature_required is True but no --key private key was provided for signing."
            )

        output_path.parent.mkdir(parents=True, exist_ok=True)
        with tarfile.open(output_path, "w:gz") as pkg_tar:
            for arc_name, file_path in (
                (MANIFEST_NAME, manifest_path),
                (SIGNATURE_NAME, sig_path),
                (PAYLOAD_ARCHIVE_NAME, payload_path),
            ):
                if file_path is None:
                    continue
                data = file_path.read_bytes()
                info = tarfile.TarInfo(name=arc_name)
                info.size = len(data)
                info.mode = 0o644
                _reset_tarinfo(info)
                pkg_tar.addfile(info, io.BytesIO(data))

    return {
        "path": str(output_path),
        "filename": output_path.name,
        "package_sha256": sha256_file(output_path),
        "size_bytes": output_path.stat().st_size,
        "signed": sig_path is not None,
        "manifest": manifest_data,
    }


def _safe_extract_payload(payload_path: Path, dest_dir: Path, manifest: dict[str, Any]) -> None:
    expected_files = {entry["path"]: entry for entry in manifest["files"]}
    extracted_paths: set[str] = set()
    dest_dir.mkdir(parents=True, exist_ok=True)

    with tarfile.open(payload_path, "r:*") as data_tar:
        for member in data_tar.getmembers():
            _check_safe_path(member.name)
            if member.issym() or member.islnk() or member.isdev() or member.isfifo() or not member.isfile():
                raise SecurityError(f"Unsupported/unsafe tar member type in payload: {member.name!r}")
            if member.name in extracted_paths:
                raise SecurityError(f"Duplicate tar member in payload: {member.name!r}")
            if member.name not in expected_files:
                raise SecurityError(f"Unlisted file in payload not declared in manifest: {member.name!r}")

            target = (dest_dir / member.name).resolve()
            if not str(target).startswith(str(dest_dir.resolve()) + os.sep):
                raise SecurityError(f"Payload entry escapes staging directory: {member.name!r}")

            src = data_tar.extractfile(member)
            if src is None:
                raise SecurityError(f"Unable to read payload file: {member.name!r}")
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("wb") as out:
                out.write(src.read())

            expected = expected_files[member.name]
            actual_sha = sha256_file(target)
            if actual_sha != expected["sha256"]:
                raise SecurityError(
                    f"SHA-256 mismatch for '{member.name}': expected {expected['sha256']}, got {actual_sha}"
                )
            target.chmod(int(expected["mode"], 8))
            extracted_paths.add(member.name)

    missing = sorted(set(expected_files.keys()) - extracted_paths)
    if missing:
        raise SecurityError(f"Payload missing files declared in manifest: {', '.join(missing)}")


def inspect_and_extract_jpk(
    jpk_path: Path,
    dest_dir: Path,
    *,
    system_arch: str,
    trusted_keys_dir: Path,
    allow_unsigned: bool = False,
    expected_sha256: str | None = None,
) -> dict[str, Any]:
    """Verify .jpk archive integrity, Ed25519 signature, arch, and per-file SHA-256 into dest_dir."""
    if not jpk_path.is_file():
        raise SecurityError(f"Package archive not found: {jpk_path}")

    archive_sha = sha256_file(jpk_path)
    if expected_sha256 and archive_sha != expected_sha256:
        raise SecurityError(
            f"Archive SHA-256 mismatch for {jpk_path.name}: expected {expected_sha256}, got {archive_sha}"
        )

    allowed_members = {MANIFEST_NAME, SIGNATURE_NAME, PAYLOAD_ARCHIVE_NAME}
    with tempfile.TemporaryDirectory(prefix="jpm-verify-") as tmp:
        tmp_dir = Path(tmp)
        seen: set[str] = set()
        with tarfile.open(jpk_path, "r:*") as pkg_tar:
            for member in pkg_tar.getmembers():
                _check_safe_path(member.name)
                if member.name not in allowed_members:
                    raise SecurityError(f"Unexpected member inside .jpk archive: {member.name!r}")
                if not member.isfile() or member.issym() or member.islnk():
                    raise SecurityError(f"Invalid member type inside .jpk archive: {member.name!r}")
                if member.name in seen:
                    raise SecurityError(f"Duplicate member inside .jpk archive: {member.name!r}")
                seen.add(member.name)
                src = pkg_tar.extractfile(member)
                if src is None:
                    raise SecurityError(f"Cannot read {member.name} from {jpk_path.name}")
                (tmp_dir / member.name).write_bytes(src.read())

        manifest_path = tmp_dir / MANIFEST_NAME
        payload_path = tmp_dir / PAYLOAD_ARCHIVE_NAME
        sig_path = tmp_dir / SIGNATURE_NAME

        if not manifest_path.is_file() or not payload_path.is_file():
            raise SecurityError(f"Malformed .jpk archive: missing {MANIFEST_NAME} or {PAYLOAD_ARCHIVE_NAME}")

        try:
            manifest_data = json.loads(manifest_path.read_text(encoding="utf-8"))
            validate_manifest(manifest_data)
        except (json.JSONDecodeError, ManifestValidationError) as exc:
            raise SecurityError(f"Invalid manifest.json in {jpk_path.name}: {exc}") from exc

        verified_key_id: str | None = None
        if manifest_data["signature_required"] and not allow_unsigned:
            verified_key_id = verify_signature_ed25519(manifest_path, sig_path, trusted_keys_dir)
        elif sig_path.is_file() and trusted_keys_dir.is_dir() and list(trusted_keys_dir.glob("*.pub")):
            verified_key_id = verify_signature_ed25519(manifest_path, sig_path, trusted_keys_dir)
        elif not allow_unsigned:
            raise SecurityError(
                f"Unsigned package '{manifest_data['name']}' rejected (strict signature verification enabled)."
            )

        if manifest_data["arch"] not in (system_arch, "noarch"):
            raise ArchitectureError(
                f"Package '{manifest_data['name']}' targets '{manifest_data['arch']}', "
                f"incompatible with host architecture '{system_arch}'."
            )

        actual_payload_sha = sha256_file(payload_path)
        if actual_payload_sha != manifest_data["sha256"]:
            raise SecurityError(
                f"Payload archive SHA-256 mismatch: expected {manifest_data['sha256']}, got {actual_payload_sha}"
            )

        _safe_extract_payload(payload_path, dest_dir, manifest_data)

    return {
        "archive_sha256": archive_sha,
        "verified_key_id": verified_key_id,
        "manifest": manifest_data,
    }
