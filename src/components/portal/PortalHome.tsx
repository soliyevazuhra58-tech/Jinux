import { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Download,
  Layers,
  Monitor,
  Package,
  Server,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import heroImage from '../../assets/images/jinux_hero_architecture_1797859410432.jpg';
import type { TreeResponse } from '../../types';
import { JinuxLogo } from './JinuxLogo';
import type { PortalPage } from './PortalHeader';

interface PortalHomeProps {
  treeData: TreeResponse | null;
  recipeCount: number | null;
  securityPassed: string | null;
  onNavigate: (page: PortalPage) => void;
  onOpenFile: (path: string) => void;
}

const FEATURES = [
  {
    icon: Layers,
    title: 'Built Independently',
    description:
      'Designed from the ground up rather than repackaging another distribution. Clean, modular, and easy to understand.',
    accent: 'bg-blue-50 text-blue-700',
  },
  {
    icon: ShieldCheck,
    title: 'Security First',
    description:
      'Conservative defaults out of the box with signed packages, strict verification, and least-privilege design.',
    accent: 'bg-emerald-50 text-emerald-700',
  },
  {
    icon: Zap,
    title: 'Fast & Minimal',
    description:
      'No bloat or unnecessary background services. Lightweight footprint built for servers, workstations, and developers.',
    accent: 'bg-amber-50 text-amber-700',
  },
  {
    icon: Package,
    title: 'Modern Package Manager',
    description:
      'Original JPM ecosystem with clean dependency handling, version control, and safe rollback support.',
    accent: 'bg-slate-100 text-slate-800',
  },
];

const EDITIONS = [
  {
    icon: Monitor,
    name: 'x86_64 Edition',
    tagline: 'Desktops, laptops, and cloud servers',
    description:
      'Full UEFI boot support tuned for standard 64-bit Intel and AMD machines, virtualization, and everyday server workloads.',
    specs: ['64-bit Intel & AMD', 'UEFI Boot Ready', 'Modern Linux Kernel'],
  },
  {
    icon: Server,
    name: 'ARM64 Edition',
    tagline: 'Modern ARM servers and edge hardware',
    description:
      'Dedicated build tailored for 64-bit ARM platforms, delivering low power draw, strong efficiency, and clean hardware support.',
    specs: ['64-bit ARM (AArch64)', 'Dedicated UEFI Support', 'Lightweight Footprint'],
  },
];

export function PortalHome({
  recipeCount,
  securityPassed,
  onNavigate,
}: PortalHomeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="bg-slate-50">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-white to-slate-50">
        <div
          className="pointer-events-none absolute -top-24 right-0 h-[420px] w-[520px] rounded-full bg-blue-100/50 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-700">
                <JinuxLogo className="h-5 w-5" />
                <span>Jinux 0.1.0 Alpha · Open Source Linux</span>
              </div>

              <h1 className="mt-5 text-[clamp(2.4rem,4.4vw,3.75rem)] font-bold leading-[1.06] tracking-tight text-slate-900">
                Simple, fast, and truly independent Linux.
              </h1>

              <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600">
                An original Linux operating system built for everyday reliability, modern
                development, and secure servers across both x86_64 and ARM64 devices.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('download')}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-800 hover:shadow-md whitespace-nowrap shrink-0"
                >
                  <Download className="h-4 w-4" />
                  <span>Get Jinux</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('docs')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow whitespace-nowrap shrink-0"
                >
                  <span>Explore Docs</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-slate-200/80 pt-6 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-blue-700" />
                  <span className="font-medium text-slate-800">x86_64 &amp; ARM64</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <span className="font-medium text-slate-800">
                    {securityPassed ? `${securityPassed} Security Checks` : 'Hardened by Default'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-slate-700" />
                  <span className="font-medium text-slate-800">
                    {recipeCount ?? 12} Core Packages
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/5">
                <div className="aspect-[16/10] overflow-hidden rounded-xl bg-slate-100">
                  {!imgFailed ? (
                    <img
                      src={heroImage}
                      alt="Minimal slate server hardware and x86_64 and ARM64 processor architecture"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-blue-50 p-8 text-center">
                      <JinuxLogo className="h-14 w-14" />
                      <div className="mt-4 font-display text-lg font-bold text-slate-900">
                        Jinux Linux
                      </div>
                      <div className="mt-1 text-xs text-slate-500">x86_64 &amp; ARM64</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Jinux — Icon Feature Grid */}
      <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Designed with clarity and purpose
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Everything you need for a clean, dependable Linux experience without the clutter.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
              >
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${feat.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-lg font-semibold text-slate-900">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dual Architecture Showcase */}
      <section className="border-y border-slate-200/80 bg-white py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                Two architectures, one philosophy
              </h2>
              <p className="mt-2.5 text-base text-slate-600">
                Purpose-built support for both traditional PC hardware and modern ARM devices.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('packages')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 hover:underline"
            >
              <span>Browse packages</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {EDITIONS.map((ed) => {
              const Icon = ed.icon;
              return (
                <div
                  key={ed.name}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-8 transition-all duration-200 hover:border-blue-200 hover:bg-white hover:shadow-md"
                >
                  <div>
                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-6 text-2xl font-bold text-slate-900">{ed.name}</h3>
                    <div className="mt-1 text-sm font-medium text-blue-700">{ed.tagline}</div>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      {ed.description}
                    </p>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200/80 pt-5 text-xs font-medium text-slate-600">
                    {ed.specs.map((spec, idx) => (
                      <span key={spec} className="inline-flex items-center gap-4">
                        {idx > 0 && <span className="text-slate-300" aria-hidden="true">·</span>}
                        <span>{spec}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Clean Dark Call-to-Action Band */}
      <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-slate-900 px-8 py-14 text-center shadow-xl sm:px-14">
          <div
            className="pointer-events-none absolute -bottom-24 left-1/2 h-64 w-[520px] -translate-x-1/2 rounded-full bg-blue-600/25 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-2xl">
            <div className="inline-flex justify-center">
              <JinuxLogo className="h-11 w-11 text-white" />
            </div>
            <h2 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Ready to explore Jinux?
            </h2>
            <p className="mt-3 text-base text-slate-300">
              Download the latest alpha release, browse available software packages, or open the
              project workbench anytime.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <a
                href="/api/download"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                <span>Download 0.1.0 Alpha</span>
              </a>
              <button
                type="button"
                onClick={() => onNavigate('workbench')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-5 py-3.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <span>Open Workbench</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
