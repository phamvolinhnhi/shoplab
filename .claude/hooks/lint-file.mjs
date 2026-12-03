#!/usr/bin/env node
// PostToolUse (Edit|Write|MultiEdit): lint the file the agent just changed.
// Exit 2 = ESLint errors are sent back to the agent so it fixes them right away.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { lintTarget } from './lib.mjs';

const input = JSON.parse(readFileSync(0, 'utf8'));
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
const filePath = input.tool_input?.file_path;
const target = filePath && lintTarget(projectDir, filePath);
if (!target) process.exit(0);

try {
  execFileSync(path.join(target.appDir, 'node_modules/.bin/eslint'), ['--no-warn-ignored', target.file], {
    cwd: target.appDir,
    stdio: 'pipe',
    timeout: 60_000,
  });
} catch (err) {
  const out = `${err.stdout ?? ''}${err.stderr ?? ''}`.trim() || String(err.message);
  console.error(`ESLint failed for apps/${target.app}/${target.file}. Fix these before continuing:\n${out}`);
  process.exit(2);
}
