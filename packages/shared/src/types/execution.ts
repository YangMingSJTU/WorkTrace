export type ExecutionStatus = 'idle' | 'running' | 'completed' | 'error' | 'stopped';

export interface ExecutionComputerAction {
  action: string;
  coordinate?: [number, number];
  start_coordinate?: [number, number];
  text?: string;
  direction?: 'up' | 'down' | 'left' | 'right';
  amount?: number;
}

export interface ExecutionAction {
  iteration: number;
  action: ExecutionComputerAction;
  command?: string;
  screenshot?: string;
  timestamp: string;
  claudeThinking?: string;
  stepIndex?: number;
  stepStatus?: 'starting' | 'completed' | 'failed';
  actualResult?: string;
  matchesExpected?: boolean;
}

export interface ExecutionRecord {
  id: string;
  projectId: string;
  status: ExecutionStatus;
  currentIteration: number;
  maxIterations: number;
  actions: ExecutionAction[];
  totalInputTokens: number;
  totalOutputTokens: number;
  model: string;
  error?: string;
  startedAt: string;
  completedAt?: string;
}

export interface ExecutionSummary {
  id: string;
  projectId: string;
  status: ExecutionStatus;
  actionCount: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  model: string;
  error?: string;
  startedAt: string;
  completedAt?: string;
}
