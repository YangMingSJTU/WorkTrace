import { spawn, execFile } from 'child_process';
import type { ChildProcess } from 'child_process';
import { createInterface } from 'readline';
import { promisify } from 'util';
import os from 'os';
import type { CodexEvent } from './types.js';

const execAsync = promisify(execFile);

const DEFAULT_MODEL = 'gpt-5.4';
const SERVICE_TIER = 'fast';

export interface CodexClientOptions {
  prompt: string;
  model?: string;
  signal?: AbortSignal;
  onEvent: (event: CodexEvent) => void;
  onError: (error: string) => void;
  onClose: (code: number | null) => void;
}

/**
 * Check whether the Codex CLI is installed and reachable.
 */
export async function isCodexAvailable(): Promise<boolean> {
  try {
    await execAsync('codex', ['--version'], { shell: true });
    return true;
  } catch {
    return false;
  }
}

/**
 * Spawn a `codex exec --json` process and stream parsed JSONL events
 * back to the caller via callbacks. Returns the child process handle
 * so the caller can kill it for abort/stop.
 */
export function spawnCodexExec(opts: CodexClientOptions): ChildProcess {
  const model = opts.model ?? DEFAULT_MODEL;

  const args = [
    'exec',
    '--json',
    '--skip-git-repo-check',
    '--ephemeral',
    '--full-auto',
    '-C', os.tmpdir(),
    '-c', `service_tier="${SERVICE_TIER}"`,
    '-m', model,
    '-',
  ];

  const child = spawn('codex', args, {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    shell: true,
  });

  // Send prompt via stdin then close it
  child.stdin!.write(opts.prompt);
  child.stdin!.end();

  // Abort signal → kill child
  if (opts.signal) {
    const onAbort = () => {
      if (!child.killed) child.kill();
    };
    opts.signal.addEventListener('abort', onAbort, { once: true });
    child.on('close', () => opts.signal!.removeEventListener('abort', onAbort));
  }

  // Parse stdout as JSONL
  const rl = createInterface({ input: child.stdout! });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const event = JSON.parse(trimmed) as CodexEvent;
      opts.onEvent(event);
    } catch {
      // non-JSON line from codex (e.g. log warnings) — ignore
    }
  });

  // Collect stderr for error reporting
  let stderrBuf = '';
  child.stderr?.on('data', (chunk: Buffer) => {
    stderrBuf += chunk.toString();
  });

  child.on('close', (code) => {
    rl.close();
    if (code !== 0 && stderrBuf.trim()) {
      opts.onError(stderrBuf.trim());
    }
    opts.onClose(code);
  });

  return child;
}
