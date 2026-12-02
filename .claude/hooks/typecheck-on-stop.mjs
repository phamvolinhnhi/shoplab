#!/usr/bin/env node
// Stop: before the agent may finish, typecheck every app whose TypeScript it changed.
// Exit 2 = the agent is not allowed to stop and gets the errors to fix.
// After MAX_BLOCKS failed attempts in one session it may stop, so it can escalate instead of
// looping forever (same spirit as "CI fails 3 times → needs-human" in governance).
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { changedApps } from './lib.mjs';

const MAX_BLOCKS = 3;
const input = JSON.parse(readFileSync(0, 'utf8'));
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
const counterFile = path.join(os.tmpdir(), `shoplab-typecheck-${input.session_id ?? 'unknown'}`);

let porcelain = '';
try {
  porcelain = execFileSync('git', ['status', '--porcelain', '--', 'apps/'], { cwd: projectDir, encoding: 'utf8' });
} catch {
  process.exit(0); // not a git repo: nothing to compare against
}
const apps = changedApps(porcelain);
if (apps.length === 0) process.exit(0);

const failures = [];
for (const app of apps) {
  try {
    execFileSync('pnpm', ['--filter', app, 'typecheck'], { cwd: projectDir, stdio: 'pipe', timeout: 180_000 });
  } catch (err) {
    failures.push(`--- ${app} ---\n${`${err.stdout ?? ''}${err.stderr ?? ''}`.trim()}`);
  }
}

if (failures.length === 0) {
  rmSync(counterFile, { force: true });
  process.exit(0);
}

let blocks = 0;
try {
  blocks = Number(readFileSync(counterFile, 'utf8')) || 0;
} catch {
  /* first block in this session */
}
if (blocks >= MAX_BLOCKS) {
  rmSync(counterFile, { force: true });
  console.error(`Typecheck still failing after ${MAX_BLOCKS} attempts; stopping so a human can take over.`);
  process.exit(0);
}
writeFileSync(counterFile, String(blocks + 1));
console.error(
  `Typecheck failed (attempt ${blocks + 1}/${MAX_BLOCKS}). Fix these before finishing, ` +
    `or explain why and escalate:\n${failures.join('\n')}`,
);
process.exit(2);
