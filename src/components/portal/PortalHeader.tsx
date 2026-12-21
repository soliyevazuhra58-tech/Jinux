import { useState } from 'react';
import { Download, Menu, X } from 'lucide-react';
import { JinuxLogo } from './JinuxLogo';

export type PortalPage = 'home' | 'download' | 'packages' | 'docs' | 'workbench';

interface PortalHeaderProps {
  activePage: PortalPage;
  onNavigate: (page: PortalPage) => void;
}

const NAV_LINKS: { id: PortalPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'download', label: 'Download' },
  { id: 'packages', label: 'Packages' },
  { id: 'docs', label: 'Docs' },
  { id: 'workbench', label: 'Workbench' },
];

export function PortalHeader({ activePage, onNavigate }: PortalHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (page: PortalPage) => {
    onNavigate(page);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-5 sm:px-8">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          <JinuxLogo className="h-7 w-7 shrink-0" />
          <span>Jinux</span>
        </button>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
          {NAV_LINKS.map((link) => {
            const isActive = activePage === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleSelect(link.id)}
                className={`text-sm transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'font-semibold text-blue-700'
                    : 'font-medium text-slate-600 hover:text-slate-900'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href="/api/download"
            className="hidden items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 sm:inline-flex"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </a>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 hover:text-slate-900 md:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-5 py-3 md:hidden">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleSelect(link.id)}
                className={`rounded-lg px-3 py-2.5 text-left text-sm ${
                  activePage === link.id
                    ? 'bg-blue-50 font-semibold text-blue-700'
                    : 'font-medium text-slate-700 hover:bg-slate-50'
                }`}
              >
                {link.label}
              </button>
            ))}
            <a
              href="/api/download"
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
