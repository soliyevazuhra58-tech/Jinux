import { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode } from 'lucide-react';

interface QemuProbe {
  arch: string;
  qemu_found?: boolean;
  firmware_found?: boolean;
  image_found?: boolean;
  ready_to_boot: boolean;
  blockers: string[];
}

interface PortalDownloadProps {
  onOpenFile: (path: string) => void;
}

const BUILD_SEQUENCE = `tar -xzf Jinux-0.1.0-alpha-phase10.tar.gz && cd Jinux
./jbuild/jbuild doctor
./jbuild/jbuild init
# Pin verified SHA-256 digests in build/common/*-sources.json first
./jbuild/jbuild toolchain build --arch x86_64 --execute
./jbuild/jbuild temp-system build --arch x86_64 --execute
./jbuild/jbuild build base --arch x86_64 --execute
./jbuild/jbuild build kernel --arch x86_64 --execute
./jbuild/jbuild build system --arch x86_64 --execute
sudo ./jbuild/jbuild image --arch x86_64 --execute
./tests/qemu-boot-test.sh --arch x86_64 --execute`;

export function PortalDownload({ onOpenFile }: PortalDownloadProps) {
  const [qemu, setQemu] = useState<QemuProbe[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/release')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.qemu) setQemu(data.qemu);
      })
      .catch(() => {
        // leave empty cleanly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCopy = () => {
    void navigator.clipboard.writeText(BUILD_SEQUENCE);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-auto max-w-[1240px] space-y-12 px-5 py-14 sm:px-8">
      <div className="max-w-2xl">
        <div className="text-xs font-medium text-slate-500">
          <span>Jinux 0.1.0-alpha</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>Source distribution</span>
        </div>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900">
          Download Jinux
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Grab the complete source repository tarball containing JBuild, JPM, all eight CLI utilities,
          LFS 12.2 build scripts, package recipes, image builders, and automated tests.
        </p>
      </div>

      {/* Primary Download Surface */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="border border-slate-200 bg-white p-7 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Complete Source Release Archive
              </h2>
              <p className="mt-1 font-mono text-xs text-slate-500">
                Jinux-0.1.0-alpha-phase10.tar.gz · gzip compressed tarball
              </p>
            </div>
            <a
              href="/api/download"
              className="inline-flex items-center gap-2 bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>Download Tarball</span>
            </a>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 text-xs sm:grid-cols-3">
            <div>
              <div className="text-slate-500">Version</div>
              <div className="mt-1 font-mono font-semibold text-slate-900">0.1.0-alpha</div>
            </div>
            <div>
              <div className="text-slate-500">Supported Targets</div>
              <div className="mt-1 font-mono font-semibold text-slate-900">x86_64 · aarch64</div>
            </div>
            <div>
              <div className="text-slate-500">Integrity Manifest</div>
              <button
                type="button"
                onClick={() => onOpenFile('releases/jinux-0.1.0-alpha-manifest.json')}
                className="mt-1 inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
              >
                <FileCode className="h-3.5 w-3.5" />
                <span>SHA-256 JSON</span>
              </button>
            </div>
          </div>
        </div>

        <div className="border border-amber-200 bg-amber-50 p-6">
          <h3 className="text-sm font-semibold text-amber-900">
            Status of Prebuilt Disk Images
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-amber-800">
            Bootable <span className="font-mono">.img</span> binaries for x86_64 and ARM64 are not pre-compiled
            inside this web environment. Compiling GCC, glibc, Linux 6.10.5, and systemd requires a full
            Ubuntu/Debian Linux host with at least 50 GB free disk space, pinned upstream SHA-256 checksums,
            and loop-mount permissions.
          </p>
          <button
            type="button"
            onClick={() => onOpenFile('releases/RELEASE_NOTES-0.1.0-alpha.md')}
            className="mt-4 text-xs font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-950"
          >
            Read full release notes →
          </button>
        </div>
      </div>

      {/* Dual Architecture Requirements */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">Target Architectures</h2>
        <div className="overflow-x-auto border border-slate-200 bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                <th className="w-32 px-4 py-3">Architecture</th>
                <th className="w-52 px-4 py-3">Toolchain Triplet</th>
                <th className="w-36 px-4 py-3">Bootloader</th>
                <th className="w-40 px-4 py-3">EFI Binary</th>
                <th className="px-4 py-3 text-right">Image Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono font-semibold text-slate-900">x86_64</td>
                <td className="px-4 py-3 font-mono text-slate-600">x86_64-jinux-linux-gnu</td>
                <td className="px-4 py-3 font-mono text-slate-600">GRUB (x86_64-efi)</td>
                <td className="px-4 py-3 font-mono text-slate-600">BOOTX64.EFI</td>
                <td className="px-4 py-3 text-right font-medium text-amber-700">
                  {qemu.find((q) => q.arch === 'x86_64')?.image_found ? 'Ready' : 'Build on Linux host'}
                </td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono font-semibold text-slate-900">aarch64</td>
                <td className="px-4 py-3 font-mono text-slate-600">aarch64-jinux-linux-gnu</td>
                <td className="px-4 py-3 font-mono text-slate-600">GRUB (arm64-efi)</td>
                <td className="px-4 py-3 font-mono text-slate-600">BOOTAA64.EFI</td>
                <td className="px-4 py-3 text-right font-medium text-amber-700">
                  {qemu.find((q) => q.arch === 'aarch64')?.image_found ? 'Ready' : 'Build on Linux host'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Host Build Requirements & Sequence */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          <h2 className="text-xl font-semibold text-slate-900">Host Prerequisites</h2>
          <ul className="space-y-2 border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-700">
            <li><span className="font-semibold text-slate-900">Operating System:</span> Ubuntu 22.04/24.04 or Debian 12 (non-root user)</li>
            <li><span className="font-semibold text-slate-900">Disk Space:</span> 20 GB minimum, 50 GB recommended</li>
            <li><span className="font-semibold text-slate-900">Memory:</span> 4 GB minimum (8 GB+ recommended for GCC)</li>
            <li><span className="font-semibold text-slate-900">Shell Link:</span> <span className="font-mono">/bin/sh</span> must point to GNU Bash</li>
            <li><span className="font-semibold text-slate-900">Image Tools:</span> <span className="font-mono">parted</span>, <span className="font-mono">dosfstools</span>, <span className="font-mono">e2fsprogs</span>, <span className="font-mono">grub-efi-*</span></li>
            <li><span className="font-semibold text-slate-900">QEMU Test:</span> <span className="font-mono">qemu-system-*</span> + OVMF / AAVMF</li>
          </ul>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-slate-900">Full Build Sequence</h2>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy commands'}</span>
            </button>
          </div>
          <div className="border border-slate-800 bg-slate-950">
            <pre className="overflow-x-auto p-5 font-mono text-xs leading-6 text-slate-100">
              {BUILD_SEQUENCE}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
