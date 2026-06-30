import type { AppSettings, LLMProviderConfig, LLMModel } from '@worktrace/shared';
import client from './client';

export function getSettings() {
  return client.get<AppSettings>('/settings');
}

export function updateSettings(data: Partial<AppSettings>) {
  return client.put<AppSettings>('/settings', data);
}

export function getProviders() {
  return client.get<LLMProviderConfig[]>('/settings/providers');
}

export function addProvider(
  data: Omit<LLMProviderConfig, 'models' | 'modelsRefreshedAt'>,
) {
  return client.post<LLMProviderConfig>('/settings/providers', data);
}

export function updateProvider(
  name: string,
  data: Partial<LLMProviderConfig>,
) {
  return client.put<LLMProviderConfig>(
    `/settings/providers/${encodeURIComponent(name)}`,
    data,
  );
}

export function deleteProvider(name: string) {
  return client.delete(`/settings/providers/${encodeURIComponent(name)}`);
}

export function probeModels(name: string) {
  return client.post<{ models: LLMModel[]; error?: string }>(
    `/settings/providers/${encodeURIComponent(name)}/probe`,
  );
}

export function setDefaultProvider(name: string) {
  return client.put('/settings/default-provider', { name });
}
