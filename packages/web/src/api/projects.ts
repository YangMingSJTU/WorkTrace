import type { Project } from '@worktrace/shared';
import client from './client';

export function createProject(data: { name: string; globalGoal: string }) {
  return client.post<Project>('/projects', data);
}

export function listProjects() {
  return client.get<Project[]>('/projects');
}

export function getProject(id: string) {
  return client.get<Project>(`/projects/${id}`);
}

export function updateProject(id: string, data: Partial<Pick<Project, 'name' | 'globalGoal' | 'settings'>>) {
  return client.patch<Project>(`/projects/${id}`, data);
}

export function deleteProject(id: string) {
  return client.delete(`/projects/${id}`);
}
