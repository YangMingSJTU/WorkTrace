export interface LLMResponse {
  content: string;
  parsed: unknown;
  usage: { inputTokens: number; outputTokens: number };
  model: string;
  latency: number;
}

export interface ILLMProvider {
  readonly name: string;

  analyzeUI(image: Buffer, prompt: string): Promise<LLMResponse>;

  compareFrames(
    image1: Buffer,
    image2: Buffer,
    prompt: string,
  ): Promise<LLMResponse>;

  generateText(prompt: string): Promise<LLMResponse>;
}
