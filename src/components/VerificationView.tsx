import { useState } from 'react';
import { Play } from 'lucide-react';
import type { CommandRunResult } from '../types';

const ACTIONS = [
  { id: 'tests', label: 'Run Phase 1-10 Test Suite', cmd: './tests/run_tests.sh' },
  { id: 'security-audit', label: 'Security & Hygiene Audit', cmd: './tests/security-audit.py' },
  { id: 'qemu-plan-x86_64', label: 'QEMU Boot Probe (x86_64)', cmd: './tests/qemu-boot-test.sh --arch x86_64' },
  { id: 'qemu-plan-aarch64', label: 'QEMU Boot Probe (aarch64)', cmd: './tests/qemu-boot-test.sh --arch aarch64' },
  { id: 'release-manifest', label: 'Release Manifest Summary', cmd: './scripts/release-manifest.py --summary' },
  { id: 'image-plan-x86_64', label: 'Image Plan (x86_64)', cmd: './jbuild/jbuild image --arch x86_64 --dry-run' },
  { id: 'image-plan-aarch64', label: 'Image Plan (aarch64)', cmd: './jbuild/jbuild image --arch aarch64 --dry-run' },
  { id: 'validate-recipes', label: 'Validate Package Catalog', cmd: './packages/validate_recipes.py' },
  { id: 'jinfo', label: 'System Info (jinfo)', cmd: './utilities/bin/jinfo' },
  { id: 'jdoctor-full', label: 'System Audit (jdoctor)', cmd: './utilities/bin/jdoctor --full' },
  { id: 'jpm-help', label: 'JPM CLI Help', cmd: './jpm/jpm --help' },
  { id: 'system-plan-x86_64', label: 'System Init Plan (x86_64)', cmd: './jbuild/jbuild build system --arch x86_64 --dry-run' },
  { id: 'system-plan-aarch64', label: 'System Init Plan (aarch64)', cmd: './jbuild/jbuild build system --arch aarch64 --dry-run' },
  { id: 'base-plan-x86_64', label: 'Base System Plan (x86_64)', cmd: './jbuild/jbuild build base --arch x86_64 --dry-run' },
  { id: 'kernel-plan-aarch64', label: 'Kernel Plan (aarch64)', cmd: './jbuild/jbuild build kernel --arch aarch64 --dry-run' },
  { id: 'temp-plan-x86_64', label: 'Temp System Plan (x86_64)', cmd: './jbuild/jbuild temp-system plan --arch x86_64' },
  { id: 'temp-verify-x86_64', label: 'Temp System Gate Check', cmd: './jbuild/jbuild temp-system verify-env --arch x86_64' },
  { id: 'toolchain-plan-x86_64', label: 'Toolchain Plan (x86_64)', cmd: './jbuild/jbuild toolchain plan --arch x86_64' },
  { id: 'clean-dry-run', label: 'Clean Workspace Dry Run', cmd: './jbuild/jbuild clean --arch all --dry-run' },
  { id: 'check-host', label: 'LFS Host Check Script', cmd: './scripts/check-host.sh' },
  { id: 'doctor-text', label: 'JBuild Doctor Report', cmd: './jbuild/jbuild doctor' },
];

export function VerificationView() {
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [history, setHistory] = useState<CommandRunResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const runAction = async (actionId: string) => {
    setActiveAction(actionId);
    setError(null);
    try {
      const res = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: actionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Command failed');
      setHistory((prev) => [data, ...prev.slice(0, 5)]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setActiveAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Verification Console</h1>
        <p className="mt-1 text-sm text-slate-600">
          Execute allowlisted Phase 1–10 verification scripts directly inside <span className="font-mono text-slate-800">Jinux/</span>. Commands run with fixed arguments and no shell interpolation.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ACTIONS.map((item) => {
          const isRunning = activeAction === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={activeAction !== null}
              onClick={() => void runAction(item.id)}
              className="flex items-start justify-between gap-3 border border-slate-200 bg-white p-4 text-left transition-colors hover:border-blue-600 disabled:opacity-60"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">
                  {isRunning ? `Running ${item.label}...` : item.label}
                </div>
                <div className="mt-1 truncate font-mono text-xs text-slate-500">{item.cmd}</div>
              </div>
              <Play className={`mt-0.5 h-4 w-4 shrink-0 ${isRunning ? 'text-slate-400' : 'text-blue-700'}`} />
            </button>
          );
        })}
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {history.length === 0 ? (
        <div className="border border-slate-200 bg-white p-8 text-center">
          <div className="text-sm font-medium text-slate-800">No verification runs yet</div>
          <p className="mt-1 text-xs text-slate-500">
            Select one of the commands above to run Bash syntax checks, Python unit tests, or host probes.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((entry, idx) => (
            <div key={`${entry.action}-${idx}`} className="border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs">
                <span className="font-mono font-medium text-slate-900">{entry.command}</span>
                <span className="font-mono tabular-nums text-slate-600">
                  <span className={entry.exitCode === 0 ? 'font-semibold text-emerald-700' : 'font-semibold text-red-700'}>
                    exit {entry.exitCode}
                  </span>
                  {' · '}
                  {entry.durationMs} ms
                </span>
              </div>
              <pre className="max-h-[420px] overflow-auto bg-slate-950 p-4 font-mono text-xs leading-5 text-slate-100">
                {entry.stdout}
                {entry.stderr ? `\n${entry.stderr}` : ''}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
