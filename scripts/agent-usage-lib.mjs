// Pure helpers for agent-usage.mjs: token and wall-time totals per subagent role.
const TOKEN_KEYS = [
  'input_tokens',
  'cache_creation_input_tokens',
  'cache_read_input_tokens',
  'output_tokens',
];

// One subagent transcript (JSONL) → token totals and wall seconds.
export function parseTranscript(text) {
  const totals = Object.fromEntries(TOKEN_KEYS.map((k) => [k, 0]));
  const seenIds = new Set();
  const times = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue; // a half-written last line must not lose the whole run
    }
    const time = Date.parse(entry.timestamp);
    if (!Number.isNaN(time)) times.push(time);
    const message = entry.type === 'assistant' ? entry.message : undefined;
    // Each content block of one API response is its own line carrying the same usage.
    if (!message?.usage || seenIds.has(message.id)) continue;
    seenIds.add(message.id);
    for (const k of TOKEN_KEYS) totals[k] += message.usage[k] ?? 0;
  }
  const wallSeconds = times.length ? Math.round((Math.max(...times) - Math.min(...times)) / 1000) : 0;
  return { ...totals, wallSeconds };
}

// [{ role, model, ...parseTranscript }] → one row per role, sorted by role, then a total row.
export function summarizeByRole(runs) {
  const blank = () => ({ runs: 0, models: new Set(), wallSeconds: 0, ...Object.fromEntries(TOKEN_KEYS.map((k) => [k, 0])) });
  const byRole = new Map();
  const total = blank();
  for (const run of runs) {
    if (!byRole.has(run.role)) byRole.set(run.role, blank());
    for (const row of [byRole.get(run.role), total]) {
      row.runs += 1;
      row.models.add(run.model);
      row.wallSeconds += run.wallSeconds;
      for (const k of TOKEN_KEYS) row[k] += run[k];
    }
  }
  const finish = (role, row) => ({ role, ...row, models: [...row.models].sort().join(', ') });
  return [
    ...[...byRole.keys()].sort().map((role) => finish(role, byRole.get(role))),
    finish('total', total),
  ];
}

export function formatTable(rows) {
  const cols = ['role', 'runs', 'models', ...TOKEN_KEYS, 'wallSeconds'];
  return [
    `| ${cols.join(' | ')} |`,
    `|${'---|'.repeat(cols.length)}`,
    ...rows.map((r) => `| ${cols.map((c) => r[c]).join(' | ')} |`),
  ].join('\n');
}
