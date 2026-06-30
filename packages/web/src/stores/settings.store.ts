import { create } from 'zustand';
import type { AppSettings, LLMProviderConfig, LLMModel } from '@worktrace/shared';
import * as settingsApi from '../api/settings';

interface SettingsState {
  settings: AppSettings | null;
  loading: boolean;
  error: string | null;

  fetchSettings: () => Promise<void>;
  updateSettings: (data: Partial<AppSettings>) => Promise<void>;
  addProvider: (
    config: Omit<LLMProviderConfig, 'models' | 'modelsRefreshedAt'>,
  ) => Promise<void>;
  updateProvider: (
    name: string,
    data: Partial<LLMProviderConfig>,
  ) => Promise<void>;
  deleteProvider: (name: string) => Promise<void>;
  setDefaultProvider: (name: string) => Promise<void>;
  probeModels: (
    name: string,
  ) => Promise<{ models: LLMModel[]; error?: string }>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: null,
  loading: false,
  error: null,

  fetchSettings: async () => {
    set({ loading: true, error: null });
    try {
      const { data } = await settingsApi.getSettings();
      set({ settings: data, loading: false });
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  updateSettings: async (data) => {
    try {
      const { data: updated } = await settingsApi.updateSettings(data);
      set({ settings: updated });
    } catch (err: any) {
      set({ error: err.message });
    }
  },

  addProvider: async (config) => {
    const { data: provider } = await settingsApi.addProvider(config);
    set((state) => {
      if (!state.settings) return state;
      return {
        settings: {
          ...state.settings,
          providers: [...state.settings.providers, provider],
        },
      };
    });
  },

  updateProvider: async (name, data) => {
    const { data: updated } = await settingsApi.updateProvider(name, data);
    set((state) => {
      if (!state.settings) return state;
      return {
        settings: {
          ...state.settings,
          providers: state.settings.providers.map((p) =>
            p.name === name ? updated : p,
          ),
        },
      };
    });
  },

  deleteProvider: async (name) => {
    await settingsApi.deleteProvider(name);
    set((state) => {
      if (!state.settings) return state;
      return {
        settings: {
          ...state.settings,
          providers: state.settings.providers.filter((p) => p.name !== name),
          defaultProvider:
            state.settings.defaultProvider === name
              ? null
              : state.settings.defaultProvider,
        },
      };
    });
  },

  setDefaultProvider: async (name) => {
    await settingsApi.setDefaultProvider(name);
    set((state) => {
      if (!state.settings) return state;
      return {
        settings: { ...state.settings, defaultProvider: name },
      };
    });
  },

  probeModels: async (name) => {
    const { data } = await settingsApi.probeModels(name);
    if (data.models && data.models.length > 0) {
      set((state) => {
        if (!state.settings) return state;
        return {
          settings: {
            ...state.settings,
            providers: state.settings.providers.map((p) =>
              p.name === name
                ? {
                    ...p,
                    models: data.models,
                    modelsRefreshedAt: new Date().toISOString(),
                  }
                : p,
            ),
          },
        };
      });
    }
    return data;
  },
}));
