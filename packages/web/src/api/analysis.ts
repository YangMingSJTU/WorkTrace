import type { UIAnalysisResult, StateDiff } from '@worktrace/shared';
import client from './client';

export function triggerAnalysis(projectId: string) {
  return client.post<{ status: string }>(`/projects/${projectId}/analyze`);
}

export function getAnalysisStatus(projectId: string) {
  return client.get<{
    status: string;
    progress: {
      uiAnalysis: { completed: number; failed: number; total: number };
      stateDiffs: { completed: number; failed: number; total: number };
    };
    error?: string;
  }>(`/projects/${projectId}/analysis/status`);
}

export function getFrameAnalysis(projectId: string, frameId: string) {
  return client.get<UIAnalysisResult>(`/projects/${projectId}/frames/${frameId}/analysis`);
}

export function getDiffs(projectId: string) {
  return client.get<StateDiff[]>(`/projects/${projectId}/diffs`);
}
