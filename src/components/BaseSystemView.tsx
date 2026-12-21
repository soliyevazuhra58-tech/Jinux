import { useCallback, useEffect, useState } from 'react';
import { FileCode, RefreshCw } from 'lucide-react';

interface BaseStep {
  id: string;
  title: string;
  lfs_ref: string;
  script: string;
  summary: string;
  script_exists: boolean;
  completed: boolean;
  command: string;
}

interface BaseSource {
  name: string;
  version: string;
  filename: string;
  checksum_pinned: boolean;
  tarball_present: boolean;
  used_in: string[];
}

interface BasePlan {
  phase: number;
  target: string;
  arch: string;
  target_triplet: string;
  kernel_arch: string;
  kernel_image: string;
  kernel_fragment: string;
  sysroot_dir: string;
  entry_script: string;
  phase2_ready: boolean;
  phase3_ready: boolean;
  missing_phase2_stamps: string[];
  missing_phase3_stamps: string[];
  ready_to_execute: boolean;
  blockers: string[];
  steps: BaseStep[];
  sources: BaseSource[];
}

interface BaseSystemViewProps {
  onOpenFile: (filePath: string) => void;
}

export function BaseSystemView({ onOpenFile }: BaseSystemViewProps) {
  const [arch, setArch] = useState<'x86_64' | 'aarch64'>('x86_64');
  const [plan, setPlan] = useState<BasePlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPlan = useCallback(async (targetArch: 'x86_64' | 'aarch64') => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/base-system?arch=${targetArch}&target=base`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load base system plan');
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Phase 4: Jinux Base System</h1>
          <p className="mt-1 text-sm text-slate-600">
            Merged-/usr FHS layout, virtual kernel FS chroot boundary, Linux 6.10.5 kernel build, and Ch. 8 core system recipes.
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
              <div className="text-xs text-slate-500">Kernel Image</div>
              <div className="mt-1 truncate font-mono text-xs font-semibold text-slate-900">{plan.kernel_image}</div>
              <div className="mt-0.5 font-mono text-xs text-slate-500">ARCH={plan.kernel_arch}</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Phase 2 & 3 Stamps</div>
              <div className={`mt-1 text-sm font-semibold ${plan.phase2_ready && plan.phase3_ready ? 'text-emerald-700' : 'text-amber-700'}`}>
                P2: {5 - plan.missing_phase2_stamps.length}/5 · P3: {17 - plan.missing_phase3_stamps.length}/17
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Prerequisite completion</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Kernel Config Fragment</div>
              <button
                type="button"
                onClick={() => onOpenFile(plan.kernel_fragment)}
                className="mt-1 truncate font-mono text-xs font-medium text-blue-700 hover:underline"
              >
                {plan.kernel_fragment}
              </button>
              <div className="mt-0.5 text-xs text-slate-500">Merged via merge_config.sh</div>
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
                Compile Blockers (jbuild build base --execute refuses to run)
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-800">
                {plan.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            </div>
          )}

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Base System & Kernel Pipeline</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-48 px-4 py-2.5">Step</th>
                    <th className="w-36 px-4 py-2.5">Reference</th>
                    <th className="px-4 py-2.5">Stage & Purpose</th>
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
            <h2 className="text-base font-semibold text-slate-900">Phase 4 Source Manifest</h2>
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
        </>
      )}
    </div>
  );
}
