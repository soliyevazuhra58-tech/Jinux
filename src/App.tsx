import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Boxes,
  Cpu,
  Disc,
  Download,
  FolderTree,
  HardDrive,
  Layers,
  LayoutGrid,
  Menu,
  Package,
  Rocket,
  Settings,
  ShieldCheck,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import { BaseSystemView } from './components/BaseSystemView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { EcosystemView } from './components/EcosystemView';
import { ImagesView } from './components/ImagesView';
import { JpmView } from './components/JpmView';
import { OverviewView } from './components/OverviewView';
import { ReleaseView } from './components/ReleaseView';
import { RepoExplorerView } from './components/RepoExplorerView';
import { SetupGuidesView } from './components/SetupGuidesView';
import { SystemInitView } from './components/SystemInitView';
import { TargetsView } from './components/TargetsView';
import { TempSystemView } from './components/TempSystemView';
import { ToolchainView } from './components/ToolchainView';
import { UtilitiesView } from './components/UtilitiesView';
import { VerificationView } from './components/VerificationView';
import { PortalDocs } from './components/portal/PortalDocs';
import { PortalDownload } from './components/portal/PortalDownload';
import { PortalFooter } from './components/portal/PortalFooter';
import { PortalHeader, type PortalPage } from './components/portal/PortalHeader';
import { PortalHome } from './components/portal/PortalHome';
import { PortalPackages } from './components/portal/PortalPackages';
import type { DoctorReport, FileResponse, TreeResponse, ViewId } from './types';

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'toolchain', label: 'Cross Toolchain', icon: Wrench },
  { id: 'temp-system', label: 'Temporary System', icon: Layers },
  { id: 'base-system', label: 'Base System', icon: HardDrive },
  { id: 'system-init', label: 'System Init', icon: Settings },
  { id: 'jpm', label: 'JPM Packages', icon: Package },
  { id: 'utilities', label: 'Utilities', icon: Terminal },
  { id: 'ecosystem', label: 'Ecosystem', icon: Boxes },
  { id: 'images', label: 'Images', icon: Disc },
  { id: 'release', label: 'Release', icon: Rocket },
  { id: 'repository', label: 'Repository', icon: FolderTree },
  { id: 'diagnostics', label: 'Host Diagnostics', icon: Activity },
  { id: 'targets', label: 'Targets', icon: Cpu },
  { id: 'verification', label: 'Verification', icon: ShieldCheck },
  { id: 'guides', label: 'Setup Guides', icon: BookOpen },
];

export default function App() {
  const initialRoute = resolveRoute(window.location.pathname);
  const [portalPage, setPortalPage] = useState<PortalPage>(initialRoute.portalPage);
  const [view, setView] = useState<ViewId>(initialRoute.view);

  const navigatePortal = (page: PortalPage) => {
    setPortalPage(page);
    const nextPath = routePath(page, page === 'workbench' ? view : 'overview');
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateView = (nextView: ViewId) => {
    setPortalPage('workbench');
    setView(nextView);
    const nextPath = routePath('workbench', nextView);
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
  };

  useEffect(() => {
    if (window.location.pathname === '/') {
      window.history.replaceState({}, '', '/home');
    }
    const syncFromLocation = () => {
      const route = resolveRoute(window.location.pathname);
      setPortalPage(route.portalPage);
      setView(route.view);
    };
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, []);

function resolveRoute(pathname: string): { portalPage: PortalPage; view: ViewId } {
  const path = pathname.replace(/\\/+$/, '') || '/';
  if (path === '/documents' || path === '/docs') return { portalPage: 'docs', view: 'overview' };
  if (path === '/download') return { portalPage: 'download', view: 'overview' };
  if (path === '/packages') return { portalPage: 'packages', view: 'overview' };
  if (path === '/workbench') return { portalPage: 'workbench', view: 'overview' };
  if (path.startsWith('/workbench/')) {
    const slug = path.slice('/workbench/'.length);
    const match = NAV_ITEMS.find((item) => item.id === slug);
    return { portalPage: 'workbench', view: match?.id ?? 'overview' };
  }
  return { portalPage: 'home', view: 'overview' };
}

function routePath(portalPage: PortalPage, view: ViewId): string {
  if (portalPage === 'docs') return '/documents';
  if (portalPage === 'download') return '/download';
  if (portalPage === 'packages') return '/packages';
  if (portalPage === 'workbench') return view === 'overview' ? '/workbench/overview' : `/workbench/${view}`;
  return '/home';
}

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [treeData, setTreeData] = useState<TreeResponse | null>(null);
  const [recipeCount, setRecipeCount] = useState<number | null>(null);
  const [securityPassed, setSecurityPassed] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<DoctorReport | null>(null);
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorError, setDoctorError] = useState<string | null>(null);

  const [selectedPath, setSelectedPath] = useState('README.md');
  const [fileData, setFileData] = useState<FileResponse | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const fetchTree = useCallback(async () => {
    const res = await fetch('/api/tree');
    if (res.ok) {
      const data: TreeResponse = await res.json();
      setTreeData(data);
    }
  }, []);

  const fetchPortalSummary = useCallback(async () => {
    const [ecoRes, relRes] = await Promise.allSettled([
      fetch('/api/ecosystem'),
      fetch('/api/release'),
    ]);
    if (ecoRes.status === 'fulfilled' && ecoRes.value.ok) {
      const eco = await ecoRes.value.json();
      if (typeof eco.recipe_count === 'number') setRecipeCount(eco.recipe_count);
    }
    if (relRes.status === 'fulfilled' && relRes.value.ok) {
      const rel = await relRes.value.json();
      if (rel?.security && typeof rel.security.passed_count === 'number') {
        setSecurityPassed(`${rel.security.passed_count}/${rel.security.total_count}`);
      }
    }
  }, []);

  const fetchDoctor = useCallback(async () => {
    setDoctorLoading(true);
    setDoctorError(null);
    try {
      const res = await fetch('/api/doctor');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Diagnostics probe failed');
      setDoctor(data);
    } catch (err) {
      setDoctorError((err as Error).message);
    } finally {
      setDoctorLoading(false);
    }
  }, []);

  const loadFile = useCallback(async (filePath: string) => {
    setSelectedPath(filePath);
    setFileLoading(true);
    setFileError(null);
    try {
      const res = await fetch(`/api/file?path=${encodeURIComponent(filePath)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to read file');
      setFileData(data);
    } catch (err) {
      setFileData(null);
      setFileError((err as Error).message);
    } finally {
      setFileLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTree();
    void fetchPortalSummary();
    void fetchDoctor();
    void loadFile('README.md');
  }, [fetchTree, fetchPortalSummary, fetchDoctor, loadFile]);

  const handleOpenFile = (filePath: string) => {
    setPortalPage('workbench');
    setView('repository');
    void loadFile(filePath);
  };

  if (portalPage !== 'workbench') {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <PortalHeader activePage={portalPage} onNavigate={navigatePortal} />
        <main className="flex-1">
          {portalPage === 'home' && (
            <PortalHome
              treeData={treeData}
              recipeCount={recipeCount}
              securityPassed={securityPassed}
              onNavigate={setPortalPage}
              onOpenFile={handleOpenFile}
            />
          )}
          {portalPage === 'download' && <PortalDownload onOpenFile={handleOpenFile} />}
          {portalPage === 'packages' && <PortalPackages onOpenFile={handleOpenFile} />}
          {portalPage === 'docs' && <PortalDocs onOpenFile={handleOpenFile} />}
        </main>
        <PortalFooter onNavigate={setPortalPage} />
      </div>
    );
  }

  const activeLabel = NAV_ITEMS.find((n) => n.id === view)?.label ?? 'Overview';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => navigatePortal('home')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Jinux
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="p-1 text-slate-500 hover:text-slate-900 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-100 px-3 py-2">
          <button
            type="button"
            onClick={() => setPortalPage('home')}
            className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-blue-700 transition-colors hover:bg-blue-50 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>Back to Official Site</span>
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  navigateView(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-blue-50 font-semibold text-blue-800'
                    : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-5 py-3.5 text-xs text-slate-500">
          <div className="font-mono text-slate-700">{treeData?.version ?? '0.1.0-alpha'}</div>
          <div className="mt-0.5">Phase 10 · CLI / LFS</div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="p-1.5 text-slate-600 hover:text-slate-900 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="truncate text-sm text-slate-500">
              <span>Workbench</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-medium text-slate-900">{activeLabel}</span>
            </div>
          </div>

          <a
            href="/api/download"
            className="inline-flex items-center gap-2 bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Tarball</span>
          </a>
        </header>

        <main className="mx-auto w-full max-w-[1240px] flex-1 p-5 sm:p-8">
          {view === 'overview' && (
            <OverviewView
              treeData={treeData}
              doctor={doctor}
              onNavigate={navigateView}
              onOpenFile={handleOpenFile}
            />
          )}
          {view === 'toolchain' && <ToolchainView onOpenFile={handleOpenFile} />}
          {view === 'temp-system' && <TempSystemView onOpenFile={handleOpenFile} />}
          {view === 'base-system' && <BaseSystemView onOpenFile={handleOpenFile} />}
          {view === 'system-init' && <SystemInitView onOpenFile={handleOpenFile} />}
          {view === 'jpm' && <JpmView onOpenFile={handleOpenFile} />}
          {view === 'utilities' && <UtilitiesView onOpenFile={handleOpenFile} />}
          {view === 'ecosystem' && <EcosystemView onOpenFile={handleOpenFile} />}
          {view === 'images' && <ImagesView onOpenFile={handleOpenFile} />}
          {view === 'release' && <ReleaseView onOpenFile={handleOpenFile} />}
          {view === 'repository' && (
            <RepoExplorerView
              tree={treeData?.tree || []}
              selectedPath={selectedPath}
              fileData={fileData}
              fileLoading={fileLoading}
              fileError={fileError}
              onSelectFile={(p) => void loadFile(p)}
            />
          )}
          {view === 'diagnostics' && (
            <DiagnosticsView
              doctor={doctor}
              loading={doctorLoading}
              error={doctorError}
              onRefresh={() => void fetchDoctor()}
            />
          )}
          {view === 'targets' && <TargetsView />}
          {view === 'verification' && <VerificationView />}
          {view === 'guides' && <SetupGuidesView />}
        </main>
      </div>
    </div>
  );
}
