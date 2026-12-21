#!/usr/bin/env bash
# Phase 1-10 verification runner for Jinux Linux Distribution.

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"

echo "=== Jinux Phase 1-10 Verification Suite ==="
echo "Repository: ${REPO_ROOT}"
echo

echo "--- [1/6] Bash syntax checks (bash -n) ---"
shell_scripts=(
  "${REPO_ROOT}/jbuild/jbuild"
  "${REPO_ROOT}/jpm/jpm"
  "${REPO_ROOT}/scripts/lib/common.sh"
  "${REPO_ROOT}/scripts/check-host.sh"
  "${REPO_ROOT}/scripts/setup-dirs.sh"
  "${REPO_ROOT}/scripts/fetch-sources.sh"
  "${REPO_ROOT}/build/common/env-setup.sh"
  "${REPO_ROOT}/build/common/toolchain/lib.sh"
  "${REPO_ROOT}/build/common/toolchain/01-binutils-pass1.sh"
  "${REPO_ROOT}/build/common/toolchain/02-gcc-pass1.sh"
  "${REPO_ROOT}/build/common/toolchain/03-linux-headers.sh"
  "${REPO_ROOT}/build/common/toolchain/04-glibc.sh"
  "${REPO_ROOT}/build/common/toolchain/05-libstdc++.sh"
  "${REPO_ROOT}/build/x86_64/toolchain.sh"
  "${REPO_ROOT}/build/aarch64/toolchain.sh"
  "${REPO_ROOT}/build/common/temp-system/lib.sh"
  "${REPO_ROOT}/build/common/temp-system/01-m4.sh"
  "${REPO_ROOT}/build/common/temp-system/02-ncurses.sh"
  "${REPO_ROOT}/build/common/temp-system/03-bash.sh"
  "${REPO_ROOT}/build/common/temp-system/04-coreutils.sh"
  "${REPO_ROOT}/build/common/temp-system/05-diffutils.sh"
  "${REPO_ROOT}/build/common/temp-system/06-file.sh"
  "${REPO_ROOT}/build/common/temp-system/07-findutils.sh"
  "${REPO_ROOT}/build/common/temp-system/08-gawk.sh"
  "${REPO_ROOT}/build/common/temp-system/09-grep.sh"
  "${REPO_ROOT}/build/common/temp-system/10-gzip.sh"
  "${REPO_ROOT}/build/common/temp-system/11-make.sh"
  "${REPO_ROOT}/build/common/temp-system/12-patch.sh"
  "${REPO_ROOT}/build/common/temp-system/13-sed.sh"
  "${REPO_ROOT}/build/common/temp-system/14-tar.sh"
  "${REPO_ROOT}/build/common/temp-system/15-xz.sh"
  "${REPO_ROOT}/build/common/temp-system/16-binutils-pass2.sh"
  "${REPO_ROOT}/build/common/temp-system/17-gcc-pass2.sh"
  "${REPO_ROOT}/build/x86_64/temp-system.sh"
  "${REPO_ROOT}/build/aarch64/temp-system.sh"
  "${REPO_ROOT}/build/common/base-system/lib.sh"
  "${REPO_ROOT}/build/common/base-system/01-fhs-layout.sh"
  "${REPO_ROOT}/build/common/base-system/02-prepare-chroot.sh"
  "${REPO_ROOT}/build/common/base-system/02b-teardown-chroot.sh"
  "${REPO_ROOT}/build/common/base-system/03-kernel.sh"
  "${REPO_ROOT}/build/common/base-system/04-core-glibc-toolchain.sh"
  "${REPO_ROOT}/build/common/base-system/05-core-userland.sh"
  "${REPO_ROOT}/build/common/base-system/06-base-verify.sh"
  "${REPO_ROOT}/build/x86_64/base-system.sh"
  "${REPO_ROOT}/build/aarch64/base-system.sh"
  "${REPO_ROOT}/build/common/system-init/lib.sh"
  "${REPO_ROOT}/build/common/system-init/01-systemd.sh"
  "${REPO_ROOT}/build/common/system-init/02-networking.sh"
  "${REPO_ROOT}/build/common/system-init/03-users-security.sh"
  "${REPO_ROOT}/build/common/system-init/04-openssh.sh"
  "${REPO_ROOT}/build/common/system-init/05-bootloader-grub.sh"
  "${REPO_ROOT}/build/common/system-init/06-system-verify.sh"
  "${REPO_ROOT}/build/x86_64/system-init.sh"
  "${REPO_ROOT}/build/aarch64/system-init.sh"
  "${REPO_ROOT}/packages/build-package.sh"
  "${REPO_ROOT}/build/common/image/make-uefi-image.sh"
  "${REPO_ROOT}/build/x86_64/image.sh"
  "${REPO_ROOT}/build/aarch64/image.sh"
  "${REPO_ROOT}/installer/jinux-install.sh"
  "${REPO_ROOT}/tests/qemu-boot-test.sh"
  "${REPO_ROOT}/tests/run_tests.sh"
)
for script in "${shell_scripts[@]}"; do
  bash -n "${script}"
  echo "  [OK] bash -n ${script#"${REPO_ROOT}/"}"
done
echo

echo "--- [2/6] JBuild, Toolchain, Temp System, Base System, System Init, Image & Release unit tests ---"
python3 -m unittest discover -s "${REPO_ROOT}/jbuild/tests" -p "test_*.py" -v
echo

echo "--- [3/6] JPM specification & engine unit tests ---"
python3 -m unittest discover -s "${REPO_ROOT}/jpm/tests" -p "test_*.py" -v
echo

echo "--- [4/6] Jinux system utilities unit tests (Phase 7) ---"
python3 -m unittest discover -s "${REPO_ROOT}/utilities/tests" -p "test_*.py" -v
echo

echo "--- [5/6] Software ecosystem recipe validation tests (Phase 8) ---"
python3 -m unittest discover -s "${REPO_ROOT}/packages/tests" -p "test_*.py" -v
echo

echo "--- [6/6] Security & hygiene audit (Phase 10) ---"
python3 "${REPO_ROOT}/tests/security-audit.py"
echo

echo "=== Verification complete: ALL CHECKS PASSED ==="
