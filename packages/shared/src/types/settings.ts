export interface LLMModel {
  id: string;
  label: string;
}

export type ProviderType = 'anthropic' | 'openai';

export interface LLMProviderConfig {
  name: string;
  type: ProviderType;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  models: LLMModel[];
  modelsRefreshedAt: string | null;
}

export interface AppSettings {
  defaultProvider: string | null;
  providers: LLMProviderConfig[];
  language: 'zh' | 'en';
  theme: 'light' | 'dark';
}
