#!/usr/bin/env node
// Tokens and wall time per subagent role for one Claude Code session, as a Markdown table.
// Usage: node scripts/agent-usage.mjs <session-dir>
//   <session-dir> = ~/.claude/projects/<project>/<session-id> (holds subagents/agent-*.jsonl)
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { formatTable, parseTranscript, summarizeByRole } from './agent-usage-lib.mjs';

const sessionDir = process.argv[2];
const dir = sessionDir && join(sessionDir, 'subagents');
if (!dir || !existsSync(dir)) {
  console.error('Usage: node scripts/agent-usage.mjs <session-dir>  (needs <session-dir>/subagents/)');
  process.exit(1);
}

const runs = readdirSync(dir)
  .filter((f) => f.startsWith('agent-') && f.endsWith('.jsonl'))
  .map((f) => {
    const metaPath = join(dir, f.replace(/\.jsonl$/, '.meta.json'));
    const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
    return {
      role: meta.agentType ?? 'unknown',
      model: meta.model ?? 'unknown',
      ...parseTranscript(readFileSync(join(dir, f), 'utf8')),
    };
  });

console.log(formatTable(summarizeByRole(runs)));
