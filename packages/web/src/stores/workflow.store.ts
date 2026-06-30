import { create } from 'zustand';
import type { Workflow, WorkflowStep } from '@worktrace/shared';
import * as workflowApi from '../api/workflow';

interface WorkflowState {
  workflow: Workflow | null;
  generating: boolean;
  loading: boolean;
  error: string | null;
  generateWorkflow: (projectId: string) => Promise<void>;
  fetchWorkflow: (projectId: string) => Promise<void>;
  updateStep: (projectId: string, stepId: string, data: Partial<WorkflowStep>) => Promise<void>;
  deleteStep: (projectId: string, stepId: string) => Promise<void>;
  addStep: (projectId: string, data: {
    action: string;
    target: { elementType: string; label: string; location?: string };
    description: string;
    afterIndex?: number;
    value?: string;
    expectedResult?: string;
  }) => Promise<void>;
  reorderSteps: (projectId: string, stepIds: string[]) => Promise<void>;
  regenerateStep: (projectId: string, stepId: string) => Promise<void>;
  reset: () => void;
}

export const useWorkflowStore = create<WorkflowState>((set) => ({
  workflow: null,
  generating: false,
  loading: false,
  error: null,

  generateWorkflow: async (projectId: string) => {
    set({ generating: true, error: null });
    try {
      const { data } = await workflowApi.generateWorkflow(projectId);
      set({ workflow: data, generating: false });
    } catch (err: any) {
      set({ error: err.message, generating: false });
    }
  },

  fetchWorkflow: async (projectId: string) => {
    set({ loading: true, error: null });
    try {
      const { data } = await workflowApi.getWorkflow(projectId);
      set({ workflow: data, loading: false });
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  updateStep: async (projectId: string, stepId: string, data: Partial<WorkflowStep>) => {
    try {
      const { data: updated } = await workflowApi.updateStep(projectId, stepId, data);
      set({ workflow: updated });
    } catch (err: any) {
      set({ error: err.message });
    }
  },

  deleteStep: async (projectId: string, stepId: string) => {
    try {
      const { data: updated } = await workflowApi.deleteStep(projectId, stepId);
      set({ workflow: updated });
    } catch (err: any) {
      set({ error: err.message });
    }
  },

  addStep: async (projectId: string, data) => {
    try {
      const { data: updated } = await workflowApi.addStep(projectId, data);
      set({ workflow: updated });
    } catch (err: any) {
      set({ error: err.message });
    }
  },

  reorderSteps: async (projectId: string, stepIds: string[]) => {
    try {
      const { data: updated } = await workflowApi.reorderSteps(projectId, stepIds);
      set({ workflow: updated });
    } catch (err: any) {
      set({ error: err.message });
    }
  },

  regenerateStep: async (projectId: string, stepId: string) => {
    try {
      const { data: updated } = await workflowApi.regenerateStep(projectId, stepId);
      set({ workflow: updated });
    } catch (err: any) {
      set({ error: err.message });
    }
  },

  reset: () => {
    set({ workflow: null, generating: false, loading: false, error: null });
  },
}));
