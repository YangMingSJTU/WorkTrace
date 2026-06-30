import fs from 'fs/promises';
import path from 'path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CodexProvider } from './provider.js';
import type { CodexCliClient, CodexExecOptions, CodexExecResult } from './client.js';

class FakeCodexClient {
  imagePath = '';

  async run(options: CodexExecOptions): Promise<CodexExecResult> {
    this.imagePath = options.imagePaths?.[0] ?? '';
    await fs.access(this.imagePath);
    return {
      content: '{"ok":true}',
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  }
}

test('CodexProvider removes temporary image files after analyzeUI', async () => {
  const fakeClient = new FakeCodexClient();
  const provider = new CodexProvider(
    undefined,
    fakeClient as unknown as CodexCliClient,
  );

  const result = await provider.analyzeUI(
    Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    'Analyze UI',
  );

  assert.deepEqual(result.parsed, { ok: true });
  await assert.rejects(
    () => fs.access(path.dirname(fakeClient.imagePath)),
    /ENOENT/,
  );
});
