import Anthropic from '@anthropic-ai/sdk';
import type { ILLMProvider, LLMResponse } from '@worktrace/shared';
import { classifyLLMError, detectImageMime } from '../../utils/llm-errors.js';

export class AnthropicProvider implements ILLMProvider {
  readonly name = 'anthropic';
  private client: Anthropic;
  private model: string;

  constructor(apiKey: string, baseUrl: string, model: string) {
    this.client = new Anthropic({ apiKey, baseURL: baseUrl || undefined, timeout: 120_000 });
    this.model = model;
  }

  async analyzeUI(image: Buffer, prompt: string): Promise<LLMResponse> {
    const mime = detectImageMime(image);
    const start = Date.now();
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mime,
                  data: image.toString('base64'),
                },
              },
              { type: 'text', text: prompt },
            ],
          },
        ],
      });
      return this.buildResponse(response, start);
    } catch (err) {
      throw classifyLLMError(err);
    }
  }

  async compareFrames(
    image1: Buffer,
    image2: Buffer,
    prompt: string,
  ): Promise<LLMResponse> {
    const mime1 = detectImageMime(image1);
    const mime2 = detectImageMime(image2);
    const start = Date.now();
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mime1,
                  data: image1.toString('base64'),
                },
              },
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mime2,
                  data: image2.toString('base64'),
                },
              },
              { type: 'text', text: prompt },
            ],
          },
        ],
      });
      return this.buildResponse(response, start);
    } catch (err) {
      throw classifyLLMError(err);
    }
  }

  async generateText(prompt: string): Promise<LLMResponse> {
    const start = Date.now();
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 4096,
        messages: [{ role: 'user', content: prompt }],
      });
      return this.buildResponse(response, start);
    } catch (err) {
      throw classifyLLMError(err);
    }
  }

  private buildResponse(
    response: Anthropic.Message,
    start: number,
  ): LLMResponse {
    const textBlock = response.content.find((block) => block.type === 'text');
    const content = textBlock && 'text' in textBlock ? textBlock.text : '';
    const parsed = tryParseJSON(content);

    return {
      content,
      parsed,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
      model: response.model,
      latency: Date.now() - start,
    };
  }
}

function tryParseJSON(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // ignore
  }

  const fencedMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
  if (fencedMatch) {
    try {
      return JSON.parse(fencedMatch[1].trim());
    } catch {
      // ignore
    }
  }

  const braceMatch = text.match(/(\{[\s\S]*\})/);
  if (braceMatch) {
    try {
      return JSON.parse(braceMatch[1]);
    } catch {
      // ignore
    }
  }

  const bracketMatch = text.match(/(\[[\s\S]*\])/);
  if (bracketMatch) {
    try {
      return JSON.parse(bracketMatch[1]);
    } catch {
      // ignore
    }
  }

  return null;
}
