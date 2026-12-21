import { JinuxLogo } from './JinuxLogo';
import type { PortalPage } from './PortalHeader';

interface PortalFooterProps {
  onNavigate: (page: PortalPage) => void;
}

export function PortalFooter({ onNavigate }: PortalFooterProps) {
  const go = (page: PortalPage) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-6 px-5 py-10 sm:flex-row sm:items-center sm:px-8">
        <div className="flex items-center gap-3">
          <JinuxLogo className="h-7 w-7 shrink-0" />
          <div>
            <div className="font-display text-sm font-bold tracking-tight text-slate-900">
              Jinux Linux
            </div>
            <p className="text-xs text-slate-500">
              Open-source, minimal, built independently from scratch.
            </p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
          <button type="button" onClick={() => go('home')} className="hover:text-slate-900 whitespace-nowrap">
            Home
          </button>
          <button type="button" onClick={() => go('download')} className="hover:text-slate-900 whitespace-nowrap">
            Download
          </button>
          <button type="button" onClick={() => go('packages')} className="hover:text-slate-900 whitespace-nowrap">
            Packages
          </button>
          <button type="button" onClick={() => go('docs')} className="hover:text-slate-900 whitespace-nowrap">
            Documentation
          </button>
          <button type="button" onClick={() => go('workbench')} className="hover:text-slate-900 whitespace-nowrap">
            Workbench
          </button>
        </nav>
      </div>
    </footer>
  );
}
