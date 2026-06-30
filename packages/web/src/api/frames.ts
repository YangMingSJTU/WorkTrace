import type { Frame } from '@worktrace/shared';
import client from './client';

export function uploadFrames(projectId: string, formData: FormData) {
  return client.post<Frame[]>(`/projects/${projectId}/frames`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

export function listFrames(projectId: string) {
  return client.get<Frame[]>(`/projects/${projectId}/frames`);
}

export function updateFrame(projectId: string, frameId: string, data: { description?: string }) {
  return client.patch<Frame>(`/projects/${projectId}/frames/${frameId}`, data);
}

export function deleteFrame(projectId: string, frameId: string) {
  return client.delete(`/projects/${projectId}/frames/${frameId}`);
}

export function reorderFrames(projectId: string, frameIds: string[]) {
  return client.put(`/projects/${projectId}/frames/reorder`, { frameIds });
}

export function getFrameImageUrl(projectId: string, frameId: string): string {
  return `/api/v1/projects/${projectId}/frames/${frameId}/image`;
}
