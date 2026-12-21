import { ArrowRight } from 'lucide-react';
import type { DoctorReport, TreeResponse, ViewId } from '../types';

interface OverviewViewProps {
  treeData: TreeResponse | null;
  doctor: DoctorReport | null;
  onNavigate: (view: ViewId) => void;
  onOpenFile: (filePath: string) => void;
}

const ROADMAP = [
  { phase: 1, name: 'Project Foundation', scope: 'Repository layout, docs, arch configs, JBuild core, host checks, JPM spec, tests', status: 'Implemented' },
  { phase: 2, name: 'Cross Toolchain', scope: 'LFS 12.2 Ch. 5 scripts, source manifest, jbuild toolchain & clean commands', status: 'Approved' },
  { phase: 3, name: 'Temporary System', scope: '17 LFS 12.2 Ch. 6 cross-build scripts, manifest, jbuild temp-system', status: 'Approved' },
  { phase: 4, name: 'Jinux Base System', scope: 'FHS layout, chroot boundary, Linux 6.10.5 kernel, Ch. 8 recipes, jbuild build base|kernel', status: 'Approved' },
  { phase: 5, name: 'System Initialization', scope: 'systemd, shadow users, networking, nftables, hardened OpenSSH, GRUB UEFI', status: 'Approved' },
  { phase: 6, name: 'JPM Engine', scope: '.jpk builder, Ed25519 signatures, SQLite DB, dependency solver, atomic rollback', status: 'Approved' },
  { phase: 7, name: 'Jinux Utilities', scope: 'jinfo, jsetup, jservice, jupdate, jdoctor, jlogs, jusers, jnetwork', status: 'Approved' },
  { phase: 8, name: 'Software Ecosystem', scope: '12 curated base/dev/net/server recipes, validator, strict .jpk builder', status: 'Approved' },
  { phase: 9, name: 'Bootable Images', scope: 'x86_64 & ARM64 GPT/UEFI image builders, jbuild image, CLI target installer', status: 'Approved' },
  { phase: 10, name: 'Testing & Release', scope: 'jbuild test, security audit, QEMU UEFI harness, 0.1.0-alpha manifest & notes', status: 'Implemented' },
];

export function OverviewView({ treeData, doctor, onNavigate, onOpenFile }: OverviewViewProps) {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Phase 10: Testing &amp; Release
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
          Jinux is an independent, CLI-first Linux distribution built from source using Linux From
          Scratch methodology for x86_64 and ARM64 (AArch64). All 10 phases of repository code,
          scripts, package management, utilities, recipes, image builders, and release tooling are
          implemented inside <span className="font-mono text-slate-800">Jinux/</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-200 border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Tracked Files</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {treeData ? treeData.stats.files : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {treeData ? `${treeData.stats.dirs} directories` : 'Loading tree'}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Executable Scripts</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {treeData ? treeData.stats.executableScripts : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">Strict Bash & JBuild CLI</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Required Host Tools</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {doctor ? `${doctor.summary.required_found}/${doctor.summary.required_total}` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {doctor ? (doctor.summary.ready_for_phase2 ? 'Ready for Phase 2' : 'Missing LFS host tools') : 'Probing host'}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Target Architectures</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900">
            2
          </div>
          <div className="mt-1 text-xs text-slate-500">x86_64 · aarch64</div>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900">Quick Entry Points</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <button
            type="button"
            onClick={() => onOpenFile('README.md')}
            className="group flex flex-col justify-between border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-400"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900">Repository Blueprint</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Inspect README, security commitments, architecture overview, and strict Phase 1 scope boundaries.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
              <span>Open README.md</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('diagnostics')}
            className="group flex flex-col justify-between border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-400"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900">Host Environment Check</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Review live LFS toolchain probing, non-root safety verification, /bin/sh check, and disk headroom.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
              <span>View Diagnostics</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('verification')}
            className="group flex flex-col justify-between border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-400"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900">Phase 1–10 Test Suite</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Execute Bash syntax checks and Python unit tests for JBuild and the JPM .jpk v1 manifest validator.
              </p>
            </div>
            <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
              <span>Run Verification</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Development Roadmap</h2>
        <div className="overflow-x-auto border border-slate-200 bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="w-20 px-4 py-2.5">Phase</th>
                <th className="w-52 px-4 py-2.5">Milestone</th>
                <th className="px-4 py-2.5">Scope</th>
                <th className="w-32 px-4 py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {ROADMAP.map((row) => (
                <tr key={row.phase} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-600">
                    Phase {row.phase}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{row.name}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{row.scope}</td>
                  <td
                    className={`px-4 py-2.5 text-right text-xs font-medium ${
                      row.status === 'Implemented' || row.status === 'Approved'
                        ? 'text-emerald-700'
                        : row.status === 'Scripts Ready'
                          ? 'text-blue-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
