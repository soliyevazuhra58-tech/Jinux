"""Cryptographic hashing and Ed25519 signature verification via OpenSSL."""

from __future__ import annotations

import hashlib
import shutil
import subprocess
from pathlib import Path

from errors import SecurityError


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def require_openssl() -> str:
    openssl_bin = shutil.which("openssl")
    if not openssl_bin:
        raise SecurityError("openssl binary is required for Ed25519 signing/verification but was not found.")
    return openssl_bin


def key_id_from_public_key(public_key_path: Path) -> str:
    if not public_key_path.is_file():
        raise SecurityError(f"Public key not found: {public_key_path}")
    return sha256_file(public_key_path)[:16].upper()


def generate_ed25519_keypair(private_key_path: Path, public_key_path: Path) -> str:
    """Generate an Ed25519 keypair using OpenSSL and return its 16-hex key ID."""
    openssl_bin = require_openssl()
    private_key_path.parent.mkdir(parents=True, exist_ok=True)
    public_key_path.parent.mkdir(parents=True, exist_ok=True)

    proc_priv = subprocess.run(
        [openssl_bin, "genpkey", "-algorithm", "ED25519", "-out", str(private_key_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc_priv.returncode != 0:
        raise SecurityError(f"Failed to generate Ed25519 private key: {proc_priv.stderr.strip()}")
    private_key_path.chmod(0o600)

    proc_pub = subprocess.run(
        [openssl_bin, "pkey", "-in", str(private_key_path), "-pubout", "-out", str(public_key_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc_pub.returncode != 0:
        raise SecurityError(f"Failed to derive Ed25519 public key: {proc_pub.stderr.strip()}")
    public_key_path.chmod(0o644)

    return key_id_from_public_key(public_key_path)


def sign_file_ed25519(data_path: Path, private_key_path: Path, sig_path: Path) -> None:
    """Create a detached raw Ed25519 signature over data_path."""
    openssl_bin = require_openssl()
    if not private_key_path.is_file():
        raise SecurityError(f"Signing private key not found: {private_key_path}")
    proc = subprocess.run(
        [
            openssl_bin,
            "pkeyutl",
            "-sign",
            "-rawin",
            "-inkey",
            str(private_key_path),
            "-in",
            str(data_path),
            "-out",
            str(sig_path),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise SecurityError(f"Ed25519 signing failed: {proc.stderr.strip()}")


def verify_signature_ed25519(data_path: Path, sig_path: Path, trusted_keys_dir: Path) -> str:
    """Verify detached Ed25519 signature against trusted *.pub keys in trusted_keys_dir.

    Returns the matching key ID. Raises SecurityError if missing or invalid.
    """
    openssl_bin = require_openssl()
    if not sig_path.is_file():
        raise SecurityError(f"Detached signature file missing: {sig_path}")
    if not trusted_keys_dir.is_dir():
        raise SecurityError(f"Trusted keyring directory does not exist: {trusted_keys_dir}")

    pub_keys = sorted(trusted_keys_dir.glob("*.pub"))
    if not pub_keys:
        raise SecurityError(f"No trusted Ed25519 public keys (*.pub) found in {trusted_keys_dir}")

    for pub_key in pub_keys:
        proc = subprocess.run(
            [
                openssl_bin,
                "pkeyutl",
                "-verify",
                "-pubin",
                "-rawin",
                "-inkey",
                str(pub_key),
                "-in",
                str(data_path),
                "-sigfile",
                str(sig_path),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode == 0:
            return key_id_from_public_key(pub_key)

    raise SecurityError("Ed25519 signature verification failed against all trusted public keys.")
