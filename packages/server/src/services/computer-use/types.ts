// ── Low-level action types (used by action-executor) ─────────────────

export interface ComputerAction {
  action: 'screenshot' | 'click' | 'double_click' | 'triple_click'
    | 'right_click' | 'middle_click' | 'type' | 'key'
    | 'mouse_move' | 'left_click_drag' | 'cursor_position' | 'scroll'
    | 'done';
  coordinate?: [number, number];
  start_coordinate?: [number, number];
  text?: string;
  direction?: 'up' | 'down' | 'left' | 'right';
  amount?: number;
  thinking?: string;
}

// ── Execution tracking types (frontend-facing) ──────────────────────

export interface ExecutionAction {
  iteration: number;
  action: ComputerAction;
  command?: string;
  screenshot?: string;
  timestamp: string;
  claudeThinking?: string;
  stepIndex?: number;
  stepStatus?: 'starting' | 'completed' | 'failed';
  actualResult?: string;
  matchesExpected?: boolean;
}

export interface ExecutionProgress {
  id: string;
  status: 'idle' | 'running' | 'completed' | 'error' | 'stopped';
  projectId: string;
  currentIteration: number;
  maxIterations: number;
  actions: ExecutionAction[];
  totalInputTokens: number;
  totalOutputTokens: number;
  model: string;
  error?: string;
  startedAt?: string;
  completedAt?: string;
}

// ── Codex CLI JSONL event types ─────────────────────────────────────

export interface CodexEvent {
  type: string;
  thread_id?: string;
  item?: CodexEventItem;
  usage?: { input_tokens: number; output_tokens: number };
  message?: string;
  error?: { message: string };
}

export interface CodexEventItem {
  id: string;
  type: 'agent_message' | 'command_execution' | 'error' | string;
  text?: string;
  command?: string;
  aggregated_output?: string;
  exit_code?: number | null;
  status?: string;
  message?: string;
}
