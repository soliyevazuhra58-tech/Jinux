import { useCallback, useEffect, useState } from 'react';
import { FileCode, RefreshCw } from 'lucide-react';

interface RecipeItem {
  name: string;
  version: string;
  category: string;
  license: string;
  supported_arches: string[];
  dependencies: string[];
  sha256_status: string;
  path: string;
  description: string;
}

interface EcosystemReport {
  valid: boolean;
  phase: number;
  recipe_count: number;
  pinned_count: number;
  unpinned_count: number;
  categories: string[];
  errors: string[];
  recipes: RecipeItem[];
}

interface EcosystemViewProps {
  onOpenFile: (filePath: string) => void;
}

export function EcosystemView({ onOpenFile }: EcosystemViewProps) {
  const [data, setData] = useState<EcosystemReport | null>(null);
  const [category, setCategory] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ecosystem');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load package ecosystem catalog');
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

  const filtered = data
    ? category === 'all'
      ? data.recipes
      : data.recipes.filter((r) => r.category === category)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Phase 8: Software Ecosystem</h1>
          <p className="mt-1 text-sm text-slate-600">
            Curated BLFS 12.2-aligned package recipes across base, development, networking, and server categories for <span className="font-mono text-slate-800">x86_64</span> and <span className="font-mono text-slate-800">aarch64</span>.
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
              <div className="text-xs text-slate-500">Catalog Recipes</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {data.recipe_count}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">{data.categories.length} categories</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Dependency Graph</div>
              <div className={`mt-1 text-sm font-semibold ${data.valid ? 'text-emerald-700' : 'text-red-700'}`}>
                {data.valid ? 'Valid · Cycle-Free' : `${data.errors.length} Error(s)`}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">validate_recipes.py</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">SHA-256 Policy</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-amber-700">
                {data.pinned_count} Pinned / {data.unpinned_count} Unpinned
              </div>
              <div className="mt-0.5 text-xs text-slate-500">No fabricated digests</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Pre-flight Builder</div>
              <button
                type="button"
                onClick={() => onOpenFile('packages/build-package.sh')}
                className="mt-1 font-mono text-xs font-semibold text-blue-700 hover:underline"
              >
                packages/build-package.sh
              </button>
              <div className="mt-0.5 text-xs text-slate-500">Non-root + Ed25519 gated</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 border border-slate-200 bg-slate-100 p-1 w-fit">
            {['all', ...data.categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  category === cat ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto border border-slate-200 bg-white">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                  <th className="w-36 px-4 py-2.5">Package</th>
                  <th className="w-24 px-4 py-2.5">Version</th>
                  <th className="w-28 px-4 py-2.5">Category</th>
                  <th className="w-32 px-4 py-2.5">Arches</th>
                  <th className="px-4 py-2.5">Dependencies</th>
                  <th className="w-24 px-4 py-2.5">SHA-256</th>
                  <th className="w-24 px-4 py-2.5 text-right">Recipe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((rec) => (
                  <tr key={rec.name} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-semibold text-slate-900">{rec.name}</div>
                      <div className="mt-0.5 text-slate-500">{rec.license}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700">{rec.version}</td>
                    <td className="px-4 py-2.5 capitalize text-slate-600">{rec.category}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{rec.supported_arches.join(', ')}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">
                      {rec.dependencies.length > 0 ? rec.dependencies.join(', ') : 'none'}
                    </td>
                    <td className={`px-4 py-2.5 font-medium ${rec.sha256_status === 'pinned' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {rec.sha256_status === 'pinned' ? 'Pinned' : 'Unpinned'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenFile(rec.path)}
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
        </>
      )}
    </div>
  );
}
