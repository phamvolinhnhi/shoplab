#!/usr/bin/env node
// Stop: before the agent may finish, run checks.typecheck for every app whose source files changed.
// Exit 2 = the agent is not allowed to stop and gets the errors to fix.
// After MAX_BLOCKS failed attempts in one session it may stop, so it can escalate instead of
// looping forever (same spirit as "CI fails 3 times → needs-human" in governance).
//
// Cost control: this also runs in interactive sessions, every time Claude stops. A typecheck can
// take minutes, so the fingerprint of the last passing state of the checked app paths is cached:
// if nothing there changed since then, the hook exits at once.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../agent-kit/config.mjs';
import { changedApps, resolveCommand } from '../agent-kit/lib.mjs';

const MAX_BLOCKS = 3;
const input = JSON.parse(readFileSync(0, 'utf8'));
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();

// Not a security control (the guard is): with a broken config, say so once and let the agent stop.
const { config, errors } = loadConfig(projectDir);
if (!config) {
  console.error(`check-on-stop skipped: ${errors[0]}`);
  process.exit(0);
}
const checked = config.apps.filter((app) => app.checks?.typecheck);
if (checked.length === 0) process.exit(0);
const paths = checked.map((app) => app.path);

// Keyed by project dir, so two repos never share a cache, and no project name leaks into /tmp.
const dirKey = createHash('sha256').update(projectDir).digest('hex').slice(0, 12);
const tmp = (name) => path.join(os.tmpdir(), `agent-kit-check-${dirKey}-${name}`);
const counterFile = tmp(input.session_id ?? 'unknown');
const passFile = tmp('pass');
const git = (...args) => execFileSync('git', args, { cwd: projectDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

let porcelain = '';
try {
  // --untracked-files=all: without it a new folder shows as one `?? dir/` line, which is not a
  // source file, so the change would be missed.
  porcelain = git('status', '--porcelain', '--untracked-files=all', '--', ...paths);
} catch {
  process.exit(0); // not a git repo: nothing to compare against
}
const apps = changedApps(config, porcelain);
if (apps.length === 0) process.exit(0);

// Fingerprint = HEAD + diff of tracked files + content of untracked files under the checked paths.
const hash = createHash('sha256').update(git('rev-parse', 'HEAD')).update(git('diff', 'HEAD', '--', ...paths));
for (const f of git('ls-files', '--others', '--exclude-standard', '-z', '--', ...paths).split('\0').filter(Boolean)) {
  hash.update(f);
  try {
    hash.update(readFileSync(path.join(projectDir, f)));
  } catch {
    /* deleted meanwhile */
  }
}
const fingerprint = hash.digest('hex');
let lastPass = '';
try {
  lastPass = readFileSync(passFile, 'utf8');
} catch {
  /* never passed yet */
}
if (lastPass === fingerprint) process.exit(0);

const failures = [];
let isSkipped = false;
for (const app of checked.filter((a) => apps.includes(a.name))) {
  const appDir = path.join(projectDir, app.path);
  const { file, args } = resolveCommand(appDir, app.checks.typecheck);
  try {
    execFileSync(file, args, { cwd: appDir, stdio: 'pipe', timeout: 180_000 });
  } catch (err) {
    if (err.code === 'ENOENT') {
      // Not installed: doctor already warns. Not a pass either, so the state is not cached.
      console.error(`check-on-stop: "${app.checks.typecheck[0]}" not found for ${app.name}; typecheck skipped.`);
      isSkipped = true;
      continue;
    }
    failures.push(`--- ${app.name} ---\n${`${err.stdout ?? ''}${err.stderr ?? ''}`.trim()}`);
  }
}

if (failures.length === 0) {
  rmSync(counterFile, { force: true });
  if (!isSkipped) writeFileSync(passFile, fingerprint);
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
