import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCodexJsonl, buildCodexExecArgs, CodexCliClient } from './client.js';

test('parseCodexJsonl returns the last assistant message and usage totals', () => {
  const result = parseCodexJsonl([
    JSON.stringify({ type: 'thread.started', thread_id: 't1' }),
    JSON.stringify({
      type: 'item.completed',
      item: { type: 'agent_message', text: 'first' },
    }),
    JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 7, output_tokens: 3 } }),
    JSON.stringify({
      type: 'item.completed',
      item: { type: 'agent_message', text: '{"ok":true}' },
    }),
  ].join('\n'));

  assert.equal(result.content, '{"ok":true}');
  assert.deepEqual(result.usage, { inputTokens: 7, outputTokens: 3 });
});

test('buildCodexExecArgs keeps Codex provider sandboxed and attaches images', () => {
  const args = buildCodexExecArgs({
    prompt: 'Analyze these frames',
    model: 'gpt-5.4',
    imagePaths: ['a.png', 'b.png'],
  });

  assert.deepEqual(args.slice(0, 4), ['exec', '--json', '--ephemeral', '--sandbox']);
  assert.equal(args.includes('read-only'), true);
  assert.equal(args.includes('--image'), true);
  assert.equal(args.includes('a.png'), true);
  assert.equal(args.includes('b.png'), true);
  assert.equal(args.includes('--full-auto'), false);
});

test('CodexCliClient rejects non-zero CLI exits', async () => {
  const client = new CodexCliClient(process.execPath, 5_000);
  await assert.rejects(
    () => client.run({ prompt: 'hello' }),
    /Codex CLI exited with code/,
  );
});
