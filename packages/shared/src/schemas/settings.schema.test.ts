import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createProviderSchema,
  providerConfigSchema,
  updateProviderSchema,
} from './settings.schema.js';

test('codex provider config does not require API credentials', () => {
  const parsed = providerConfigSchema.safeParse({
    name: 'local-codex',
    type: 'codex',
    defaultModel: '',
    models: [],
    modelsRefreshedAt: null,
    cliStatus: 'available',
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal('apiKey' in parsed.data, false);
    assert.equal('baseUrl' in parsed.data, false);
  }
});

test('api provider config still requires baseUrl and apiKey', () => {
  const parsed = providerConfigSchema.safeParse({
    name: 'openai',
    type: 'openai',
    defaultModel: 'gpt-4o',
    models: [],
    modelsRefreshedAt: null,
  });

  assert.equal(parsed.success, false);
});

test('codex create/update schemas accept account-backed provider fields', () => {
  assert.equal(
    createProviderSchema.safeParse({
      name: 'local-codex',
      type: 'codex',
      defaultModel: '',
    }).success,
    true,
  );

  assert.equal(
    updateProviderSchema.safeParse({
      type: 'codex',
      defaultModel: 'gpt-5.4',
      cliStatus: 'unavailable',
    }).success,
    true,
  );
});
