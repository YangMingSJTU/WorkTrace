import client from './client';

export function startExecution(projectId: string, mode: 'real' | 'virtual' = 'real') {
  return client.post(`/projects/${projectId}/execute`, { mode });
}

export function getExecutionStatus(projectId: string) {
  return client.get(`/projects/${projectId}/execution/status`);
}

export function stopExecution(projectId: string) {
  return client.post(`/projects/${projectId}/execution/stop`);
}

export function listExecutions(projectId: string) {
  return client.get(`/projects/${projectId}/executions`);
}

export function getExecution(projectId: string, executionId: string) {
  return client.get(`/projects/${projectId}/executions/${executionId}`);
}
