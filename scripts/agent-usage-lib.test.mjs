import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTranscript, summarizeByRole } from './agent-usage-lib.mjs';

const reply = (id, usage, timestamp = '2026-12-09T10:00:00.000Z') =>
  JSON.stringify({ type: 'assistant', timestamp, message: { id, usage } });
const usage = (input, output) => ({
  input_tokens: input, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: output,
});

test('counts the usage of one response once although each content block repeats it', () => {
  const text = [reply('m1', usage(10, 5)), reply('m1', usage(10, 5)), reply('m2', usage(1, 2))].join('\n');
  const t = parseTranscript(text);
  assert.deepEqual([t.input_tokens, t.output_tokens], [11, 7]);
});

test('skips a malformed line and keeps the rest', () => {
  const t = parseTranscript(`${reply('m1', usage(10, 5))}\n{"type":"assist`);
  assert.equal(t.input_tokens, 10);
});

test('wall time is last timestamp minus first, over every line', () => {
  const text = [
    JSON.stringify({ type: 'user', timestamp: '2026-12-09T10:00:00.000Z' }),
    reply('m1', usage(1, 1), '2026-12-09T10:01:30.000Z'),
  ].join('\n');
  assert.equal(parseTranscript(text).wallSeconds, 90);
});

test('groups runs by role and adds a total row', () => {
  const run = (role, model, output, wallSeconds) => ({ role, model, ...usage(0, output), wallSeconds });
  const rows = summarizeByRole([
    run('tester', 'sonnet', 5, 10),
    run('reviewer', 'opus', 3, 20),
    run('reviewer', 'opus', 4, 30),
  ]);
  assert.deepEqual(
    rows.map((r) => [r.role, r.runs, r.models, r.output_tokens, r.wallSeconds]),
    [['reviewer', 2, 'opus', 7, 50], ['tester', 1, 'sonnet', 5, 10], ['total', 3, 'opus, sonnet', 12, 60]],
  );
});

test('CLI reports a transcript without a meta file as role unknown', () => {
  const session = mkdtempSync(join(tmpdir(), 'agent-usage-'));
  try {
    mkdirSync(join(session, 'subagents'));
    writeFileSync(join(session, 'subagents', 'agent-a1.jsonl'), reply('m1', usage(2, 3)));
    const out = spawnSync(process.execPath, [fileURLToPath(new URL('./agent-usage.mjs', import.meta.url)), session], { encoding: 'utf8' });
    assert.equal(out.status, 0);
    assert.match(out.stdout, /^\| unknown \| 1 \| unknown \| 2 \| 0 \| 0 \| 3 \| 0 \|$/m);
  } finally {
    rmSync(session, { recursive: true, force: true });
  }
});
