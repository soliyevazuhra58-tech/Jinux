export type ViewId =
  | 'overview'
  | 'toolchain'
  | 'temp-system'
  | 'base-system'
  | 'system-init'
  | 'jpm'
  | 'utilities'
  | 'ecosystem'
  | 'images'
  | 'release'
  | 'repository'
  | 'diagnostics'
  | 'targets'
  | 'verification'
  | 'guides';

export interface TreeNode {
  name: string;
  path: string;
  type: 'dir' | 'file';
  size?: number;
  executable?: boolean;
  children?: TreeNode[];
}

export interface TreeResponse {
  name: string;
  version: string;
  phase: number;
  stats: {
    files: number;
    dirs: number;
    executableScripts: number;
  };
  tree: TreeNode[];
}

export interface FileResponse {
  path: string;
  size: number;
  executable: boolean;
  content: string;
}

export interface HostTool {
  command: string;
  requirement: string;
  required: boolean;
  found: boolean;
  path: string | null;
  version: string | null;
}

export interface DoctorReport {
  host: {
    system: string;
    release: string;
    machine: string;
    python_version: string;
    os_name: string;
    is_termux: boolean;
    is_root: boolean;
    euid: number;
    cpu_count: number;
    ram_total_gb: number | null;
    disk_free_gb: number;
    disk_total_gb: number;
    bin_sh: {
      exists: boolean;
      target: string | null;
      is_bash: boolean;
    };
  };
  tools: HostTool[];
  summary: {
    required_total: number;
    required_found: number;
    optional_total: number;
    optional_found: number;
    missing_required: string[];
    missing_optional: string[];
    ready_for_phase2: boolean;
  };
  warnings: string[];
  durationMs?: number;
}

export interface CommandRunResult {
  action: string;
  command: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
}
