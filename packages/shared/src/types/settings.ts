export interface LLMModel {
  id: string;
  label: string;
}

export type ApiProviderType = 'anthropic' | 'openai';
export type ProviderType = ApiProviderType | 'codex';
export type ProviderCliStatus = 'unknown' | 'available' | 'unavailable';

interface BaseProviderConfig {
  name: string;
  type: ProviderType;
  defaultModel: string;
  models: LLMModel[];
  modelsRefreshedAt: string | null;
}

export interface ApiProviderConfig extends BaseProviderConfig {
  type: ApiProviderType;
  baseUrl: string;
  apiKey: string;
}

export interface CodexProviderConfig extends BaseProviderConfig {
  type: 'codex';
  cliStatus?: ProviderCliStatus;
}

export type LLMProviderConfig = ApiProviderConfig | CodexProviderConfig;

export type CreateProviderInput =
  | {
      name: string;
      type: ApiProviderType;
      baseUrl: string;
      apiKey: string;
      defaultModel: string;
    }
  | {
      name: string;
      type: 'codex';
      defaultModel?: string;
    };

export type UpdateProviderInput =
  | Partial<Omit<ApiProviderConfig, 'name' | 'models' | 'modelsRefreshedAt'>>
  | {
      type?: 'codex';
      defaultModel?: string;
      models?: LLMModel[];
      modelsRefreshedAt?: string | null;
      cliStatus?: ProviderCliStatus;
    };

export type ProbeProviderInput =
  | {
      type: ApiProviderType;
      baseUrl: string;
      apiKey: string;
      defaultModel?: string;
    }
  | {
      type: 'codex';
      defaultModel?: string;
    };

export interface ProbeProviderResult {
  models: LLMModel[];
  cliStatus?: ProviderCliStatus;
  error?: string;
}

export interface AppSettings {
  defaultProvider: string | null;
  providers: LLMProviderConfig[];
  language: 'zh' | 'en';
  theme: 'light' | 'dark';
}
