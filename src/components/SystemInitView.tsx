import { useCallback, useEffect, useState } from 'react';
import { FileCode, RefreshCw } from 'lucide-react';

interface SystemInitStep {
  id: string;
  title: string;
  lfs_ref: string;
  script: string;
  summary: string;
  script_exists: boolean;
  completed: boolean;
  command: string;
}

interface SystemInitSource {
  name: string;
  version: string;
  filename: string;
  checksum_pinned: boolean;
  tarball_present: boolean;
  used_in: string[];
}

interface ConfigAsset {
  path: string;
  exists: boolean;
}

interface SystemInitPlan {
  phase: number;
  target: string;
  arch: string;
  target_triplet: string;
  grub_platform: string;
  grub_template: string;
  sysroot_dir: string;
  entry_script: string;
  phase2_ready: boolean;
  phase3_ready: boolean;
  phase4_ready: boolean;
  missing_phase2_stamps: string[];
  missing_phase3_stamps: string[];
  missing_phase4_stamps: string[];
  config_assets: ConfigAsset[];
  ready_to_execute: boolean;
  blockers: string[];
  steps: SystemInitStep[];
  sources: SystemInitSource[];
}

interface SystemInitViewProps {
  onOpenFile: (filePath: string) => void;
}

export function SystemInitView({ onOpenFile }: SystemInitViewProps) {
  const [arch, setArch] = useState<'x86_64' | 'aarch64'>('x86_64');
  const [plan, setPlan] = useState<SystemInitPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPlan = useCallback(async (targetArch: 'x86_64' | 'aarch64') => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/system-init?arch=${targetArch}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load system initialization plan');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Phase 5: System Initialization</h1>
          <p className="mt-1 text-sm text-slate-600">
            systemd presets, iproute2 &amp; nftables firewall, zero-secret user baseline, hardened OpenSSH, and GRUB 2 UEFI configs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setArch('x86_64')}
              className={`px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                arch === 'x86_64' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              x86_64
            </button>
            <button
              type="button"
              onClick={() => setArch('aarch64')}
              className={`px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                arch === 'aarch64' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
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
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {plan && (
        <>
          <div className="grid grid-cols-1 divide-y divide-slate-200 border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
            <div className="p-4">
              <div className="text-xs text-slate-500">Bootloader Platform</div>
              <div className="mt-1 truncate font-mono text-xs font-semibold text-slate-900">{plan.grub_platform}</div>
              <button
                type="button"
                onClick={() => onOpenFile(plan.grub_template)}
                className="mt-0.5 truncate font-mono text-xs font-medium text-blue-700 hover:underline"
              >
                {plan.grub_template}
              </button>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Prerequisite Stamps</div>
              <div className={`mt-1 text-sm font-semibold tabular-nums ${plan.phase2_ready && plan.phase3_ready && plan.phase4_ready ? 'text-emerald-700' : 'text-amber-700'}`}>
                P2: {5 - plan.missing_phase2_stamps.length}/5 · P3: {17 - plan.missing_phase3_stamps.length}/17 · P4: {5 - plan.missing_phase4_stamps.length}/5
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Required build chain</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">SSH Security Default</div>
              <button
                type="button"
                onClick={() => onOpenFile('init/ssh/sshd_config')}
                className="mt-1 font-mono text-xs font-semibold text-blue-700 hover:underline"
              >
                Disabled · Key-only
              </button>
              <div className="mt-0.5 text-xs text-slate-500">No root login or passwords</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Compile Gate</div>
              <div className={`mt-1 text-sm font-semibold ${plan.ready_to_execute ? 'text-emerald-700' : 'text-amber-700'}`}>
                {plan.ready_to_execute ? 'Ready to Execute' : `Blocked (${plan.blockers.length})`}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Chroot + SHA-256 guards</div>
            </div>
          </div>

          {plan.blockers.length > 0 && (
            <div className="border border-amber-200 bg-amber-50 px-4 py-3">
              <div className="text-xs font-semibold text-amber-900">
                Compile Blockers (jbuild build system --execute refuses to run)
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-800">
                {plan.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            </div>
          )}

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">System Initialization Pipeline</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-48 px-4 py-2.5">Step</th>
                    <th className="w-36 px-4 py-2.5">Reference</th>
                    <th className="px-4 py-2.5">Stage &amp; Purpose</th>
                    <th className="w-24 px-4 py-2.5">State</th>
                    <th className="w-24 px-4 py-2.5 text-right">Script</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {plan.steps.map((step) => (
                    <tr key={step.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-medium text-slate-900">{step.id}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">{step.lfs_ref}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{step.title}</div>
                        <div className="mt-0.5 text-slate-600">{step.summary}</div>
                      </td>
                      <td className={`px-4 py-2.5 font-medium ${step.completed ? 'text-emerald-700' : 'text-slate-600'}`}>
                        {step.completed ? 'Done' : 'Ready'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenFile(step.script)}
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

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Phase 5 Source Manifest</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-32 px-4 py-2.5">Package</th>
                    <th className="w-24 px-4 py-2.5">Version</th>
                    <th className="px-4 py-2.5">Archive</th>
                    <th className="w-28 px-4 py-2.5">SHA-256</th>
                    <th className="w-28 px-4 py-2.5 text-right">Local File</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {plan.sources.map((src) => (
                    <tr key={src.name} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-medium text-slate-900">{src.name}</td>
                      <td className="px-4 py-2 font-mono tabular-nums text-slate-700">{src.version}</td>
                      <td className="px-4 py-2 font-mono text-slate-600">{src.filename}</td>
                      <td className={`px-4 py-2 font-medium ${src.checksum_pinned ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {src.checksum_pinned ? 'Pinned' : 'Unpinned'}
                      </td>
                      <td className={`px-4 py-2 text-right font-medium ${src.tarball_present ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {src.tarball_present ? 'Present' : 'Missing'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Configuration Templates</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="px-4 py-2.5">Repository Path</th>
                    <th className="w-28 px-4 py-2.5">Status</th>
                    <th className="w-24 px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {plan.config_assets.map((asset) => (
                    <tr key={asset.path} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-mono text-slate-800">{asset.path}</td>
                      <td className={`px-4 py-2 font-medium ${asset.exists ? 'text-emerald-700' : 'text-red-700'}`}>
                        {asset.exists ? 'Present' : 'Missing'}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenFile(asset.path)}
                          className="font-medium text-blue-700 hover:underline"
                        >
                          Inspect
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
