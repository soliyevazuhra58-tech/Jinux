import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_ROOT = __dirname;
const JINUX_ROOT = path.resolve(WORKSPACE_ROOT, 'Jinux');
const PORT = Number(process.env.PORT || 3000);
const MAX_FILE_BYTES = 512 * 1024;
const SKIP_ENTRIES = new Set(['__pycache__', '.git', 'node_modules']);

interface TreeNode {
  name: string;
  path: string;
  type: 'dir' | 'file';
  size?: number;
  executable?: boolean;
  children?: TreeNode[];
}

function assertInsideJinux(relativePath: string): string {
  if (!relativePath || typeof relativePath !== 'string' || relativePath.includes('\0')) {
    throw new Error('Invalid file path');
  }
  const normalized = path.posix.normalize(relativePath.replaceAll('\\', '/')).replace(/^\/+/, '');
  if (!normalized || normalized === '.' || normalized.startsWith('..') || normalized.includes('/../')) {
    throw new Error('Path traversal is not permitted');
  }
  const resolved = path.resolve(JINUX_ROOT, normalized);
  const realRoot = fs.realpathSync(JINUX_ROOT);
  const realTarget = fs.realpathSync(resolved);
  if (realTarget !== realRoot && !realTarget.startsWith(realRoot + path.sep)) {
    throw new Error('Path escapes Jinux repository root');
  }
  return realTarget;
}

function buildTree(dir: string, relBase = ''): TreeNode[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const sorted = entries
    .filter((entry) => !SKIP_ENTRIES.has(entry.name))
    .sort((a, b) => {
      if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  const nodes: TreeNode[] = [];
  for (const entry of sorted) {
    const fullPath = path.join(dir, entry.name);
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      nodes.push({
        name: entry.name,
        path: relPath,
        type: 'dir',
        children: buildTree(fullPath, relPath),
      });
    } else if (entry.isFile()) {
      const stat = fs.statSync(fullPath);
      nodes.push({
        name: entry.name,
        path: relPath,
        type: 'file',
        size: stat.size,
        executable: (stat.mode & 0o111) !== 0,
      });
    }
  }
  return nodes;
}

function countStats(nodes: TreeNode[]): { files: number; dirs: number; executableScripts: number } {
  let files = 0;
  let dirs = 0;
  let executableScripts = 0;
  for (const node of nodes) {
    if (node.type === 'dir') {
      dirs += 1;
      const sub = countStats(node.children || []);
      files += sub.files;
      dirs += sub.dirs;
      executableScripts += sub.executableScripts;
    } else {
      files += 1;
      if (node.executable) executableScripts += 1;
    }
  }
  return { files, dirs, executableScripts };
}

function runFixedCommand(
  cmd: string,
  args: string[],
  timeoutMs = 15000
): Promise<{ stdout: string; stderr: string; exitCode: number; durationMs: number }> {
  const started = Date.now();
  return new Promise((resolve) => {
    execFile(
      cmd,
      args,
      {
        cwd: JINUX_ROOT,
        timeout: timeoutMs,
        maxBuffer: 2 * 1024 * 1024,
        env: {
          ...process.env,
          LC_ALL: 'C',
          PYTHONDONTWRITEBYTECODE: '1',
        },
      },
      (error, stdout, stderr) => {
        const durationMs = Date.now() - started;
        if (!error) {
          resolve({ stdout, stderr, exitCode: 0, durationMs });
          return;
        }
        const rawCode = (error as { code?: number | string }).code;
        const exitCode = typeof rawCode === 'number' ? rawCode : 1;
        resolve({ stdout: stdout || '', stderr: stderr || error.message, exitCode, durationMs });
      }
    );
  });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/tree', (_req: Request, res: Response) => {
    try {
      const tree = buildTree(JINUX_ROOT);
      const stats = countStats(tree);
      const version = fs.readFileSync(path.join(JINUX_ROOT, 'VERSION'), 'utf-8').trim();
      res.json({ name: 'Jinux', version, phase: 10, stats, tree });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/release', async (_req: Request, res: Response) => {
    const result = await runFixedCommand(
      path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
      ['test', '--json']
    );
    if (!result.stdout.trim()) {
      res.status(500).json({ error: result.stderr || 'Failed to build release report' });
      return;
    }
    try {
      res.json(JSON.parse(result.stdout));
    } catch {
      res.status(500).json({ error: 'Malformed JSON from jbuild test --json' });
    }
  });

  app.get('/api/images', async (req: Request, res: Response) => {
    const rawArch = typeof req.query.arch === 'string' ? req.query.arch : 'x86_64';
    if (rawArch !== 'x86_64' && rawArch !== 'aarch64') {
      res.status(400).json({ error: 'arch must be x86_64 or aarch64' });
      return;
    }
    const result = await runFixedCommand(
      path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
      ['image', '--arch', rawArch, '--json']
    );
    if (result.exitCode !== 0) {
      res.status(500).json({ error: result.stderr || 'Failed to build image plan' });
      return;
    }
    try {
      res.json(JSON.parse(result.stdout));
    } catch {
      res.status(500).json({ error: 'Malformed JSON from jbuild image' });
    }
  });

  app.get('/api/ecosystem', async (_req: Request, res: Response) => {
    const result = await runFixedCommand(
      path.join(JINUX_ROOT, 'packages', 'validate_recipes.py'),
      ['--json']
    );
    if (result.exitCode !== 0) {
      res.status(500).json({ error: result.stderr || 'Failed to validate package catalog' });
      return;
    }
    try {
      res.json(JSON.parse(result.stdout));
    } catch {
      res.status(500).json({ error: 'Malformed JSON from validate_recipes.py' });
    }
  });

  app.get('/api/utilities', (_req: Request, res: Response) => {
    try {
      const utilities = [
        { name: 'jinfo', path: 'utilities/bin/jinfo', example: 'jinfo --json', summary: 'System identity, kernel, arch, CPU, RAM, disk, and uptime summary.' },
        { name: 'jsetup', path: 'utilities/bin/jsetup', example: 'jsetup --hostname jinux-01 --timezone UTC', summary: 'Hostname, timezone, locale, and keymap configurator (dry-run default).' },
        { name: 'jservice', path: 'utilities/bin/jservice', example: 'jservice status sshd', summary: 'systemd service wrapper with strict unit-name validation.' },
        { name: 'jupdate', path: 'utilities/bin/jupdate', example: 'jupdate check --arch x86_64', summary: 'System and repository update wrapper delegating to JPM.' },
        { name: 'jdoctor', path: 'utilities/bin/jdoctor', example: 'jdoctor --full --json', summary: 'System health, toolchain, SSH hardening, and JPM keyring checks.' },
        { name: 'jlogs', path: 'utilities/bin/jlogs', example: 'jlogs --boot --lines 50', summary: 'journalctl boot and unit log viewer with strict arg validation.' },
        { name: 'jusers', path: 'utilities/bin/jusers', example: 'jusers audit --root /', summary: 'User/group inspection, UID-0 & shadow-mode audit, guarded mutations.' },
        { name: 'jnetwork', path: 'utilities/bin/jnetwork', example: 'jnetwork check-config --root /', summary: 'iproute2, nftables, DNS, and network config inspection.' },
      ].map((u) => ({
        ...u,
        exists: fs.existsSync(path.join(JINUX_ROOT, u.path)),
      }));
      res.json({
        phase: 7,
        version: '0.1.0-alpha',
        shared_lib: 'utilities/lib/common.py',
        shared_lib_exists: fs.existsSync(path.join(JINUX_ROOT, 'utilities/lib/common.py')),
        utilities,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/jpm', (_req: Request, res: Response) => {
    try {
      const modules = [
        { name: 'jpm/jpm', role: 'Executable CLI wrapper' },
        { name: 'jpm/src/cli.py', role: 'Argument parser & command dispatcher (16 subcommands)' },
        { name: 'jpm/src/engine.py', role: 'Transactional install, upgrade, remove, rollback & repo sync' },
        { name: 'jpm/src/archive.py', role: 'Deterministic .jpk builder & hardened unpacker' },
        { name: 'jpm/src/crypto.py', role: 'OpenSSL Ed25519 keygen, signing & verification' },
        { name: 'jpm/src/database.py', role: 'SQLite package DB, file ownership & transaction log' },
        { name: 'jpm/src/resolver.py', role: 'Topological dependency solver, cycle & conflict checks' },
        { name: 'jpm/src/version.py', role: 'Version comparator & dependency spec parser' },
        { name: 'jpm/src/manifest.py', role: '.jpk v1 manifest schema & traversal validator' },
        { name: 'jpm/src/errors.py', role: 'Typed JPM security/transaction exceptions' },
      ].map((mod) => ({
        ...mod,
        exists: fs.existsSync(path.join(JINUX_ROOT, mod.name)),
      }));
      const specs = [
        'jpm/specs/example-manifest.json',
        'jpm/specs/repository.schema.json',
        'docs/packages/jpm-architecture.md',
        'docs/development/phase6-jpm.md',
      ].map((p) => ({
        path: p,
        exists: fs.existsSync(path.join(JINUX_ROOT, p)),
      }));
      const commands = [
        { cmd: 'jpm init', desc: 'Initialize JPM dirs and SQLite package database' },
        { cmd: 'jpm status', desc: 'Inspect DB counts, trusted keyring, and target arch' },
        { cmd: 'jpm keygen', desc: 'Generate OpenSSL Ed25519 signing keypair' },
        { cmd: 'jpm build', desc: 'Build deterministic signed .jpk package archive' },
        { cmd: 'jpm verify', desc: 'Check SHA-256, Ed25519 sig, arch, and payload hashes' },
        { cmd: 'jpm repo-index', desc: 'Generate signed repository.json index' },
        { cmd: 'jpm update', desc: 'Sync and signature-verify local repository index' },
        { cmd: 'jpm upgrade', desc: 'Upgrade installed packages from synced repos' },
        { cmd: 'jpm install', desc: 'Install package with dependency resolution & rollback' },
        { cmd: 'jpm remove', desc: 'Remove package (blocks if reverse deps exist)' },
        { cmd: 'jpm search / info / list', desc: 'Query synced repositories and installed DB' },
        { cmd: 'jpm history / rollback / clean', desc: 'Audit transactions, roll back snapshots, clean cache' },
      ];
      res.json({
        phase: 6,
        version: '0.1.0-alpha',
        package_format: '.jpk v1 (tar.gz: manifest.json + manifest.sig + data.tar.gz)',
        signature_scheme: 'Ed25519 (OpenSSL rawin)',
        database: 'SQLite (packages, files, deps, conflicts, repos, txns)',
        modules,
        specs,
        commands,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/system-init', async (req: Request, res: Response) => {
    const rawArch = typeof req.query.arch === 'string' ? req.query.arch : 'x86_64';
    if (rawArch !== 'x86_64' && rawArch !== 'aarch64') {
      res.status(400).json({ error: 'arch must be x86_64 or aarch64' });
      return;
    }
    const result = await runFixedCommand(
      path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
      ['build', 'system', '--arch', rawArch, '--json']
    );
    if (result.exitCode !== 0) {
      res.status(500).json({ error: result.stderr || 'Failed to build system-init plan' });
      return;
    }
    try {
      res.json(JSON.parse(result.stdout));
    } catch {
      res.status(500).json({ error: 'Malformed JSON from jbuild build system' });
    }
  });

  app.get('/api/base-system', async (req: Request, res: Response) => {
    const rawArch = typeof req.query.arch === 'string' ? req.query.arch : 'x86_64';
    const rawTarget = typeof req.query.target === 'string' ? req.query.target : 'base';
    if (rawArch !== 'x86_64' && rawArch !== 'aarch64') {
      res.status(400).json({ error: 'arch must be x86_64 or aarch64' });
      return;
    }
    if (rawTarget !== 'base' && rawTarget !== 'kernel') {
      res.status(400).json({ error: 'target must be base or kernel' });
      return;
    }
    const result = await runFixedCommand(
      path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
      ['build', rawTarget, '--arch', rawArch, '--json']
    );
    if (result.exitCode !== 0) {
      res.status(500).json({ error: result.stderr || 'Failed to build base-system plan' });
      return;
    }
    try {
      res.json(JSON.parse(result.stdout));
    } catch {
      res.status(500).json({ error: 'Malformed JSON from jbuild build' });
    }
  });

  app.get('/api/temp-system', async (req: Request, res: Response) => {
    const rawArch = typeof req.query.arch === 'string' ? req.query.arch : 'x86_64';
    if (rawArch !== 'x86_64' && rawArch !== 'aarch64') {
      res.status(400).json({ error: 'arch must be x86_64 or aarch64' });
      return;
    }
    const result = await runFixedCommand(
      path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
      ['temp-system', 'plan', '--arch', rawArch, '--json']
    );
    if (result.exitCode !== 0) {
      res.status(500).json({ error: result.stderr || 'Failed to build temp-system plan' });
      return;
    }
    try {
      res.json(JSON.parse(result.stdout));
    } catch {
      res.status(500).json({ error: 'Malformed JSON from jbuild temp-system plan' });
    }
  });

  app.get('/api/toolchain', async (req: Request, res: Response) => {
    const rawArch = typeof req.query.arch === 'string' ? req.query.arch : 'x86_64';
    if (rawArch !== 'x86_64' && rawArch !== 'aarch64') {
      res.status(400).json({ error: 'arch must be x86_64 or aarch64' });
      return;
    }
    const result = await runFixedCommand(
      path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
      ['toolchain', 'plan', '--arch', rawArch, '--json']
    );
    if (result.exitCode !== 0) {
      res.status(500).json({ error: result.stderr || 'Failed to build toolchain plan' });
      return;
    }
    try {
      res.json(JSON.parse(result.stdout));
    } catch {
      res.status(500).json({ error: 'Malformed JSON from jbuild toolchain plan' });
    }
  });

  app.get('/api/file', (req: Request, res: Response) => {
    try {
      const requested = typeof req.query.path === 'string' ? req.query.path : '';
      const targetPath = assertInsideJinux(requested);
      const stat = fs.statSync(targetPath);
      if (!stat.isFile()) {
        res.status(400).json({ error: 'Requested path is not a file' });
        return;
      }
      if (stat.size > MAX_FILE_BYTES) {
        res.status(413).json({ error: 'File exceeds preview size limit' });
        return;
      }
      const content = fs.readFileSync(targetPath, 'utf-8');
      res.json({
        path: requested,
        size: stat.size,
        executable: (stat.mode & 0o111) !== 0,
        content,
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/doctor', async (_req: Request, res: Response) => {
    const result = await runFixedCommand(path.join(JINUX_ROOT, 'jbuild', 'jbuild'), ['doctor', '--json']);
    if (result.exitCode !== 0) {
      res.status(500).json({ error: result.stderr || 'Failed to run jbuild doctor' });
      return;
    }
    try {
      const parsed = JSON.parse(result.stdout);
      res.json({ ...parsed, durationMs: result.durationMs });
    } catch {
      res.status(500).json({ error: 'Malformed JSON from jbuild doctor' });
    }
  });

  app.post('/api/run', async (req: Request, res: Response) => {
    const action = typeof req.body?.action === 'string' ? req.body.action : '';
    const allowlist: Record<string, { label: string; cmd: string; args: string[] }> = {
      status: {
        label: './jbuild/jbuild status',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['status'],
      },
      'doctor-text': {
        label: './jbuild/jbuild doctor',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['doctor'],
      },
      'check-host': {
        label: './scripts/check-host.sh',
        cmd: path.join(JINUX_ROOT, 'scripts', 'check-host.sh'),
        args: [],
      },
      'init-dry-run': {
        label: './jbuild/jbuild init --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['init', '--dry-run'],
      },
      'configure-x86_64': {
        label: './jbuild/jbuild configure --arch x86_64 --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['configure', '--arch', 'x86_64', '--dry-run'],
      },
      'configure-aarch64': {
        label: './jbuild/jbuild configure --arch aarch64 --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['configure', '--arch', 'aarch64', '--dry-run'],
      },
      'toolchain-plan-x86_64': {
        label: './jbuild/jbuild toolchain plan --arch x86_64',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['toolchain', 'plan', '--arch', 'x86_64'],
      },
      'toolchain-plan-aarch64': {
        label: './jbuild/jbuild toolchain plan --arch aarch64',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['toolchain', 'plan', '--arch', 'aarch64'],
      },
      'toolchain-verify-x86_64': {
        label: './jbuild/jbuild toolchain verify-env --arch x86_64',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['toolchain', 'verify-env', '--arch', 'x86_64'],
      },
      'temp-plan-x86_64': {
        label: './jbuild/jbuild temp-system plan --arch x86_64',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['temp-system', 'plan', '--arch', 'x86_64'],
      },
      'temp-plan-aarch64': {
        label: './jbuild/jbuild temp-system plan --arch aarch64',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['temp-system', 'plan', '--arch', 'aarch64'],
      },
      'temp-verify-x86_64': {
        label: './jbuild/jbuild temp-system verify-env --arch x86_64',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['temp-system', 'verify-env', '--arch', 'x86_64'],
      },
      'base-plan-x86_64': {
        label: './jbuild/jbuild build base --arch x86_64 --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['build', 'base', '--arch', 'x86_64', '--dry-run'],
      },
      'kernel-plan-aarch64': {
        label: './jbuild/jbuild build kernel --arch aarch64 --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['build', 'kernel', '--arch', 'aarch64', '--dry-run'],
      },
      'system-plan-x86_64': {
        label: './jbuild/jbuild build system --arch x86_64 --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['build', 'system', '--arch', 'x86_64', '--dry-run'],
      },
      'system-plan-aarch64': {
        label: './jbuild/jbuild build system --arch aarch64 --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['build', 'system', '--arch', 'aarch64', '--dry-run'],
      },
      'jpm-help': {
        label: './jpm/jpm --help',
        cmd: path.join(JINUX_ROOT, 'jpm', 'jpm'),
        args: ['--help'],
      },
      jinfo: {
        label: './utilities/bin/jinfo',
        cmd: path.join(JINUX_ROOT, 'utilities', 'bin', 'jinfo'),
        args: [],
      },
      'jdoctor-full': {
        label: './utilities/bin/jdoctor --full',
        cmd: path.join(JINUX_ROOT, 'utilities', 'bin', 'jdoctor'),
        args: ['--full'],
      },
      'image-plan-x86_64': {
        label: './jbuild/jbuild image --arch x86_64 --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['image', '--arch', 'x86_64', '--dry-run'],
      },
      'image-plan-aarch64': {
        label: './jbuild/jbuild image --arch aarch64 --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['image', '--arch', 'aarch64', '--dry-run'],
      },
      'security-audit': {
        label: './tests/security-audit.py',
        cmd: 'python3',
        args: [path.join(JINUX_ROOT, 'tests', 'security-audit.py')],
      },
      'qemu-plan-x86_64': {
        label: './tests/qemu-boot-test.sh --arch x86_64',
        cmd: path.join(JINUX_ROOT, 'tests', 'qemu-boot-test.sh'),
        args: ['--arch', 'x86_64'],
      },
      'qemu-plan-aarch64': {
        label: './tests/qemu-boot-test.sh --arch aarch64',
        cmd: path.join(JINUX_ROOT, 'tests', 'qemu-boot-test.sh'),
        args: ['--arch', 'aarch64'],
      },
      'release-manifest': {
        label: './scripts/release-manifest.py --summary',
        cmd: 'python3',
        args: [path.join(JINUX_ROOT, 'scripts', 'release-manifest.py'), '--summary'],
      },
      'validate-recipes': {
        label: './packages/validate_recipes.py',
        cmd: path.join(JINUX_ROOT, 'packages', 'validate_recipes.py'),
        args: [],
      },
      'clean-dry-run': {
        label: './jbuild/jbuild clean --arch all --dry-run',
        cmd: path.join(JINUX_ROOT, 'jbuild', 'jbuild'),
        args: ['clean', '--arch', 'all', '--dry-run'],
      },
      tests: {
        label: './tests/run_tests.sh',
        cmd: path.join(JINUX_ROOT, 'tests', 'run_tests.sh'),
        args: [],
      },
    };

    const entry = allowlist[action];
    if (!entry) {
      res.status(400).json({ error: `Unsupported action: ${action}` });
      return;
    }

    const result = await runFixedCommand(entry.cmd, entry.args, 20000);
    res.json({ action, command: entry.label, ...result });
  });

  app.get('/api/download', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/gzip');
    res.setHeader('Content-Disposition', 'attachment; filename="Jinux-0.1.0-alpha-phase10.tar.gz"');
    const tar = spawn('tar', [
      '-czf',
      '-',
      '--exclude=__pycache__',
      '--exclude=*.pyc',
      '-C',
      WORKSPACE_ROOT,
      'Jinux',
    ]);
    tar.stdout.pipe(res);
    tar.stderr.on('data', () => {
      // suppress tar stderr on response stream
    });
    tar.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Unable to create tarball archive' });
      }
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(WORKSPACE_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jinux Workbench listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start Jinux Workbench server:', err);
  process.exit(1);
});
