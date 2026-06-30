import { create } from 'zustand';
import * as analyticsApi from '../api/analytics';
import type { ExecutionSummary } from '@worktrace/shared';

interface AnalyticsState {
  executions: ExecutionSummary[];
  loading: boolean;
  fetchAll: () => Promise<void>;
}

export const useAnalyticsStore = create<AnalyticsState>((set) => ({
  executions: [],
  loading: false,

  fetchAll: async () => {
    set({ loading: true });
    try {
      const { data } = await analyticsApi.listAllExecutions();
      set({ executions: data as ExecutionSummary[], loading: false });
    } catch {
      set({ loading: false });
    }
  },
}));
