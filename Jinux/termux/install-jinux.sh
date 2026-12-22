#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

VERSION="${1:-}"
if [[ -z "$VERSION" ]]; then
  echo "Usage: bash install-jinux.sh <release-tag>"
  echo "Example: bash install-jinux.sh v0.1.0-alpha"
  exit 2
fi

for command in curl sha256sum proot-distro; do
  command -v "$command" >/dev/null 2>&1 || {
    echo "Missing command: $command"
    echo "Install prerequisites with: pkg install proot-distro curl coreutils"
    exit 1
  }
done

ASSET="jinux-aarch64-rootfs.tar.xz"
BASE="https://github.com/soliyevazuhra58-tech/Jinux/releases/download/$VERSION"
WORKDIR="${TMPDIR:-$PREFIX/tmp}/jinux-install"
mkdir -p "$WORKDIR"
cd "$WORKDIR"

echo "[Jinux] Downloading $VERSION ARM64 rootfs..."
curl --fail --location --retry 3 --output "$ASSET" "$BASE/$ASSET"
curl --fail --location --retry 3 --output "$ASSET.sha256" "$BASE/$ASSET.sha256"

EXPECTED="$(awk '{print $1}' "$ASSET.sha256")"
[[ "$EXPECTED" =~ ^[a-fA-F0-9]{64}$ ]] || {
  echo "Invalid SHA-256 manifest from release."
  exit 1
}
printf '%s  %s\n' "$EXPECTED" "$ASSET" | sha256sum --check --status || {
  echo "Rootfs checksum verification failed."
  exit 1
}

echo "[Jinux] Installing verified rootfs with PRoot-Distro..."
proot-distro install --name jinux "$WORKDIR/$ASSET"

echo
echo "Jinux installation completed."
echo "Enter Jinux with: proot-distro login jinux"
