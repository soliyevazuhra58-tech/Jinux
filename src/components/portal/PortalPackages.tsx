import { useEffect, useState } from 'react';
import { FileCode, Search } from 'lucide-react';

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

interface EcosystemData {
  valid: boolean;
  recipe_count: number;
  pinned_count: number;
  unpinned_count: number;
  categories: string[];
  recipes: RecipeItem[];
}

interface PortalPackagesProps {
  onOpenFile: (path: string) => void;
}

export function PortalPackages({ onOpenFile }: PortalPackagesProps) {
  const [data, setData] = useState<EcosystemData | null>(null);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/ecosystem')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load package registry');
        return json;
      })
      .then((json: EcosystemData) => {
        if (!cancelled) setData(json);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = (data?.recipes ?? []).filter((rec) => {
    const matchesCat = category === 'all' || rec.category === category;
    const matchesQuery =
      !q ||
      rec.name.toLowerCase().includes(q) ||
      rec.description.toLowerCase().includes(q) ||
      rec.category.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div className="mx-auto max-w-[1240px] space-y-8 px-5 py-14 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <div className="text-xs font-medium text-slate-500">
            <span>JPM Registry</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>.jpk v1 recipes</span>
          </div>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900">
            Package Catalog
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Search the BLFS 12.2-aligned software recipes maintained for Jinux across base,
            development, networking, and server workloads.
          </p>
        </div>

        {data && (
          <div className="text-xs text-slate-500 tabular-nums">
            <span>{data.recipe_count} packages</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className={data.valid ? 'font-medium text-emerald-700' : 'font-medium text-red-700'}>
              {data.valid ? 'Cycle-free graph' : 'Graph error'}
            </span>
          </div>
        )}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-center gap-1 border border-slate-200 bg-slate-100 p-1">
          {['all', ...(data?.categories ?? [])].map((cat) => (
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

        <label className="relative flex w-full items-center sm:w-72">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search packages..."
            className="w-full border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
        </label>
      </div>

      {loading && (
        <div className="border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading package registry...
        </div>
      )}

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No packages match your current filter.
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((rec) => (
            <div
              key={rec.name}
              className="flex flex-col justify-between border border-slate-200 bg-white p-5 transition-colors hover:border-slate-400"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-mono text-base font-semibold text-slate-900">{rec.name}</h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500">{rec.version}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  <span className="capitalize">{rec.category}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{rec.license}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className={rec.sha256_status === 'pinned' ? 'text-emerald-700' : 'text-amber-700'}>
                    {rec.sha256_status}
                  </span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">{rec.description}</p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="truncate font-mono text-slate-500">
                  {rec.dependencies.length > 0 ? `deps: ${rec.dependencies.join(', ')}` : 'no deps'}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenFile(rec.path)}
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                >
                  <FileCode className="h-3.5 w-3.5" />
                  <span>Recipe</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
