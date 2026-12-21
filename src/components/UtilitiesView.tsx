import { useCallback, useEffect, useState } from 'react';
import { FileCode, Play, RefreshCw } from 'lucide-react';
import type { CommandRunResult } from '../types';

interface UtilityEntry {
  name: string;
  path: string;
  example: string;
  summary: string;
  exists: boolean;
}

interface UtilitiesPayload {
  phase: number;
  version: string;
  shared_lib: string;
  shared_lib_exists: boolean;
  utilities: UtilityEntry[];
}

interface UtilitiesViewProps {
  onOpenFile: (filePath: string) => void;
}

export function UtilitiesView({ onOpenFile }: UtilitiesViewProps) {
  const [data, setData] = useState<UtilitiesPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<CommandRunResult | null>(null);
  const [running, setRunning] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/utilities');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load utilities metadata');
      setData(json);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const runLive = async (action: 'jinfo' | 'jdoctor-full') => {
    setRunning(action);
    setError(null);
    try {
      const res = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Command failed');
      setOutput(json);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunning(null);
    }
  };

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Phase 7: Jinux System Utilities</h1>
          <p className="mt-1 text-sm text-slate-600">
            Eight original CLI administration utilities with consistent <span className="font-mono text-slate-800">--json</span> output, strict regex validation, zero shell interpolation, and safe dry-run defaults.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={running !== null}
            onClick={() => void runLive('jinfo')}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5 text-blue-700" />
            <span>{running === 'jinfo' ? 'Running jinfo...' : 'Run jinfo'}</span>
          </button>
          <button
            type="button"
            disabled={running !== null}
            onClick={() => void runLive('jdoctor-full')}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5 text-blue-700" />
            <span>{running === 'jdoctor-full' ? 'Running jdoctor...' : 'Run jdoctor --full'}</span>
          </button>
          <button
            type="button"
            onClick={() => void load()}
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

      {output && (
        <div className="border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs">
            <span className="font-mono font-medium text-slate-900">{output.command}</span>
            <span className="font-mono tabular-nums text-slate-600">
              <span className={output.exitCode === 0 ? 'font-semibold text-emerald-700' : 'font-semibold text-red-700'}>
                exit {output.exitCode}
              </span>
              {' · '}
              {output.durationMs} ms
            </span>
          </div>
          <pre className="max-h-72 overflow-auto bg-slate-950 p-4 font-mono text-xs leading-5 text-slate-100">
            {output.stdout}
            {output.stderr ? `\n${output.stderr}` : ''}
          </pre>
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 divide-y divide-slate-200 border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x">
            <div className="p-4">
              <div className="text-xs text-slate-500">CLI Utilities</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-emerald-700">
                {data.utilities.filter((u) => u.exists).length}/{data.utilities.length} Present
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Jinux/utilities/bin/</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Shared Helper Library</div>
              <button
                type="button"
                onClick={() => onOpenFile(data.shared_lib)}
                className="mt-1 font-mono text-xs font-semibold text-blue-700 hover:underline"
              >
                {data.shared_lib}
              </button>
              <div className="mt-0.5 text-xs text-slate-500">Regex guards &amp; list-arg exec</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Output Interface</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">Human + --json</div>
              <div className="mt-0.5 text-xs text-slate-500">Consistent across all 8 tools</div>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Utility Inventory</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-28 px-4 py-2.5">Command</th>
                    <th className="w-60 px-4 py-2.5">Example</th>
                    <th className="px-4 py-2.5">Purpose</th>
                    <th className="w-20 px-4 py-2.5">Status</th>
                    <th className="w-24 px-4 py-2.5 text-right">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.utilities.map((util) => (
                    <tr key={util.name} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">{util.name}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">{util.example}</td>
                      <td className="px-4 py-2.5 text-slate-600">{util.summary}</td>
                      <td className={`px-4 py-2.5 font-medium ${util.exists ? 'text-emerald-700' : 'text-red-700'}`}>
                        {util.exists ? 'Ready' : 'Missing'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenFile(util.path)}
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
