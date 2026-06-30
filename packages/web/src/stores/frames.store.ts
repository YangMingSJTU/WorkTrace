import { create } from 'zustand';
import type { Frame } from '@worktrace/shared';
import * as framesApi from '../api/frames';

interface FramesState {
  frames: Frame[];
  uploading: boolean;
  uploadProgress: number;
  fetchFrames: (projectId: string) => Promise<void>;
  uploadFrames: (projectId: string, files: File[]) => Promise<void>;
  updateFrame: (projectId: string, frameId: string, data: { description?: string }) => Promise<void>;
  deleteFrame: (projectId: string, frameId: string) => Promise<void>;
  reorderFrames: (projectId: string, frameIds: string[]) => Promise<void>;
}

export const useFramesStore = create<FramesState>((set) => ({
  frames: [],
  uploading: false,
  uploadProgress: 0,

  fetchFrames: async (projectId) => {
    const { data } = await framesApi.listFrames(projectId);
    set({ frames: data });
  },

  uploadFrames: async (projectId, files) => {
    set({ uploading: true, uploadProgress: 0 });
    try {
      const formData = new FormData();
      files.forEach((file) => formData.append('frames', file));
      const { data } = await framesApi.uploadFrames(projectId, formData);
      set((state) => ({
        frames: [...state.frames, ...data],
        uploading: false,
        uploadProgress: 100,
      }));
    } catch {
      set({ uploading: false, uploadProgress: 0 });
      throw new Error('Upload failed');
    }
  },

  updateFrame: async (projectId, frameId, data) => {
    const { data: updated } = await framesApi.updateFrame(projectId, frameId, data);
    set((state) => ({
      frames: state.frames.map((f) => (f.id === frameId ? updated : f)),
    }));
  },

  deleteFrame: async (projectId, frameId) => {
    await framesApi.deleteFrame(projectId, frameId);
    set((state) => ({
      frames: state.frames.filter((f) => f.id !== frameId),
    }));
  },

  reorderFrames: async (projectId, frameIds) => {
    await framesApi.reorderFrames(projectId, frameIds);
    set((state) => {
      const frameMap = new Map(state.frames.map((f) => [f.id, f]));
      const reordered = frameIds
        .map((id, index) => {
          const frame = frameMap.get(id);
          return frame ? { ...frame, index } : null;
        })
        .filter((f): f is Frame => f !== null);
      return { frames: reordered };
    });
  },
}));
