import { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Code2, Copy, Check, Download, FileCode, Folder, FolderOpen, Search } from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer';
import type { FileResponse, TreeNode } from '../types';

interface RepoExplorerViewProps {
  tree: TreeNode[];
  selectedPath: string;
  fileData: FileResponse | null;
  fileLoading: boolean;
  fileError: string | null;
  onSelectFile: (filePath: string) => void;
}

function formatBytes(bytes?: number): string {
  if (bytes === undefined) return '';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function filterTree(nodes: TreeNode[], query: string): TreeNode[] {
  if (!query) return nodes;
  const q = query.toLowerCase();
  const result: TreeNode[] = [];
  for (const node of nodes) {
    if (node.type === 'file') {
      if (node.path.toLowerCase().includes(q)) result.push(node);
    } else {
      const children = filterTree(node.children || [], query);
      if (children.length > 0 || node.path.toLowerCase().includes(q)) {
        result.push({ ...node, children });
      }
    }
  }
  return result;
}

export function RepoExplorerView({
  tree,
  selectedPath,
  fileData,
  fileLoading,
  fileError,
  onSelectFile,
}: RepoExplorerViewProps) {
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [mdMode, setMdMode] = useState<'rendered' | 'raw'>('rendered');
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(['docs', 'docs/architecture', 'build', 'build/common', 'jbuild', 'jbuild/src', 'jpm', 'jpm/specs', 'scripts'])
  );

  const visibleTree = useMemo(() => filterTree(tree, search.trim()), [tree, search]);

  const toggleDir = (dirPath: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  };

  const handleCopy = async () => {
    if (!fileData) return;
    await navigator.clipboard.writeText(fileData.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadFile = () => {
    if (!fileData) return;
    const blob = new Blob([fileData.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileData.path.split('/').pop() || 'file.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderNodes = (nodes: TreeNode[], depth = 0) =>
    nodes.map((node) => {
      const isDir = node.type === 'dir';
      const isOpen = isDir && (search.trim().length > 0 || expanded.has(node.path));
      const isSelected = !isDir && node.path === selectedPath;

      return (
        <div key={node.path}>
          <button
            type="button"
            onClick={() => (isDir ? toggleDir(node.path) : onSelectFile(node.path))}
            style={{ paddingLeft: `${12 + depth * 14}px` }}
            className={`flex w-full items-center gap-2 py-1.5 pr-3 text-left text-xs transition-colors ${
              isSelected
                ? 'bg-blue-50 font-medium text-blue-800'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isDir ? (
              isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              )
            ) : (
              <span className="w-3.5 shrink-0" />
            )}
            {isDir ? (
              isOpen ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              )
            ) : (
              <FileCode className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            )}
            <span className="truncate font-mono">{node.name}</span>
            {!isDir && node.executable && (
              <span className="ml-auto shrink-0 font-mono text-[10px] text-emerald-700">+x</span>
            )}
          </button>
          {isDir && isOpen && node.children && <div>{renderNodes(node.children, depth + 1)}</div>}
        </div>
      );
    });

  const lines = fileData ? fileData.content.split('\n') : [];
  const isMarkdown = selectedPath.toLowerCase().endsWith('.md');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Repository Explorer</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse and download real source files, configs, specs, and scripts inside <span className="font-mono text-slate-800">Jinux/</span>.
        </p>
      </div>

      <div className="grid min-h-[600px] grid-cols-1 border border-slate-200 bg-white lg:grid-cols-[290px_1fr]">
        <div className="flex flex-col border-b border-slate-200 lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-200 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter files..."
                className="w-full border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <div className="max-h-[320px] flex-1 overflow-y-auto py-2 lg:max-h-[620px]">
            {visibleTree.length > 0 ? (
              renderNodes(visibleTree)
            ) : (
              <div className="px-4 py-6 text-xs text-slate-500">No files match "{search}".</div>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <div className="min-w-0 truncate font-mono text-xs text-slate-800">
              {selectedPath ? `Jinux/${selectedPath}` : 'Select a file'}
              {fileData && (
                <span className="ml-3 font-sans text-slate-500">
                  {formatBytes(fileData.size)} · {lines.length} lines
                  {fileData.executable ? ' · executable' : ''}
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {isMarkdown && (
                <div className="flex items-center gap-0.5 border border-slate-200 bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setMdMode('rendered')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium ${
                      mdMode === 'rendered' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="h-3 w-3" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMdMode('raw')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium ${
                      mdMode === 'raw' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Code2 className="h-3 w-3" />
                    <span>Raw</span>
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={handleCopy}
                disabled={!fileData}
                className="inline-flex items-center gap-1.5 border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadFile}
                disabled={!fileData}
                className="inline-flex items-center gap-1.5 border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <div className="max-h-[620px] flex-1 overflow-auto bg-white">
            {fileLoading && (
              <div className="p-6 text-xs text-slate-500">Loading file contents...</div>
            )}
            {fileError && (
              <div className="p-6 text-xs text-red-700">Error loading file: {fileError}</div>
            )}
            {!fileLoading && !fileError && fileData && (
              isMarkdown && mdMode === 'rendered' ? (
                <div className="p-6">
                  <MarkdownRenderer
                    content={fileData.content}
                    onNavigateDoc={(docPath) => onSelectFile(docPath)}
                  />
                </div>
              ) : (
                <pre className="py-3 font-mono text-xs leading-5 text-slate-800">
                  <code>
                    {lines.map((line, index) => (
                      <div key={index} className="flex px-4 hover:bg-slate-50">
                        <span className="mr-4 w-10 shrink-0 select-none text-right tabular-nums text-slate-400">
                          {index + 1}
                        </span>
                        <span className="whitespace-pre">{line}</span>
                      </div>
                    ))}
                  </code>
                </pre>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
