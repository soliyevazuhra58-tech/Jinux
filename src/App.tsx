import { useEffect, useState } from 'react';
import { PortalDocs } from './components/portal/PortalDocs';
import { PortalDownload } from './components/portal/PortalDownload';
import { PortalFooter } from './components/portal/PortalFooter';
import { PortalHeader, type PortalPage } from './components/portal/PortalHeader';
import { PortalHome } from './components/portal/PortalHome';
import { PortalPackages } from './components/portal/PortalPackages';

function resolveRoute(pathname: string): PortalPage {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/documents' || path === '/docs') return 'docs';
  if (path === '/download') return 'download';
  if (path === '/packages') return 'packages';
  return 'home';
}

function routePath(page: PortalPage): string {
  if (page === 'docs') return '/documents';
  if (page === 'download') return '/download';
  if (page === 'packages') return '/packages';
  return '/home';
}

export default function App() {
  const [portalPage, setPortalPage] = useState<PortalPage>(() => resolveRoute(window.location.pathname));

  const navigatePortal = (page: PortalPage) => {
    setPortalPage(page);
    const nextPath = routePath(page);
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  useEffect(() => {
    if (window.location.pathname === '/') window.history.replaceState({}, '', '/home');
    const syncFromLocation = () => setPortalPage(resolveRoute(window.location.pathname));
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <PortalHeader activePage={portalPage} onNavigate={navigatePortal} />
      <main className="flex-1">
        {portalPage === 'home' && (
          <PortalHome treeData={null} recipeCount={null} securityPassed={null} onNavigate={navigatePortal} onOpenFile={() => navigatePortal('docs')} />
        )}
        {portalPage === 'download' && <PortalDownload />}
        {portalPage === 'packages' && <PortalPackages />}
        {portalPage === 'docs' && <PortalDocs />}
      </main>
      <PortalFooter onNavigate={navigatePortal} />
    </div>
  );
}
