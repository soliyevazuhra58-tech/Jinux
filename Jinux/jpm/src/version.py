"""Version parsing, comparison, and dependency constraint matching for JPM."""

from __future__ import annotations

import re

DEP_RE = re.compile(r"^([a-z0-9][a-z0-9+.-]{0,63})(?:\s*(>=|<=|==|>|<|=)\s*([0-9][a-zA-Z0-9.+~-]*))?$")
TOKEN_RE = re.compile(r"([0-9]+|[a-zA-Z]+)")


def _tokenize(version: str) -> list[tuple[int, int | str]]:
    """Split version string into comparable numeric/alpha tokens."""
    tokens: list[tuple[int, int | str]] = []
    for match in TOKEN_RE.finditer(version):
        part = match.group(1)
        if part.isdigit():
            tokens.append((0, int(part)))
        else:
            tokens.append((1, part.lower()))
    return tokens


def compare_versions(a: str, b: str) -> int:
    """Return -1 if a < b, 0 if a == b, 1 if a > b."""
    ta = _tokenize(a)
    tb = _tokenize(b)
    for idx in range(max(len(ta), len(tb))):
        if idx >= len(ta):
            return -1 if tb[idx][0] == 0 else 1
        if idx >= len(tb):
            return 1 if ta[idx][0] == 0 else -1
        kind_a, val_a = ta[idx]
        kind_b, val_b = tb[idx]
        if kind_a != kind_b:
            return -1 if kind_a > kind_b else 1
        if val_a != val_b:
            return -1 if val_a < val_b else 1  # type: ignore[operator]
    return 0


def parse_dep_spec(spec: str) -> tuple[str, str | None, str | None]:
    """Parse specs like 'glibc>=2.40' or 'zlib' into (name, op, version)."""
    cleaned = spec.strip()
    match = DEP_RE.match(cleaned)
    if not match:
        raise ValueError(f"Invalid dependency/conflict specifier: {spec!r}")
    name, op, ver = match.group(1), match.group(2), match.group(3)
    if op == "=":
        op = "=="
    return name, op, ver


def version_satisfies(installed_version: str, op: str | None, required_version: str | None) -> bool:
    if op is None or required_version is None:
        return True
    cmp_val = compare_versions(installed_version, required_version)
    if op == "==":
        return cmp_val == 0
    if op == ">=":
        return cmp_val >= 0
    if op == "<=":
        return cmp_val <= 0
    if op == ">":
        return cmp_val > 0
    if op == "<":
        return cmp_val < 0
    return False
