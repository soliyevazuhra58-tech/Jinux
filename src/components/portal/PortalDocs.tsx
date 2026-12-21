import { useEffect, useState } from 'react';
import { BookOpen, Code2, ExternalLink, FileText } from 'lucide-react';
import { MarkdownRenderer } from '../MarkdownRenderer';

interface DocItem {
  path: string;
  title: string;
  section: string;
}

const DOC_ITEMS: DocItem[] = [
  { section: 'Getting Started', path: 'README.md', title: 'Project Overview' },
  { section: 'Getting Started', path: 'docs/installation/ubuntu-host.md', title: 'Ubuntu / Debian Host Setup' },
  { section: 'Getting Started', path: 'docs/installation/termux-arm64.md', title: 'ARM64 Termux Guide' },
  { section: 'Architecture', path: 'docs/architecture/overview.md', title: 'System Architecture' },
  { section: 'Architecture', path: 'docs/architecture/multi-arch.md', title: 'Multi-Architecture Design' },
  { section: 'Packages & Tooling', path: 'docs/packages/jpm-architecture.md', title: 'JPM .jpk Specification' },
  { section: 'Packages & Tooling', path: 'utilities/README.md', title: 'Jinux CLI Utilities' },
  { section: 'Build & Release', path: 'docs/development/roadmap.md', title: '10-Phase Roadmap' },
  { section: 'Build & Release', path: 'docs/development/phase9-images.md', title: 'Bootable UEFI Images' },
  { section: 'Build & Release', path: 'docs/development/phase10-testing-release.md', title: 'Testing & Release' },
  { section: 'Build & Release', path: 'releases/RELEASE_NOTES-0.1.0-alpha.md', title: 'Release Notes 0.1.0-alpha' },
  { section: 'Security', path: 'SECURITY.md', title: 'Security Policy' },
];

export function PortalDocs() {
  const [activePath, setActivePath] = useState(DOC_ITEMS[0].path);
  const [viewMode, setViewMode] = useState<'rendered' | 'raw'>('rendered');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`https://raw.githubusercontent.com/soliyevazuhra58-tech/Jinux/main/Jinux/${activePath.split('/').map(encodeURIComponent).join('/')}`)
      .then(async (res) => {
        const text = await res.text();
        if (!res.ok) throw new Error(`Unable to load document (${res.status}). Check that this file exists in the Jinux repository.`);
        return text;
      })
      .then((text) => {
        if (!cancelled) setContent(text);
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setContent('');
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activePath]);

  const sections = Array.from(new Set(DOC_ITEMS.map((d) => d.section)));
  const activeItem = DOC_ITEMS.find((d) => d.path === activePath) ?? DOC_ITEMS[0];

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-14 sm:px-8">
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-700">
          <BookOpen className="h-4 w-4" />
          <span>Documentation</span>
        </div>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900">
          Guides &amp; Specifications
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Browse rendered documentation directly from the Jinux repository.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="space-y-6 lg:col-span-3">
          {sections.map((section) => (
            <div key={section}>
              <div className="text-xs font-semibold text-slate-900">{section}</div>
              <ul className="mt-2 space-y-1">
                {DOC_ITEMS.filter((item) => item.section === section).map((item) => {
                  const active = item.path === activePath;
                  return (
                    <li key={item.path}>
                      <button
                        type="button"
                        onClick={() => setActivePath(item.path)}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                          active
                            ? 'bg-blue-50 font-semibold text-blue-800'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <FileText className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                        <span className="truncate">{item.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </aside>

        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div>
              <div className="text-sm font-semibold text-slate-900">{activeItem.title}</div>
              <div className="font-mono text-xs text-slate-500">Jinux/{activeItem.path}</div>
            </div>

            <div className="flex items-center gap-3">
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

              <a
                href={`https://github.com/soliyevazuhra58-tech/Jinux/blob/main/Jinux/${activeItem.path}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
              >
                <span>View source</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                {error}
              </div>
            ) : loading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Loading documentation...
              </div>
            ) : viewMode === 'rendered' ? (
              <MarkdownRenderer
                content={content}
                onNavigateDoc={(docPath) => {
                  if (DOC_ITEMS.some((d) => d.path === docPath)) {
                    setActivePath(docPath);
                  } else {
                    window.open(`https://github.com/soliyevazuhra58-tech/Jinux/blob/main/Jinux/${docPath}`, '_blank', 'noopener,noreferrer');
                  }
                }}
              />
            ) : (
              <pre className="overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-5 font-mono text-xs leading-6 text-slate-800">
                {content}
              </pre>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
