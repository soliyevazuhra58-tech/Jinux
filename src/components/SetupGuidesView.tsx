import { useEffect, useState } from 'react';
import { BookOpen, Code2 } from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer';

const GUIDES = [
  { id: 'docs/installation/ubuntu-host.md', label: 'Ubuntu / Debian Host' },
  { id: 'docs/installation/termux-arm64.md', label: 'ARM64 Termux (Android)' },
  { id: 'docs/architecture/multi-arch.md', label: 'Multi-Arch Design' },
  { id: 'docs/packages/jpm-architecture.md', label: 'JPM .jpk Spec' },
];

export function SetupGuidesView() {
  const [active, setActive] = useState(GUIDES[0].id);
  const [viewMode, setViewMode] = useState<'rendered' | 'raw'>('rendered');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/file?path=${encodeURIComponent(active)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setContent(data.content || data.error || '');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Development Guides</h1>
        <p className="mt-1 text-sm text-slate-600">
          Live documentation rendered from <span className="font-mono text-slate-800">Jinux/docs/</span>.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 border border-slate-200 bg-slate-100 p-1">
          {GUIDES.map((guide) => (
            <button
              key={guide.id}
              type="button"
              onClick={() => setActive(guide.id)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active === guide.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {guide.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('rendered')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              viewMode === 'rendered'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-3 w-3" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('raw')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              viewMode === 'raw'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code2 className="h-3 w-3" />
            <span>Raw</span>
          </button>
        </div>
      </div>

      <div className="border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 font-mono text-xs text-slate-600">
          Jinux/{active}
        </div>
        <div className="max-h-[680px] overflow-auto p-6">
          {loading ? (
            <div className="py-8 text-center text-sm text-slate-500">Loading documentation...</div>
          ) : viewMode === 'rendered' ? (
            <MarkdownRenderer content={content} />
          ) : (
            <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-slate-800">
              {content}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
