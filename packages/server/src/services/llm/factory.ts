import type { ILLMProvider, LLMProviderConfig } from '@worktrace/shared';
import { AnthropicProvider } from './anthropic.js';
import { OpenAIProvider } from './openai.js';
import { SettingsService } from '../settings.js';

const settingsService = new SettingsService();

export function createProvider(config: LLMProviderConfig): ILLMProvider {
  switch (config.type) {
    case 'anthropic':
      return new AnthropicProvider(
        config.apiKey,
        config.baseUrl,
        config.defaultModel,
      );
    case 'openai':
      return new OpenAIProvider(
        config.apiKey,
        config.baseUrl,
        config.defaultModel,
      );
    default:
      throw new Error(
        `Unsupported LLM provider type: ${(config as LLMProviderConfig).type}`,
      );
  }
}

export async function getDefaultProvider(): Promise<ILLMProvider> {
  const config = await settingsService.getDefaultProviderConfig();
  if (!config) {
    throw new Error(
      'No LLM provider configured. Please add one in Settings.',
    );
  }
  return createProvider(config);
}
