#!/usr/bin/env node
// PreToolUse (Bash): block shell commands that would modify human-only paths.
// Exit 2 = the command does not run; the agent is told why and to escalate.
import { readFileSync } from 'node:fs';
import { blockedPath } from './lib.mjs';

const input = JSON.parse(readFileSync(0, 'utf8'));
const hit = blockedPath(input.tool_input?.command ?? '');
if (hit) {
  console.error(
    `Blocked by guard-protected-paths: this command would modify "${hit}", which only a human may change ` +
      `(AGENTS.md "Boundaries"). Do not work around this. Comment what you need changed and add label needs-human.`,
  );
  process.exit(2);
}
