import { spawn } from 'child_process';
import os from 'os';

export interface CodexExecOptions {
  prompt: string;
  model?: string;
  imagePaths?: string[];
  timeoutMs?: number;
}

export interface CodexExecResult {
  content: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
}

interface CodexJsonEvent {
  type?: string;
  item?: {
    type?: string;
    text?: string;
    content?: unknown;
  };
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    prompt_tokens?: number;
    completion_tokens?: number;
  };
  message?: {
    role?: string;
    content?: unknown;
  };
  text?: string;
  content?: unknown;
}

export function buildCodexExecArgs(options: CodexExecOptions): string[] {
  const args = [
    'exec',
    '--json',
    '--ephemeral',
    '--sandbox',
    'read-only',
    '--skip-git-repo-check',
    '-C',
    os.tmpdir(),
  ];

  const model = options.model?.trim();
  if (model) {
    args.push('-m', model);
  }

  for (const imagePath of options.imagePaths ?? []) {
    args.push('--image', imagePath);
  }

  args.push('-');
  return args;
}

export function parseCodexJsonl(output: string): CodexExecResult {
  let content = '';
  let inputTokens = 0;
  let outputTokens = 0;

  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    let event: CodexJsonEvent;
    try {
      event = JSON.parse(line) as CodexJsonEvent;
    } catch {
      continue;
    }

    const usage = event.usage;
    if (usage) {
      inputTokens = usage.input_tokens ?? usage.prompt_tokens ?? inputTokens;
      outputTokens = usage.output_tokens ?? usage.completion_tokens ?? outputTokens;
    }

    if (event.item?.type === 'agent_message') {
      const text = textFromContent(event.item.text ?? event.item.content);
      if (text) content = text;
      continue;
    }

    if (event.message?.role === 'assistant') {
      const text = textFromContent(event.message.content);
      if (text) content = text;
      continue;
    }

    if (
      event.type === 'agent_message' ||
      event.type === 'assistant_message' ||
      event.type === 'message'
    ) {
      const text = textFromContent(event.text ?? event.content);
      if (text) content = text;
    }
  }

  return {
    content,
    usage: { inputTokens, outputTokens },
  };
}

export class CodexCliClient {
  constructor(
    private readonly command = 'codex',
    private readonly defaultTimeoutMs = 180_000,
  ) {}

  async run(options: CodexExecOptions): Promise<CodexExecResult> {
    const args = buildCodexExecArgs(options);
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;

    return new Promise((resolve, reject) => {
      const child = spawn(this.command, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });

      let stdout = '';
      let stderr = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        child.kill();
        reject(new Error(`Codex CLI timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      child.stdout.setEncoding('utf-8');
      child.stderr.setEncoding('utf-8');
      child.stdout.on('data', (chunk) => {
        stdout += chunk;
      });
      child.stderr.on('data', (chunk) => {
        stderr += chunk;
      });
      child.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      });
      child.on('close', (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);

        if (code !== 0) {
          reject(
            new Error(
              `Codex CLI exited with code ${code ?? 'unknown'}${
                stderr ? `: ${stderr.trim()}` : ''
              }`,
            ),
          );
          return;
        }

        resolve(parseCodexJsonl(stdout));
      });

      child.stdin.end(options.prompt);
    });
  }
}

export async function getCodexCliStatus(): Promise<'available' | 'unavailable'> {
  return new Promise((resolve) => {
    const child = spawn('codex', ['--version'], {
      stdio: ['ignore', 'ignore', 'ignore'],
      windowsHide: true,
    });

    child.on('error', () => resolve('unavailable'));
    child.on('close', (code) => resolve(code === 0 ? 'available' : 'unavailable'));
  });
}

function textFromContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';

  return content
    .map((part) => {
      if (typeof part === 'string') return part;
      if (part && typeof part === 'object' && 'text' in part) {
        const text = (part as { text?: unknown }).text;
        return typeof text === 'string' ? text : '';
      }
      return '';
    })
    .filter(Boolean)
    .join('\n');
}
