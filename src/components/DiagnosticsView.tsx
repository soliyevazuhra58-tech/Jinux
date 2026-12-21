import { RefreshCw } from 'lucide-react';
import type { DoctorReport } from '../types';

interface DiagnosticsViewProps {
  doctor: DoctorReport | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function DiagnosticsView({ doctor, loading, error, onRefresh }: DiagnosticsViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Host Diagnostics</h1>
          <p className="mt-1 text-sm text-slate-600">
            Live read-only output from <span className="font-mono text-slate-800">./jbuild/jbuild doctor --json</span> against this Linux container.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Probing Host...' : 'Re-run Diagnostics'}</span>
        </button>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          Failed to execute diagnostics: {error}
        </div>
      )}

      {doctor && (
        <>
          <div className="grid grid-cols-1 divide-y divide-slate-200 border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
            <div className="p-4">
              <div className="text-xs text-slate-500">Operating System</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">{doctor.host.os_name}</div>
              <div className="mt-0.5 font-mono text-xs text-slate-500">{doctor.host.machine}</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Kernel & Python</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900">{doctor.host.release}</div>
              <div className="mt-0.5 font-mono text-xs text-slate-500">Python {doctor.host.python_version}</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Privilege & Shell</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">
                {doctor.host.is_root ? 'Root (Unsafe)' : `Non-root (euid ${doctor.host.euid})`}
              </div>
              <div className="mt-0.5 font-mono text-xs text-slate-500">
                /bin/sh → {doctor.host.bin_sh.target || 'missing'}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Compute & Storage</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {doctor.host.cpu_count} cores · {doctor.host.ram_total_gb ?? '—'} GiB RAM
              </div>
              <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
                {doctor.host.disk_free_gb} GiB free / {doctor.host.disk_total_gb} GiB
              </div>
            </div>
          </div>

          {doctor.warnings.length > 0 && (
            <div className="border border-amber-200 bg-amber-50 px-4 py-3">
              <div className="text-xs font-semibold text-amber-900">Host Readiness Warnings</div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-800">
                {doctor.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Required LFS tools: <strong className="font-mono text-slate-900 tabular-nums">{doctor.summary.required_found}/{doctor.summary.required_total}</strong>
                {' · '}
                Optional tools: <strong className="font-mono text-slate-900 tabular-nums">{doctor.summary.optional_found}/{doctor.summary.optional_total}</strong>
              </span>
              <span>
                Phase 2 Ready:{' '}
                <strong className={doctor.summary.ready_for_phase2 ? 'text-emerald-700' : 'text-amber-700'}>
                  {doctor.summary.ready_for_phase2 ? 'Yes' : 'No (install missing tools)'}
                </strong>
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-44 px-4 py-2.5">Command</th>
                    <th className="w-24 px-4 py-2.5">Requirement</th>
                    <th className="w-24 px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Detected Version / Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {doctor.tools.map((tool) => {
                    const statusLabel = tool.found ? 'Found' : tool.required ? 'Missing' : 'Optional';
                    const statusColor = tool.found
                      ? 'text-emerald-700'
                      : tool.required
                        ? 'text-red-700'
                        : 'text-slate-500';
                    return (
                      <tr key={tool.command} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-mono font-medium text-slate-900">{tool.command}</td>
                        <td className="px-4 py-2 text-slate-600">{tool.required ? 'Required' : 'Optional'}</td>
                        <td className={`px-4 py-2 font-medium ${statusColor}`}>{statusLabel}</td>
                        <td className="px-4 py-2 font-mono text-slate-600">
                          {tool.found ? tool.version : tool.requirement}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
