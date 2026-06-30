import type { LLMModel, ProviderType } from '@worktrace/shared';

export class ModelProbeService {
  async probeModels(config: {
    type: ProviderType;
    baseUrl: string;
    apiKey: string;
  }): Promise<LLMModel[]> {
    if (config.type === 'anthropic') {
      return this.probeAnthropic(config.baseUrl, config.apiKey);
    }
    return this.probeOpenAI(config.baseUrl, config.apiKey);
  }

  private async probeAnthropic(baseUrl: string, apiKey: string): Promise<LLMModel[]> {
    const url = `${baseUrl.replace(/\/+$/, '')}/v1/models`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(
        `Anthropic models API returned ${response.status}: ${text}`,
      );
    }

    const body = (await response.json()) as { data?: Array<{ id: string }> };
    const data = body.data ?? [];
    return data.map((m) => ({ id: m.id, label: m.id }));
  }

  private async probeOpenAI(baseUrl: string, apiKey: string): Promise<LLMModel[]> {
    const url = `${baseUrl.replace(/\/+$/, '')}/models`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(
        `OpenAI models API returned ${response.status}: ${text}`,
      );
    }

    const body = (await response.json()) as {
      data?: Array<{ id: string; object?: string }>;
    };
    const data = body.data ?? [];

    // Filter to chat/completion models if the object field is available
    const chatModels = data.filter(
      (m) => !m.object || m.object === 'model',
    );

    return chatModels.map((m) => ({ id: m.id, label: m.id }));
  }
}
