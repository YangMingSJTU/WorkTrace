import type {
  AppSettings,
  CreateProviderInput,
  LLMProviderConfig,
  ProbeProviderInput,
  ProbeProviderResult,
  UpdateProviderInput,
} from '@worktrace/shared';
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

export function addProvider(data: CreateProviderInput) {
  return client.post<LLMProviderConfig>('/settings/providers', data);
}

export function updateProvider(
  name: string,
  data: UpdateProviderInput,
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
  return client.post<ProbeProviderResult>(
    `/settings/providers/${encodeURIComponent(name)}/probe`,
  );
}

export function probeProviderConfig(data: ProbeProviderInput) {
  return client.post<ProbeProviderResult>('/settings/providers/probe', data);
}

export function setDefaultProvider(name: string) {
  return client.put('/settings/default-provider', { name });
}
