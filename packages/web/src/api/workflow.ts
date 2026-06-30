import type { Workflow, WorkflowStep } from '@worktrace/shared';
import client from './client';

export function generateWorkflow(projectId: string) {
  return client.post(`/projects/${projectId}/workflow/generate`);
}

export function getGenerationStatus(projectId: string) {
  return client.get(`/projects/${projectId}/workflow/generation-status`);
}

export function submitAnswer(projectId: string, answer: string) {
  return client.post(`/projects/${projectId}/workflow/answer`, { answer });
}

export function getWorkflow(projectId: string) {
  return client.get<Workflow>(`/projects/${projectId}/workflow`);
}

export function updateStep(projectId: string, stepId: string, data: Partial<WorkflowStep>) {
  return client.patch<Workflow>(`/projects/${projectId}/workflow/steps/${stepId}`, data);
}

export function deleteStep(projectId: string, stepId: string) {
  return client.delete<Workflow>(`/projects/${projectId}/workflow/steps/${stepId}`);
}

export function addStep(projectId: string, data: {
  action: string;
  target: { elementType: string; label: string; location?: string };
  description: string;
  afterIndex?: number;
  value?: string;
  expectedResult?: string;
}) {
  return client.post<Workflow>(`/projects/${projectId}/workflow/steps`, data);
}

export function reorderSteps(projectId: string, stepIds: string[]) {
  return client.put<Workflow>(`/projects/${projectId}/workflow/steps/reorder`, { stepIds });
}

export function regenerateStep(projectId: string, stepId: string) {
  return client.post<Workflow>(`/projects/${projectId}/workflow/steps/${stepId}/regenerate`);
}

export function evaluateWorkflow(projectId: string, executionId: string) {
  return client.post(`/projects/${projectId}/workflow/evaluate`, { executionId });
}

export function applyImprovements(projectId: string, evaluation: unknown, stepIndices: number[]) {
  return client.post(`/projects/${projectId}/workflow/apply-improvements`, { evaluation, stepIndices });
}
