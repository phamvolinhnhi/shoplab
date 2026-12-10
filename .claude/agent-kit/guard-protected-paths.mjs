#!/usr/bin/env node
// PreToolUse (Bash): block shell commands that would modify protected paths.
// Exit 2 = the command does not run and the agent is told why. Every failure path also exits 2:
// Claude Code treats exit 1 as non-blocking, so a crash would silently switch the guard off.
// The hook command in settings ends in `|| exit 2` for the failures this file cannot catch (the file itself is missing).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CONFIG_REL = '.claude/project.config.json';
const ESCALATE = 'Do not work around this. Comment what you need changed and add label needs-human.';

try {
  // Imported inside the try: a static import of a broken or missing kit file would exit 1 before the catch runs.
  const { loadConfig } = await import('./config.mjs');
  const { blockedPath, protectedList } = await import('./lib.mjs');
  const input = JSON.parse(readFileSync(0, 'utf8'));
  // Not input.cwd: the agent controls its cwd, so it could point the guard at a config of its choice.
  const projectDir = process.env.CLAUDE_PROJECT_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const { config, errors } = loadConfig(projectDir, CONFIG_REL);
  const list = config ? protectedList(config) : null;
  const hit = blockedPath(String(input?.tool_input?.command ?? ''), list);
  if (hit !== null) {
    console.error(list
      ? `Blocked by guard-protected-paths: this command would modify "${hit}", which only a human may change. ${ESCALATE}`
      : `Blocked by guard-protected-paths: ${CONFIG_REL} is unusable (${errors[0]}), so every write is blocked ("${hit}"). `
        + 'Reads still run: run node .claude/agent-kit/doctor.mjs; ask the Owner to fix the config.');
    process.exitCode = 2;
  }
} catch (e) {
  console.error(`Blocked by guard-protected-paths: the guard failed (${e instanceof Error ? e.message : String(e)}), `
    + `so the command is blocked. ${ESCALATE}`);
  process.exitCode = 2;
}
