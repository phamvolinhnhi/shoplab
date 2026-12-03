#!/usr/bin/env node
// Summarise evidence/kpi/kpi-log.csv per level (and per area) as Markdown.
// Usage: node scripts/kpi-report.mjs [csv] [--out report.md] [--by-area] [--manual-baseline]
//
// Baselines are measured from L0 (median human_min of the same area + task_type) instead of
// trusting the estimated baseline_min column. See resolveBaselines() in kpi-lib.mjs.
// --manual-baseline restores the old behaviour (the CSV value wins when present).
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS, l0Medians, parseCsv, resolveBaselines, singleSampleBaselines, summarise } from './kpi-lib.mjs';

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = outIdx >= 0 ? args[outIdx + 1] : null;
const byArea = args.includes('--by-area');
const manual = args.includes('--manual-baseline');
const csvPath =
  args.find((a, i) => !a.startsWith('--') && (outIdx < 0 || i !== outIdx + 1)) ??
  'evidence/kpi/kpi-log.csv';

const raw = parseCsv(readFileSync(csvPath, 'utf8'));
if (raw.length === 0) {
  console.log(`No rows in ${csvPath} yet. Log tasks first (see evidence/kpi/README.md).`);
  process.exit(1);
}
const rows = resolveBaselines(raw, { manual });
const pct = (x) => `${Math.round(x * 100)}%`;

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

let report = `# KPI report\n\nSource: \`${csvPath}\` · ${rows.length} tasks · baseline: ${
  manual ? 'manual (CSV first)' : 'measured from L0'
}\n\n## By level\n\n${table(byLevel, Object.keys(byLevel))}`;

if (byLevel.L5) {
  const a = byLevel.L5._automation;
  report +=
    a === null
      ? `\n\n**L5 automation: n/a (chưa có baseline).**`
      : `\n\n**L5 automation trong phạm vi: ${pct(a)} → ${a >= 0.85 ? 'đạt' : 'CHƯA đạt'} mục tiêu ≥85%.**`;
  if (byLevel.L5.Tasks < 20) report += `\n\n⚠️ L5 mới có ${byLevel.L5.Tasks} task, cần ≥20 để làm evidence.`;
}

// Baseline transparency: show where every baseline came from, so the automation % is auditable.
const medians = l0Medians(rows);
report += `\n\n## Baseline\n\n`;
report += medians.length
  ? `L0 median (phút người, không dùng AI):\n\n| Area | Task type | L0 tasks | Median min |\n|---|---|---|---|\n${medians
      .map((m) => `| ${m.area} | ${m.task_type} | ${m.n} | ${m.median} |`)
      .join('\n')}`
  : `⚠️ Chưa có task L0 nào: mọi baseline đang dựa trên ước lượng trong CSV.`;
const weak = rows.filter((r) => !['l0-self', 'l0-type'].includes(r.baseline_source));
if (weak.length) {
  report += `\n\nTask không có L0 cùng loại (baseline kém tin cậy hơn):\n\n| Task | Level | Area | Type | Baseline | Nguồn |\n|---|---|---|---|---|---|\n${weak
    .map((r) => `| ${r.task_id} | ${r.level} | ${r.area} | ${r.task_type} | ${r.baseline ?? '—'} | ${r.baseline_source} |`)
    .join('\n')}`;
  report += `\n\nNguồn: \`manual\` = baseline_min tự ước lượng trong CSV · \`l0-area\` = median L0 cùng area, khác task_type · \`none\` = bị loại khỏi Automation %.`;
}
const single = singleSampleBaselines(rows);
if (single.length) {
  report += `\n\n⚠️ ${single.length} task có baseline lấy từ **chỉ 1 task L0** (${single
    .map((r) => r.task_id)
    .join(', ')}): một task L0 nhanh hay chậm bất thường sẽ kéo lệch Automation % của các task này. Làm thêm task L0 cùng area + task_type để median đáng tin hơn.`;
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
