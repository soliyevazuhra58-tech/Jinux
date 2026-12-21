import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import type { CommandRunResult } from '../types';

export function TargetsView() {
  const [arch, setArch] = useState<'x86_64' | 'aarch64'>('x86_64');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CommandRunResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadConfig = async (target: 'x86_64' | 'aarch64') => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: `configure-${target}` }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate configuration');
      setResult(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConfig(arch);
  }, [arch]);

  let parsed: Record<string, any> | null = null;
  if (result?.exitCode === 0 && result.stdout) {
    try {
      parsed = JSON.parse(result.stdout);
    } catch {
      parsed = null;
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Target Architectures</h1>
          <p className="mt-1 text-sm text-slate-600">
            Generate reproducible target configuration bundles directly via <span className="font-mono text-slate-800">jbuild configure --arch &lt;target&gt; --dry-run</span>.
          </p>
        </div>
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
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {parsed && (
        <div className="overflow-x-auto border border-slate-200 bg-white">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                <th className="w-56 px-4 py-2.5">Property</th>
                <th className="px-4 py-2.5">Resolved Value ({arch})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono">
              <tr>
                <td className="px-4 py-2 font-sans text-slate-600">Target Triplet</td>
                <td className="px-4 py-2 text-slate-900">{parsed.target?.triplet}</td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-sans text-slate-600">Kernel Image</td>
                <td className="px-4 py-2 text-slate-900">{parsed.target?.kernel_image}</td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-sans text-slate-600">Boot Firmware / Bootloader</td>
                <td className="px-4 py-2 text-slate-900">
                  {parsed.target?.boot_firmware} / {parsed.target?.bootloader} ({parsed.target?.grub_platform})
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-sans text-slate-600">CPU Baseline</td>
                <td className="px-4 py-2 text-slate-900">{parsed.target?.cpu_baseline}</td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-sans text-slate-600">QEMU Machine / Binary</td>
                <td className="px-4 py-2 text-slate-900">
                  {parsed.target?.qemu_binary} (-machine {parsed.target?.qemu_machine})
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-sans text-slate-600">Isolated Sysroot Path</td>
                <td className="px-4 py-2 text-slate-900">{parsed.paths?.sysroot_dir}</td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-sans text-slate-600">Reproducible Locale / Epoch</td>
                <td className="px-4 py-2 text-slate-900">
                  LC_ALL={parsed.reproducibility?.lc_all} · SOURCE_DATE_EPOCH={parsed.reproducibility?.source_date_epoch}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-sans text-slate-600">Hardening CFLAGS</td>
                <td className="px-4 py-2 text-slate-900">{parsed.security?.hardening_cflags}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <span className="font-mono text-xs text-slate-700">
            {result?.command || `./jbuild/jbuild configure --arch ${arch} --dry-run`}
          </span>
          <button
            type="button"
            onClick={() => void loadConfig(arch)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="h-3 w-3" />
            <span>{loading ? 'Running...' : 'Regenerate JSON'}</span>
          </button>
        </div>
        <pre className="max-h-[420px] overflow-auto p-4 font-mono text-xs leading-5 text-slate-800">
          {loading ? 'Generating target configuration...' : result?.stdout || result?.stderr || ''}
        </pre>
      </div>
    </div>
  );
}
