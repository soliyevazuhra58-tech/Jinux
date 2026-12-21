"""Typed exception hierarchy for JPM."""

from __future__ import annotations


class JPMError(Exception):
    """Base error for all JPM operations."""


class SecurityError(JPMError):
    """Raised when signature, SHA-256, or archive safety checks fail."""


class ArchitectureError(JPMError):
    """Raised when a package architecture does not match the target system."""


class DependencyError(JPMError):
    """Raised when dependencies are missing, incompatible, or cyclic."""


class ConflictError(JPMError):
    """Raised when declared conflicts or file ownership collisions occur."""


class TransactionError(JPMError):
    """Raised when an atomic transaction fails and triggers rollback."""


class PackageNotFoundError(JPMError):
    """Raised when a requested package or .jpk archive cannot be found."""
