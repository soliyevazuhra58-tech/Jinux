import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Package, Search } from 'lucide-react';

interface RecipeItem {
  name: string;
  version: string;
  category: string;
  license: string;
  supported_arches: string[];
  dependencies: string[];
  sha256: string;
  path: string;
  description: string;
  url: string;
}
interface Catalog { categories: string[]; recipes: string[]; }
const RAW = 'https://raw.githubusercontent.com/soliyevazuhra58-tech/Jinux/main/Jinux/';
const GITHUB = 'https://github.com/soliyevazuhra58-tech/Jinux/blob/main/Jinux/';

export function PortalPackages() {
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const catalogResponse = await fetch(RAW + 'packages/catalog.json');
        if (!catalogResponse.ok) throw new Error('Package catalog could not be loaded.');
        const catalog = await catalogResponse.json() as Catalog;
        const results = await Promise.all(catalog.recipes.map(async (path) => {
          const response = await fetch(RAW + path.split('/').map(encodeURIComponent).join('/'));
          if (!response.ok) throw new Error('A package recipe could not be loaded: ' + path);
          const recipe = await response.json();
          return { ...recipe, path } as RecipeItem;
        }));
        if (!cancelled) {
          setCategories(catalog.categories ?? []);
          setRecipes(results);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load package catalog.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((item) =>
      (category === 'all' || item.category === category) &&
      (!q || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q) || item.category.toLowerCase().includes(q))
    );
  }, [recipes, category, query]);

  return (
    <div className="mx-auto max-w-[1240px] space-y-8 px-5 py-14 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <div className="text-xs font-medium text-slate-500">JPM Registry · .jpk v1 recipes</div>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900">Package Catalog</h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Browse the software recipes maintained for Jinux across base, development, networking, and server workloads.
          </p>
        </div>
        <div className="text-xs tabular-nums text-slate-500">{recipes.length} packages</div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-center gap-1 border border-slate-200 bg-slate-100 p-1">
          {['all', ...categories].map((cat) => (
            <button key={cat} type="button" onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors ${category === cat ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
              {cat}
            </button>
          ))}
        </div>
        <label className="relative flex w-full items-center sm:w-72">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search packages..."
            className="w-full border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none" />
        </label>
      </div>

      {loading && <div className="border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading package catalog...</div>}
      {error && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>}
      {!loading && !error && filtered.length === 0 && <div className="border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">No packages match your current filter.</div>}

      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((rec) => (
            <article key={rec.name} className="flex flex-col justify-between border border-slate-200 bg-white p-5 transition-colors hover:border-slate-400">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-mono text-base font-semibold text-slate-900">{rec.name}</h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500">{rec.version}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  <span className="capitalize">{rec.category}</span><span className="mx-1.5">·</span>{rec.license}
                  <span className="mx-1.5">·</span>
                  <span className={rec.sha256 && rec.sha256 !== 'UNPINNED' ? 'text-emerald-700' : 'text-amber-700'}>
                    {rec.sha256 && rec.sha256 !== 'UNPINNED' ? 'checksum pinned' : 'checksum pending'}
                  </span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">{rec.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {rec.supported_arches?.map((arch) => <span key={arch} className="bg-slate-100 px-2 py-1 font-mono text-[10px] text-slate-600">{arch}</span>)}
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="truncate font-mono text-slate-500">{rec.dependencies?.length ? `deps: ${rec.dependencies.join(', ')}` : 'no deps'}</span>
                <a href={GITHUB + rec.path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline whitespace-nowrap">
                  <Package className="h-3.5 w-3.5" /><span>Recipe</span><ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
