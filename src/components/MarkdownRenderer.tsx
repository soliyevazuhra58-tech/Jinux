import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownRendererProps {
  content: string;
  onNavigateDoc?: (docPath: string) => void;
}

export function MarkdownRenderer({ content, onNavigateDoc }: MarkdownRendererProps) {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-700">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="border-b border-slate-200 pb-2.5 text-2xl font-bold tracking-tight text-slate-900 first:mt-0 mt-6">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-8 border-b border-slate-100 pb-1.5 text-xl font-semibold tracking-tight text-slate-900">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-6 text-base font-semibold text-slate-900">{children}</h3>
          ),
          h4: ({ children }) => (
            <h4 className="mt-4 text-sm font-semibold text-slate-900">{children}</h4>
          ),
          p: ({ children }) => <p className="leading-7 text-slate-700">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1.5 pl-6 text-slate-700">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1.5 pl-6 text-slate-700">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-6">{children}</li>,
          a: ({ href, children }) => {
            const isRelativeMd = Boolean(href && !href.startsWith('http') && href.endsWith('.md'));
            if (isRelativeMd && onNavigateDoc && href) {
              const cleaned = href.replace(/^\.\//, '');
              return (
                <button
                  type="button"
                  onClick={() => onNavigateDoc(cleaned)}
                  className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-800 hover:decoration-blue-700"
                >
                  {children}
                </button>
              );
            }
            const safeHref =
              href && (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('#') || href.startsWith('/'))
                ? href
                : undefined;
            const isExternal = safeHref?.startsWith('http');
            return (
              <a
                href={safeHref}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
                className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-800 hover:decoration-blue-700"
              >
                {children}
              </a>
            );
          },
          strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
          blockquote: ({ children }) => (
            <blockquote className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-slate-600">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-6 border-slate-200" />,
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">{children}</thead>
          ),
          tbody: ({ children }) => <tbody className="divide-y divide-slate-200 bg-white">{children}</tbody>,
          tr: ({ children }) => <tr className="hover:bg-slate-50">{children}</tr>,
          th: ({ children }) => <th className="px-4 py-2.5 font-semibold text-slate-900">{children}</th>,
          td: ({ children }) => <td className="px-4 py-2.5 align-top text-slate-700">{children}</td>,
          pre: ({ children }) => (
            <pre className="my-4 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-6 text-slate-100">
              {children}
            </pre>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className) || (typeof children === 'string' && children.includes('\n'));
            if (isBlock) {
              return <code className="font-mono text-xs text-slate-100">{children}</code>;
            }
            return (
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.82em] text-slate-800">
                {children}
              </code>
            );
          },
          input: ({ type, checked }) => {
            if (type === 'checkbox') {
              return (
                <input
                  type="checkbox"
                  checked={Boolean(checked)}
                  readOnly
                  className="mr-2 h-3.5 w-3.5 rounded border-slate-300 accent-blue-700"
                />
              );
            }
            return null;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
