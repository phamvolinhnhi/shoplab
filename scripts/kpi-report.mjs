#!/usr/bin/env node
// Summarise evidence/kpi/kpi-log.csv per level (and per area) as Markdown.
// Usage: node scripts/kpi-report.mjs [csv] [--out report.md] [--by-area]
import { readFileSync, writeFileSync } from 'node:fs';

const LEVELS = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'];
const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = outIdx >= 0 ? args[outIdx + 1] : null;
const byArea = args.includes('--by-area');
const csvPath =
  args.find((a, i) => !a.startsWith('--') && (outIdx < 0 || i !== outIdx + 1)) ??
  'evidence/kpi/kpi-log.csv';

const [header, ...lines] = readFileSync(csvPath, 'utf8').trim().split(/\r?\n/);
const cols = header.split(',');
const rows = lines.filter(Boolean).map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v.trim()])));
if (rows.length === 0) {
  console.log(`No rows in ${csvPath} yet. Log tasks first (see evidence/kpi/README.md).`);
  process.exit(1);
}

const yes = (v) => ['yes', 'y', 'true', '1'].includes(String(v).toLowerCase());
const num = (v) => Number(v) || 0;
const sum = (rs, k) => rs.reduce((s, r) => s + num(r[k]), 0);
const pct = (x) => `${Math.round(x * 100)}%`;
const ratio = (a, b) => (b ? a / b : 0);

function summarise(rs) {
  const merged = rs.filter((r) => yes(r.merged));
  const base = sum(rs, 'baseline_min') || 1;
  const human = sum(rs, 'human_min');
  const agent = sum(rs, 'agent_min');
  const ciRuns = merged.filter((r) => num(r.ci_attempts) > 0);
  return {
    Tasks: rs.length,
    Merged: merged.length,
    'Avg human min': (human / rs.length).toFixed(0),
    'Automation %': pct(1 - human / base),
    'Time saving %': pct(1 - (human + agent) / base),
    'No-touch rate': pct(ratio(merged.filter((r) => !yes(r.human_code_edits)).length, merged.length)),
    'CI first-pass': pct(ratio(ciRuns.filter((r) => num(r.ci_attempts) === 1).length, ciRuns.length)),
    'Avg review rounds': ratio(sum(merged, 'review_rounds'), merged.length).toFixed(1),
    'Avg cost $': (sum(rs, 'cost_usd') / rs.length).toFixed(2),
    Escalation: pct(ratio(rs.filter((r) => yes(r.escalated)).length, rs.length)),
    Revert: pct(ratio(merged.filter((r) => yes(r.reverted)).length, merged.length)),
    _automation: 1 - human / base,
  };
}

function table(groups, keys) {
  const metrics = Object.keys(groups[keys[0]]).filter((k) => !k.startsWith('_'));
  return [
    `| Metric | ${keys.join(' | ')} |`,
    `|---${'|---'.repeat(keys.length)}|`,
    ...metrics.map((m) => `| ${m} | ${keys.map((k) => groups[k][m]).join(' | ')} |`),
  ].join('\n');
}

const byLevel = {};
for (const lv of LEVELS) {
  const rs = rows.filter((r) => r.level.toUpperCase() === lv);
  if (rs.length) byLevel[lv] = summarise(rs);
}

let report = `# KPI report\n\nSource: \`${csvPath}\` · ${rows.length} tasks\n\n## By level\n\n${table(byLevel, Object.keys(byLevel))}`;

if (byLevel.L5) {
  const a = byLevel.L5._automation;
  report += `\n\n**L5 automation trong phạm vi: ${pct(a)} → ${a >= 0.85 ? 'đạt' : 'CHƯA đạt'} mục tiêu ≥85%.**`;
  if (byLevel.L5.Tasks < 20) report += `\n\n⚠️ L5 mới có ${byLevel.L5.Tasks} task, cần ≥20 để làm evidence.`;
}

if (byArea) {
  for (const area of [...new Set(rows.map((r) => r.area))]) {
    const g = {};
    for (const lv of LEVELS) {
      const rs = rows.filter((r) => r.area === area && r.level.toUpperCase() === lv);
      if (rs.length) g[lv] = summarise(rs);
    }
    report += `\n\n## Area: ${area}\n\n${table(g, Object.keys(g))}`;
  }
}

console.log(report);
if (out) writeFileSync(out, report + '\n');
