"""Dependency, cycle, and conflict resolution for JPM."""

from __future__ import annotations

from typing import Any

from errors import ConflictError, DependencyError
from version import compare_versions, parse_dep_spec, version_satisfies


def check_declared_conflicts(
    candidate_name: str,
    candidate_conflicts: list[str],
    installed: dict[str, dict[str, Any]],
    candidate_version: str | None = None,
) -> None:
    """Refuse installation if candidate conflicts with an installed package or vice versa."""
    for spec in candidate_conflicts:
        cname, op, ver = parse_dep_spec(spec)
        if cname == candidate_name:
            continue
        other = installed.get(cname)
        if other and version_satisfies(str(other["version"]), op, ver):
            raise ConflictError(
                f"Package '{candidate_name}' declares conflict '{spec}' with installed '{cname} {other['version']}'."
            )

    for inst_name, inst_pkg in installed.items():
        if inst_name == candidate_name:
            continue
        for spec in inst_pkg.get("conflicts", []):
            cname, op, ver = parse_dep_spec(spec)
            if cname != candidate_name:
                continue
            if op is None or (candidate_version is not None and version_satisfies(candidate_version, op, ver)):
                raise ConflictError(
                    f"Installed package '{inst_name}' conflicts with '{candidate_name}' ({spec})."
                )


def resolve_install_order(
    target_name: str,
    installed: dict[str, dict[str, Any]],
    available: dict[str, dict[str, Any]],
) -> list[str]:
    """Return topological install order ending with target_name.

    Raises DependencyError on missing dependencies, version mismatch, or cycles.
    """
    order: list[str] = []
    visiting: set[str] = set()
    visited: set[str] = set()

    def visit(pkg_name: str, required_op: str | None = None, required_ver: str | None = None) -> None:
        if pkg_name in installed:
            inst_ver = str(installed[pkg_name]["version"])
            if version_satisfies(inst_ver, required_op, required_ver):
                # Already satisfied on system unless this is the explicit root target upgrade.
                if pkg_name != target_name:
                    return
        if pkg_name in visited:
            return
        if pkg_name in visiting:
            raise DependencyError(f"Dependency cycle detected involving '{pkg_name}'.")

        meta = available.get(pkg_name)
        if not meta:
            if required_op and required_ver:
                raise DependencyError(
                    f"Missing dependency '{pkg_name}{required_op}{required_ver}' (not installed or in repository)."
                )
            raise DependencyError(f"Package '{pkg_name}' is not available in synced repositories.")

        cand_ver = str(meta["version"])
        if not version_satisfies(cand_ver, required_op, required_ver):
            raise DependencyError(
                f"Available version '{pkg_name} {cand_ver}' does not satisfy '{pkg_name}{required_op}{required_ver}'."
            )

        visiting.add(pkg_name)
        for dep_spec in meta.get("dependencies", []):
            dep_name, dep_op, dep_ver = parse_dep_spec(dep_spec)
            visit(dep_name, dep_op, dep_ver)
        visiting.remove(pkg_name)
        visited.add(pkg_name)
        order.append(pkg_name)

    visit(target_name)
    return order


def check_installed_dependencies(
    manifest: dict[str, Any],
    installed: dict[str, dict[str, Any]],
) -> None:
    """Verify all dependencies in a standalone .jpk manifest are already installed."""
    for dep_spec in manifest.get("dependencies", []):
        dep_name, dep_op, dep_ver = parse_dep_spec(dep_spec)
        other = installed.get(dep_name)
        if not other:
            raise DependencyError(f"Missing required dependency '{dep_spec}' for '{manifest['name']}'.")
        if not version_satisfies(str(other["version"]), dep_op, dep_ver):
            raise DependencyError(
                f"Dependency '{dep_spec}' not satisfied by installed '{dep_name} {other['version']}'."
            )


def is_newer_package(candidate_ver: str, candidate_rel: int, current_ver: str, current_rel: int) -> bool:
    cmp_val = compare_versions(candidate_ver, current_ver)
    if cmp_val != 0:
        return cmp_val > 0
    return candidate_rel > current_rel
