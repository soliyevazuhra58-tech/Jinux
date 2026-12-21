import { useCallback, useEffect, useState } from 'react';
import { FileCode, RefreshCw } from 'lucide-react';

interface ImageTool {
  command: string;
  found: boolean;
}

interface ImageStamps {
  phase2_missing: number;
  phase2_total: number;
  phase3_missing: number;
  phase3_total: number;
  phase4_missing: number;
  phase4_total: number;
  phase5_missing: number;
  phase5_total: number;
}

interface ImagePlan {
  phase: number;
  arch: string;
  version: string;
  grub_platform: string;
  efi_binary: string;
  image_path: string;
  output_exists: boolean;
  size_mb: number;
  esp_size_mb: number;
  root_fs: string;
  root_label: string;
  esp_label: string;
  entry_script: string;
  installer_script: string;
  tools: ImageTool[];
  stamps: ImageStamps;
  ready_to_execute: boolean;
  blockers: string[];
}

interface ImagesViewProps {
  onOpenFile: (filePath: string) => void;
}

export function ImagesView({ onOpenFile }: ImagesViewProps) {
  const [arch, setArch] = useState<'x86_64' | 'aarch64'>('x86_64');
  const [plan, setPlan] = useState<ImagePlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPlan = useCallback(async (targetArch: 'x86_64' | 'aarch64') => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/images?arch=${targetArch}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load bootable image plan');
      setPlan(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlan(arch);
  }, [arch, loadPlan]);

  const scripts = plan
    ? [
        {
          label: `Architecture Runner (${plan.arch})`,
          path: plan.entry_script,
          role: `Invokes make-uefi-image.sh with ${plan.grub_platform} and ${plan.efi_binary}.`,
        },
        {
          label: 'GPT / UEFI Image Builder',
          path: 'build/common/image/make-uefi-image.sh',
          role: `Partitions ${plan.esp_size_mb} MiB FAT32 ESP (${plan.esp_label}) + ${plan.root_fs} root (${plan.root_label}); dry-run by default.`,
        },
        {
          label: 'CLI Target Installer',
          path: plan.installer_script,
          role: 'Requires --apply and --confirm-erase; blocks active root disk and validates ID="jinux".',
        },
        {
          label: 'Phase 9 Documentation',
          path: 'docs/development/phase9-images.md',
          role: 'GPT layout, host tool requirements, execution gates, and target install steps.',
        },
      ]
    : [];

  const allStampsReady = plan
    ? plan.stamps.phase2_missing === 0 &&
      plan.stamps.phase3_missing === 0 &&
      plan.stamps.phase4_missing === 0 &&
      plan.stamps.phase5_missing === 0
    : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Phase 9: Bootable Images
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            GPT UEFI image assembly plans, prerequisite gates, host disk-tool checks, and safe CLI installer.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setArch('x86_64')}
              className={`px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                arch === 'x86_64'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              x86_64
            </button>
            <button
              type="button"
              onClick={() => setArch('aarch64')}
              className={`px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                arch === 'aarch64'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              aarch64
            </button>
          </div>
          <button
            type="button"
            onClick={() => void loadPlan(arch)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {plan && (
        <>
          <div className="grid grid-cols-1 divide-y divide-slate-200 border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
            <div className="p-4">
              <div className="text-xs text-slate-500">GPT Layout</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {plan.size_mb} MiB ({plan.esp_size_mb} ESP + {plan.root_fs})
              </div>
              <div className="mt-0.5 font-mono text-xs text-slate-500">
                {plan.esp_label} · {plan.root_label}
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">EFI Binary Path</div>
              <div className="mt-1 truncate font-mono text-xs font-semibold text-slate-900">
                /{plan.efi_binary}
              </div>
              <div className="mt-0.5 font-mono text-xs text-slate-500">{plan.grub_platform}</div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">Prerequisite Stamps</div>
              <div
                className={`mt-1 text-xs font-semibold tabular-nums ${
                  allStampsReady ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                P2 {plan.stamps.phase2_total - plan.stamps.phase2_missing}/{plan.stamps.phase2_total}
                {' · '}P3 {plan.stamps.phase3_total - plan.stamps.phase3_missing}/{plan.stamps.phase3_total}
                {' · '}P4 {plan.stamps.phase4_total - plan.stamps.phase4_missing}/{plan.stamps.phase4_total}
                {' · '}P5 {plan.stamps.phase5_total - plan.stamps.phase5_missing}/{plan.stamps.phase5_total}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Output: {plan.output_exists ? 'Present' : 'Not built yet'}
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">Image Assembly Gate</div>
              <div
                className={`mt-1 text-sm font-semibold ${
                  plan.ready_to_execute ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {plan.ready_to_execute ? 'Ready to Execute' : `Blocked (${plan.blockers.length})`}
              </div>
              <div className="mt-0.5 truncate font-mono text-xs text-slate-500">
                {plan.image_path}
              </div>
            </div>
          </div>

          {plan.blockers.length > 0 && (
            <div className="border border-amber-200 bg-amber-50 px-4 py-3">
              <div className="text-xs font-semibold text-amber-900">
                Assembly Blockers (jbuild image --execute refuses to run)
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-800">
                {plan.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            </div>
          )}

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Required Host Image Tools</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-48 px-4 py-2.5">Command</th>
                    <th className="px-4 py-2.5">Purpose</th>
                    <th className="w-28 px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {plan.tools.map((tool) => {
                    const roleMap: Record<string, string> = {
                      truncate: 'Allocate sparse disk image file',
                      parted: 'Create GPT label, ESP, and root partitions',
                      'mkfs.vfat': 'Format FAT32 EFI System Partition',
                      'mkfs.ext4': 'Format ext4 root filesystem',
                      losetup: 'Attach image partitions as loop devices',
                      'grub-install': `Install ${plan.grub_platform} bootloader to ESP`,
                      sha256sum: 'Generate release checksum (.sha256)',
                    };
                    return (
                      <tr key={tool.command} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                          {tool.command}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {roleMap[tool.command] ?? 'Image build utility'}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-medium ${
                            tool.found ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {tool.found ? 'Found' : 'Missing'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              Image Builder &amp; Installer Assets
            </h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-56 px-4 py-2.5">Component</th>
                    <th className="px-4 py-2.5">Path &amp; Behavior</th>
                    <th className="w-24 px-4 py-2.5 text-right">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {scripts.map((item) => (
                    <tr key={item.path} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{item.label}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono text-slate-800">{item.path}</div>
                        <div className="mt-0.5 text-slate-600">{item.role}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenFile(item.path)}
                          className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline whitespace-nowrap"
                        >
                          <FileCode className="h-3.5 w-3.5" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
