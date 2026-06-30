import { create } from 'zustand';
import type { UIAnalysisResult, StateDiff } from '@worktrace/shared';
import * as analysisApi from '../api/analysis';

interface AnalysisProgress {
  uiAnalysis: { completed: number; failed: number; total: number };
  stateDiffs: { completed: number; failed: number; total: number };
}

interface AnalysisState {
  analysisResults: Map<string, UIAnalysisResult>;
  diffs: StateDiff[];
  analysisStatus: string | null;
  progress: AnalysisProgress | null;
  loading: boolean;
  error: string | null;
  _pollTimer: ReturnType<typeof setInterval> | null;
  triggerAnalysis: (projectId: string) => Promise<void>;
  pollStatus: (projectId: string) => void;
  stopPolling: () => void;
  loadResults: (projectId: string, frameIds: string[]) => Promise<void>;
  loadDiffs: (projectId: string) => Promise<void>;
  clearError: () => void;
  reset: () => void;
}

export const useAnalysisStore = create<AnalysisState>((set, get) => ({
  analysisResults: new Map(),
  diffs: [],
  analysisStatus: null,
  progress: null,
  loading: false,
  error: null,
  _pollTimer: null,

  triggerAnalysis: async (projectId: string) => {
    set({ loading: true, error: null, analysisStatus: 'analyzing' });
    try {
      await analysisApi.triggerAnalysis(projectId);
      get().pollStatus(projectId);
    } catch (err: any) {
      set({ error: err.message, loading: false, analysisStatus: 'error' });
    }
  },

  pollStatus: (projectId: string) => {
    const { stopPolling } = get();
    stopPolling();

    const startTime = Date.now();
    const MAX_POLL_DURATION = 5 * 60 * 1000;

    const poll = async () => {
      if (Date.now() - startTime > MAX_POLL_DURATION) {
        get().stopPolling();
        set({ loading: false, error: 'Analysis timed out. Please try again.', analysisStatus: 'error' });
        return;
      }

      try {
        const { data } = await analysisApi.getAnalysisStatus(projectId);
        set({ analysisStatus: data.status, progress: data.progress });

        if (data.status === 'analyzed' || data.status === 'workflow_generated') {
          get().stopPolling();
          set({ loading: false });
        } else if (data.status === 'error') {
          get().stopPolling();
          set({ loading: false, error: data.error ?? 'Analysis failed' });
        }
      } catch (err: any) {
        get().stopPolling();
        set({ loading: false, error: err.message, analysisStatus: 'error' });
      }
    };

    poll();
    const timer = setInterval(poll, 2000);
    set({ _pollTimer: timer });
  },

  stopPolling: () => {
    const { _pollTimer } = get();
    if (_pollTimer) {
      clearInterval(_pollTimer);
      set({ _pollTimer: null });
    }
  },

  loadResults: async (projectId: string, frameIds: string[]) => {
    set({ loading: true, error: null });
    try {
      const results = new Map<string, UIAnalysisResult>();
      const responses = await Promise.all(
        frameIds.map((fid) => analysisApi.getFrameAnalysis(projectId, fid).catch(() => null)),
      );
      responses.forEach((res) => {
        if (res) results.set(res.data.frameId, res.data);
      });
      set({ analysisResults: results, loading: false });
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadDiffs: async (projectId: string) => {
    set({ loading: true, error: null });
    try {
      const { data } = await analysisApi.getDiffs(projectId);
      set({ diffs: data, loading: false });
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  clearError: () => {
    set({ error: null });
  },

  reset: () => {
    get().stopPolling();
    set({
      analysisResults: new Map(),
      diffs: [],
      analysisStatus: null,
      progress: null,
      loading: false,
      error: null,
    });
  },
}));
