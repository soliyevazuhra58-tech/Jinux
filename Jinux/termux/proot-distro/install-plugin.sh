#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

PLUGIN_DIR="${PREFIX:-/data/data/com.termux/files/usr}/etc/proot-distro"
TEMPLATE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE="${TEMPLATE_DIR}/jinux.sh.in"

usage() {
  echo "Usage: install-plugin.sh <rootfs-tarball-url> <sha256>"
}

[[ $# -eq 2 ]] || { usage >&2; exit 2; }
url=$1
sha=$2

[[ "$url" == https://* ]] || { echo "HTTPS URL required." >&2; exit 2; }
[[ "$sha" =~ ^[a-fA-F0-9]{64}$ ]] || { echo "A valid 64-character SHA-256 is required." >&2; exit 2; }
[[ -f "$TEMPLATE" ]] || { echo "Plugin template not found: $TEMPLATE" >&2; exit 1; }

mkdir -p "$PLUGIN_DIR"
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
sed -e "s|@JINUX_ROOTFS_URL@|$url|g" \
    -e "s|@JINUX_ROOTFS_SHA256@|$sha|g" "$TEMPLATE" > "$tmp"
install -m 0644 "$tmp" "$PLUGIN_DIR/jinux.sh"

echo "Jinux plugin installed: $PLUGIN_DIR/jinux.sh"
echo "Next: proot-distro install jinux"
