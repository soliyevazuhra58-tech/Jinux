import { useCallback, useEffect, useState } from 'react';
import { FileCode, RefreshCw } from 'lucide-react';

interface JpmModule {
  name: string;
  role: string;
  exists: boolean;
}

interface JpmSpec {
  path: string;
  exists: boolean;
}

interface JpmCommand {
  cmd: string;
  desc: string;
}

interface JpmOverview {
  phase: number;
  version: string;
  package_format: string;
  signature_scheme: string;
  database: string;
  modules: JpmModule[];
  specs: JpmSpec[];
  commands: JpmCommand[];
}

interface JpmViewProps {
  onOpenFile: (filePath: string) => void;
}

export function JpmView({ onOpenFile }: JpmViewProps) {
  const [data, setData] = useState<JpmOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/jpm');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load JPM metadata');
      setData(json);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Phase 6: JPM Package Manager</h1>
          <p className="mt-1 text-sm text-slate-600">
            Deterministic <span className="font-mono text-slate-800">.jpk</span> v1 archive builder, OpenSSL Ed25519 signature verification, SQLite package database, dependency/conflict solver, and atomic rollback transactions.
          </p>
        </div>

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

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 divide-y divide-slate-200 border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
            <div className="p-4">
              <div className="text-xs text-slate-500">Package Format</div>
              <div className="mt-1 font-mono text-xs font-semibold text-slate-900">.jpk v1 (tar.gz)</div>
              <div className="mt-0.5 text-xs text-slate-500">manifest + sig + payload</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Signing Scheme</div>
              <div className="mt-1 text-sm font-semibold text-emerald-700">{data.signature_scheme}</div>
              <div className="mt-0.5 text-xs text-slate-500">Verify-before-extract</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Package Database</div>
              <div className="mt-1 font-mono text-xs font-semibold text-slate-900">SQLite WAL</div>
              <div className="mt-0.5 text-xs text-slate-500">Ownership + txn rollback</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Engine Modules</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-emerald-700">
                {data.modules.filter((m) => m.exists).length}/{data.modules.length} Present
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Zero external pip deps</div>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">CLI Subcommands</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-60 px-4 py-2.5">Command</th>
                    <th className="px-4 py-2.5">Behavior</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.commands.map((item) => (
                    <tr key={item.cmd} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-mono font-medium text-slate-900">{item.cmd}</td>
                      <td className="px-4 py-2 text-slate-600">{item.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">JPM Engine Modules</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-56 px-4 py-2.5">Path</th>
                    <th className="px-4 py-2.5">Responsibility</th>
                    <th className="w-24 px-4 py-2.5">Status</th>
                    <th className="w-24 px-4 py-2.5 text-right">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.modules.map((mod) => (
                    <tr key={mod.name} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-mono font-medium text-slate-900">{mod.name}</td>
                      <td className="px-4 py-2 text-slate-600">{mod.role}</td>
                      <td className={`px-4 py-2 font-medium ${mod.exists ? 'text-emerald-700' : 'text-red-700'}`}>
                        {mod.exists ? 'Present' : 'Missing'}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenFile(mod.name)}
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
            <h2 className="text-base font-semibold text-slate-900">Specifications &amp; Documentation</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="px-4 py-2.5">Repository Path</th>
                    <th className="w-24 px-4 py-2.5">Status</th>
                    <th className="w-24 px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.specs.map((spec) => (
                    <tr key={spec.path} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-mono text-slate-800">{spec.path}</td>
                      <td className={`px-4 py-2 font-medium ${spec.exists ? 'text-emerald-700' : 'text-red-700'}`}>
                        {spec.exists ? 'Present' : 'Missing'}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenFile(spec.path)}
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
