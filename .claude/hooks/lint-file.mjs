#!/usr/bin/env node
// PostToolUse (Edit|Write|MultiEdit): run the owning app's checks.lintFile on the file the agent just changed.
// Exit 2 = lint errors are sent back to the agent so it fixes them right away.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../agent-kit/config.mjs';
import { lintTarget, resolveCommand, toRel } from '../agent-kit/lib.mjs';

const input = JSON.parse(readFileSync(0, 'utf8'));
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
const filePath = input.tool_input?.file_path;
if (!filePath) process.exit(0);

// Not a security control (the guard is): with a broken config, say so once and let the agent go on.
const { config, errors } = loadConfig(projectDir);
if (!config) {
  console.error(`lint-file skipped: ${errors[0]}`);
  process.exit(0);
}
const target = lintTarget(config, projectDir, filePath);
if (!target) process.exit(0);

const { file, args } = resolveCommand(target.appDir, target.command);
try {
  execFileSync(file, args, { cwd: target.appDir, stdio: 'pipe', timeout: 60_000 });
} catch (err) {
  if (err.code === 'ENOENT') process.exit(0); // linter not installed: doctor already warns about it
  const out = `${err.stdout ?? ''}${err.stderr ?? ''}`.trim() || String(err.message);
  const rel = toRel(projectDir, path.join(target.appDir, target.file));
  console.error(`Lint failed for ${rel}. Fix these before continuing:\n${out}`);
  process.exit(2);
}
