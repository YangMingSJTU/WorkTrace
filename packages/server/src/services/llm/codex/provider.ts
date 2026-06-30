import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import type { ILLMProvider, LLMResponse } from '@worktrace/shared';
import { detectImageMime } from '../../../utils/llm-errors.js';
import { tryParseJSON } from '../json.js';
import { CodexCliClient } from './client.js';

export class CodexProvider implements ILLMProvider {
  readonly name = 'codex';

  constructor(
    private readonly model?: string,
    private readonly client = new CodexCliClient(),
  ) {}

  async analyzeUI(image: Buffer, prompt: string): Promise<LLMResponse> {
    const imagePath = await this.writeTempImage(image);
    try {
      return await this.run(prompt, [imagePath]);
    } finally {
      await fs.rm(path.dirname(imagePath), { force: true, recursive: true });
    }
  }

  async compareFrames(
    image1: Buffer,
    image2: Buffer,
    prompt: string,
  ): Promise<LLMResponse> {
    const imagePath1 = await this.writeTempImage(image1);
    const imagePath2 = await this.writeTempImage(image2);
    const framedPrompt = [
      'You will receive two images.',
      'The first attached image is the first frame.',
      'The second attached image is the second frame.',
      prompt,
    ].join('\n\n');

    try {
      return await this.run(framedPrompt, [imagePath1, imagePath2]);
    } finally {
      await Promise.all([
        fs.rm(path.dirname(imagePath1), { force: true, recursive: true }),
        fs.rm(path.dirname(imagePath2), { force: true, recursive: true }),
      ]);
    }
  }

  async generateText(prompt: string): Promise<LLMResponse> {
    return this.run(prompt);
  }

  private async run(prompt: string, imagePaths: string[] = []): Promise<LLMResponse> {
    const start = Date.now();
    const result = await this.client.run({
      prompt,
      model: this.model,
      imagePaths,
    });

    return {
      content: result.content,
      parsed: tryParseJSON(result.content),
      usage: result.usage,
      model: this.model?.trim() || 'codex-cli',
      latency: Date.now() - start,
    };
  }

  private async writeTempImage(image: Buffer): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'worktrace-codex-'));
    const ext = extensionFromMime(detectImageMime(image));
    const filePath = path.join(dir, `frame${ext}`);
    await fs.writeFile(filePath, image);
    return filePath;
  }
}

function extensionFromMime(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
      return '.jpg';
    case 'image/webp':
      return '.webp';
    case 'image/gif':
      return '.gif';
    default:
      return '.png';
  }
}
