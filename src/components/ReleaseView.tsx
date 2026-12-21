import { useCallback, useEffect, useState } from 'react';
import { FileCode, RefreshCw } from 'lucide-react';

interface SecurityCheck {
  id: string;
  title: string;
  passed: boolean;
  detail: string;
  findings: string[];
}

interface QemuProbe {
  arch: string;
  qemu_binary?: string;
  qemu_found?: boolean;
  firmware_found?: boolean;
  image_path?: string;
  image_found?: boolean;
  ready_to_boot: boolean;
  blockers: string[];
}

interface ReleaseReport {
  phase: number;
  version: string;
  status: string;
  release_notes_path: string;
  release_notes_exists: boolean;
  security: {
    overall_passed: boolean;
    passed_count: number;
    total_count: number;
    checks: SecurityCheck[];
  };
  qemu: QemuProbe[];
  qemu_all_ready: boolean;
}

interface ReleaseViewProps {
  onOpenFile: (filePath: string) => void;
}

export function ReleaseView({ onOpenFile }: ReleaseViewProps) {
  const [report, setReport] = useState<ReleaseReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/release');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load release readiness report');
      setReport(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const artifacts = [
    {
      label: 'Release Notes (0.1.0-alpha)',
      path: 'releases/RELEASE_NOTES-0.1.0-alpha.md',
      desc: 'Honest summary of implemented repository components vs. pending off-host builds.',
    },
    {
      label: 'SHA-256 Source Manifest',
      path: 'releases/jinux-0.1.0-alpha-manifest.json',
      desc: 'Deterministic file inventory with SHA-256 digests and unbuilt image artifact status.',
    },
    {
      label: 'Phase 10 Documentation',
      path: 'docs/development/phase10-testing-release.md',
      desc: 'Security audit scope, QEMU test command, and off-host release build checklist.',
    },
    {
      label: 'Security Auditor',
      path: 'tests/security-audit.py',
      desc: 'SSH hardening, secret scan, strict shell checks, permissions, checksums, and arch isolation.',
    },
    {
      label: 'QEMU UEFI Boot Harness',
      path: 'tests/qemu-boot-test.sh',
      desc: 'Checks QEMU binary, OVMF/AAVMF firmware, and .img presence; dry-run by default.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Phase 10: Testing &amp; Release
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Security audit results, dual-architecture QEMU UEFI readiness probes, and <span className="font-mono text-slate-800">0.1.0-alpha</span> release artifacts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadReport()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Re-run Checks</span>
        </button>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {report && (
        <>
          <div className="grid grid-cols-1 divide-y divide-slate-200 border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
            <div className="p-4">
              <div className="text-xs text-slate-500">Release Version</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-900">
                {report.version}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">CLI-only · LFS 12.2 base</div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">Security Audit</div>
              <div
                className={`mt-1 text-sm font-semibold tabular-nums ${
                  report.security.overall_passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {report.security.passed_count}/{report.security.total_count} Passed
              </div>
              <div className="mt-0.5 text-xs text-slate-500">tests/security-audit.py</div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">JBuild CLI</div>
              <div className="mt-1 text-sm font-semibold text-emerald-700">12/12 Implemented</div>
              <div className="mt-0.5 text-xs text-slate-500">Zero deferred commands</div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">QEMU Boot Status</div>
              <div
                className={`mt-1 text-sm font-semibold ${
                  report.qemu_all_ready ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {report.qemu_all_ready ? 'Ready to Boot' : 'Blocked (Host Prereqs)'}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">Off-host execution required</div>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Security &amp; Hygiene Audit</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-60 px-4 py-2.5">Check</th>
                    <th className="px-4 py-2.5">Details</th>
                    <th className="w-24 px-4 py-2.5 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {report.security.checks.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{c.title}</td>
                      <td className="px-4 py-2.5 text-slate-600">{c.detail}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-semibold ${
                          c.passed ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {c.passed ? 'Pass' : 'Fail'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              QEMU UEFI Boot Readiness (x86_64 &amp; aarch64)
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {report.qemu.map((q) => (
                <div key={q.arch} className="border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900">{q.arch}</span>
                    <span
                      className={`text-xs font-semibold ${
                        q.ready_to_boot ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {q.ready_to_boot ? 'Ready' : 'Blocked'}
                    </span>
                  </div>
                  <dl className="mt-3 space-y-1 text-xs text-slate-600">
                    <div className="flex justify-between gap-2">
                      <dt>Emulator</dt>
                      <dd className="font-mono text-slate-800">
                        {q.qemu_binary ?? `qemu-system-${q.arch}`} ({q.qemu_found ? 'found' : 'missing'})
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>UEFI Firmware</dt>
                      <dd className="font-mono text-slate-800">
                        {q.firmware_found ? 'found' : 'missing'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Disk Image</dt>
                      <dd className="font-mono text-slate-800">
                        {q.image_found ? 'present' : 'not built'}
                      </dd>
                    </div>
                  </dl>
                  {q.blockers.length > 0 && (
                    <ul className="mt-3 list-disc space-y-0.5 border-t border-slate-100 pt-2.5 pl-4 text-xs text-amber-800">
                      {q.blockers.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Release Artifacts &amp; Tooling</h2>
            <div className="overflow-x-auto border border-slate-200 bg-white">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
                    <th className="w-56 px-4 py-2.5">Artifact</th>
                    <th className="px-4 py-2.5">Path &amp; Purpose</th>
                    <th className="w-24 px-4 py-2.5 text-right">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {artifacts.map((item) => (
                    <tr key={item.path} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{item.label}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono text-slate-800">{item.path}</div>
                        <div className="mt-0.5 text-slate-600">{item.desc}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenFile(item.path)}
                          className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline whitespace-nowrap"
                        >
                          <FileCode className="h-3.5 w-3.5" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
