// Runs the real Stop hook against a throwaway git repo, with a fake `pnpm` that records each
// typecheck and fails when FAKE_TYPECHECK_EXIT says so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hook = path.join(path.dirname(fileURLToPath(import.meta.url)), 'typecheck-on-stop.mjs');

function setup() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'shoplab-hook-test-'));
  const bin = path.join(dir, '.bin');
  mkdirSync(bin);
  writeFileSync(path.join(bin, 'pnpm'), '#!/bin/sh\necho "$*" >> "$FAKE_PNPM_LOG"\nexit "${FAKE_TYPECHECK_EXIT:-0}"\n');
  chmodSync(path.join(bin, 'pnpm'), 0o755);
  const git = (...a) => execFileSync('git', a, { cwd: dir });
  git('init', '-q');
  git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'init');
  writeFileSync(path.join(dir, '.gitignore'), '.bin/\npnpm.log\n');
  mkdirSync(path.join(dir, 'apps/api/src'), { recursive: true });
  const log = path.join(dir, 'pnpm.log');
  writeFileSync(log, '');
  const run = (exit = 0, session = 's1') =>
    spawnSync('node', [hook], {
      input: JSON.stringify({ session_id: `${path.basename(dir)}-${session}` }),
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, CLAUDE_PROJECT_DIR: dir, FAKE_PNPM_LOG: log, FAKE_TYPECHECK_EXIT: String(exit) },
      encoding: 'utf8',
    });
  const calls = () => readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).length;
  const write = (rel, text) => writeFileSync(path.join(dir, rel), text);
  return { run, calls, write };
}

test('no app changes: exits 0 without typechecking', () => {
  const { run, calls } = setup();
  assert.equal(run().status, 0);
  assert.equal(calls(), 0);
});

test('a file in a new untracked folder is typechecked (regression)', () => {
  const { run, calls, write } = setup();
  write('apps/api/src/a.ts', 'export const a = 1;\n'); // apps/ is entirely new: git collapses it to `?? apps/`
  assert.equal(run().status, 0);
  assert.equal(calls(), 1);
});

test('passing state is cached: unchanged apps/ is not typechecked again', () => {
  const { run, calls, write } = setup();
  write('apps/api/src/a.ts', 'export const a = 1;\n');
  assert.equal(run().status, 0);
  assert.equal(run().status, 0);
  assert.equal(calls(), 1, 'second stop reuses the cached pass');
  write('apps/api/src/a.ts', 'export const a = 2;\n');
  assert.equal(run().status, 0);
  assert.equal(calls(), 2, 'a change invalidates the cache');
});

test('failing typecheck blocks (exit 2) and is never cached', () => {
  const { run, calls, write } = setup();
  write('apps/api/src/a.ts', 'export const a: number = "x";\n');
  const r = run(1);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Typecheck failed \(attempt 1\/3\)/);
  assert.equal(run(1).status, 2);
  assert.equal(calls(), 2);
});

test('after 3 blocks in a session it lets the agent stop so a human can take over', () => {
  const { run, write } = setup();
  write('apps/api/src/a.ts', 'x\n');
  for (let i = 0; i < 3; i++) assert.equal(run(1).status, 2);
  const r = run(1);
  assert.equal(r.status, 0);
  assert.match(r.stderr, /stopping so a human can take over/);
});
