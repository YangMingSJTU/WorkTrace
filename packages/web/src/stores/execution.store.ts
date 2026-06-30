import { create } from 'zustand';
import * as executionApi from '../api/execution';
import type { ExecutionSummary, ExecutionRecord } from '@worktrace/shared';

export interface ExecutionAction {
  iteration: number;
  toolUseId?: string;
  action: {
    action: string;
    coordinate?: [number, number];
    text?: string;
    [key: string]: unknown;
  };
  command?: string;
  screenshot?: string;
  timestamp: string;
  claudeThinking?: string;
}

export interface ExecutionProgress {
  executionId?: string;
  status: 'idle' | 'running' | 'completed' | 'error' | 'stopped';
  projectId: string;
  currentIteration: number;
  maxIterations: number;
  actions: ExecutionAction[];
  totalActions: number;
  error?: string;
  startedAt?: string;
  completedAt?: string;
}

interface ExecutionState {
  progress: ExecutionProgress | null;
  polling: boolean;
  _intervalId: ReturnType<typeof setInterval> | null;
  history: ExecutionSummary[];
  historyLoading: boolean;
  selectedRun: ExecutionRecord | null;
  startExecution: (projectId: string, mode?: 'real' | 'virtual') => Promise<void>;
  pollStatus: (projectId: string) => void;
  stopExecution: (projectId: string) => Promise<void>;
  clearProgress: () => void;
  stopPolling: () => void;
  fetchHistory: (projectId: string) => Promise<void>;
  fetchExecution: (projectId: string, executionId: string) => Promise<void>;
  clearSelectedRun: () => void;
}

export const useExecutionStore = create<ExecutionState>((set, get) => ({
  progress: null,
  polling: false,
  _intervalId: null,
  history: [],
  historyLoading: false,
  selectedRun: null,

  startExecution: async (projectId: string, mode?: 'real' | 'virtual') => {
    try {
      await executionApi.startExecution(projectId, mode);
      set({ progress: { status: 'running', projectId, currentIteration: 0, maxIterations: 0, actions: [], totalActions: 0 } });
      get().pollStatus(projectId);
    } catch (err: any) {
      set({
        progress: {
          status: 'error',
          projectId,
          currentIteration: 0,
          maxIterations: 0,
          actions: [],
          totalActions: 0,
          error: err.message,
        },
      });
    }
  },

  pollStatus: (projectId: string) => {
    const state = get();
    // Clear any existing interval before starting a new one
    if (state._intervalId) {
      clearInterval(state._intervalId);
    }

    const intervalId = setInterval(async () => {
      try {
        const { data } = await executionApi.getExecutionStatus(projectId);
        set({ progress: data as ExecutionProgress });

        const status = (data as ExecutionProgress).status;
        if (status === 'completed' || status === 'error' || status === 'stopped') {
          get().stopPolling();
        }
      } catch {
        // On network error, keep polling – the server might recover
      }
    }, 2000);

    set({ polling: true, _intervalId: intervalId });
  },

  stopExecution: async (projectId: string) => {
    try {
      await executionApi.stopExecution(projectId);
    } catch {
      // ignore – polling will pick up the new status
    }
  },

  clearProgress: () => {
    get().stopPolling();
    set({ progress: null });
  },

  stopPolling: () => {
    const { _intervalId } = get();
    if (_intervalId) {
      clearInterval(_intervalId);
    }
    set({ polling: false, _intervalId: null });
  },

  fetchHistory: async (projectId: string) => {
    set({ historyLoading: true });
    try {
      const { data } = await executionApi.listExecutions(projectId);
      set({ history: data as ExecutionSummary[], historyLoading: false });
    } catch {
      set({ historyLoading: false });
    }
  },

  fetchExecution: async (projectId: string, executionId: string) => {
    try {
      const { data } = await executionApi.getExecution(projectId, executionId);
      set({ selectedRun: data as ExecutionRecord });
    } catch {
      set({ selectedRun: null });
    }
  },

  clearSelectedRun: () => {
    set({ selectedRun: null });
  },
}));
