import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import test from 'node:test';
import assert from 'node:assert/strict';
import type { LLMProviderConfig } from '@worktrace/shared';

process.env.DATA_DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'worktrace-settings-'));

const { SettingsService } = await import('./settings.js');

test('SettingsService keeps existing API key when update key is blank or masked', async () => {
  const service = new SettingsService();
  const provider: LLMProviderConfig = {
    name: 'openai',
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: 'sk-real-secret',
    defaultModel: 'gpt-4o',
    models: [],
    modelsRefreshedAt: null,
  };

  await service.addProvider(provider);
  await service.updateProvider('openai', {
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    defaultModel: 'gpt-4o-mini',
  });

  let updated = await service.getProvider('openai');
  assert.equal(updated?.type, 'openai');
  assert.equal(updated?.defaultModel, 'gpt-4o-mini');
  assert.equal(updated?.type === 'openai' ? updated.apiKey : '', 'sk-real-secret');

  await service.updateProvider('openai', {
    type: 'openai',
    apiKey: 'sk-r...cret',
  });

  updated = await service.getProvider('openai');
  assert.equal(updated?.type === 'openai' ? updated.apiKey : '', 'sk-real-secret');
});

test('SettingsService does not add API fields to masked Codex providers', () => {
  const service = new SettingsService();
  const masked = service.getMaskedProviders([
    {
      name: 'codex',
      type: 'codex',
      defaultModel: '',
      models: [],
      modelsRefreshedAt: null,
      cliStatus: 'available',
    },
  ]);

  assert.equal(masked[0].type, 'codex');
  assert.equal('apiKey' in masked[0], false);
  assert.equal('baseUrl' in masked[0], false);
});
