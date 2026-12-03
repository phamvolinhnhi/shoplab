// Pure helpers for scripts/kpi-report.mjs (tested in scripts/kpi-lib.test.mjs).

export const LEVELS = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'];

export const yes = (v) => ['yes', 'y', 'true', '1'].includes(String(v).toLowerCase());
export const num = (v) => Number(v) || 0;
const pct = (x) => `${Math.round(x * 100)}%`;
const ratio = (a, b) => (b ? a / b : 0);
const isL0 = (r) => String(r.level).toUpperCase() === 'L0';
const hasValue = (v) => v !== undefined && String(v).trim() !== '' && Number.isFinite(Number(v));

export function parseCsv(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  const cols = header.split(',');
  return lines
    .filter(Boolean)
    .map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v.trim()])));
}

export function median(values) {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Baseline = "how long would a human need without AI". Self-estimates are the weakest part of
 * the KPI story, so the baseline is measured from L0 work whenever possible:
 *   1. L0 row                         -> its own human_min           (source: l0-self)
 *   2. median L0 human_min, same area + task_type                    (source: l0-type)
 *   3. baseline_min written in the CSV (manual estimate)              (source: manual)
 *   4. median L0 human_min, same area                                 (source: l0-area)
 *   5. nothing                        -> excluded from automation %   (source: none)
 * With { manual: true } the CSV value wins whenever present (old behaviour).
 * Returns new rows with `baseline` (number | null), `baseline_source` and `baseline_n` (how many
 * L0 tasks the median came from, for l0-type / l0-area; otherwise null).
 */
export function resolveBaselines(rows, { manual = false } = {}) {
  const l0 = rows.filter(isL0);
  const l0Mins = (pred) => l0.filter(pred).map((r) => num(r.human_min));

  return rows.map((r) => {
    const csv = hasValue(r.baseline_min) ? num(r.baseline_min) : null;
    const sameType = l0Mins((x) => x.area === r.area && x.task_type === r.task_type);
    const sameArea = l0Mins((x) => x.area === r.area);
    let [baseline, source, n] = [null, 'none', null];
    if (manual && csv !== null) [baseline, source] = [csv, 'manual'];
    else if (isL0(r)) [baseline, source] = [num(r.human_min), 'l0-self'];
    else if (sameType.length) [baseline, source, n] = [median(sameType), 'l0-type', sameType.length];
    else if (csv !== null) [baseline, source] = [csv, 'manual'];
    else if (sameArea.length) [baseline, source, n] = [median(sameArea), 'l0-area', sameArea.length];
    return { ...r, baseline, baseline_source: source, baseline_n: n };
  });
}

/** Rows whose baseline is the "median" of a single L0 task: one task decides their automation %. */
export function singleSampleBaselines(rows) {
  return rows.filter((r) => r.baseline_n === 1);
}

/** L0 medians per area + task_type, for the report's baseline section. */
export function l0Medians(rows) {
  const groups = new Map();
  for (const r of rows.filter(isL0)) {
    const key = `${r.area}|${r.task_type}`;
    groups.set(key, [...(groups.get(key) ?? []), num(r.human_min)]);
  }
  return [...groups].map(([key, mins]) => {
    const [area, task_type] = key.split('|');
    return { area, task_type, n: mins.length, median: median(mins) };
  });
}

/** Expects rows that went through resolveBaselines. */
export function summarise(rs) {
  const merged = rs.filter((r) => yes(r.merged));
  const measured = rs.filter((r) => r.baseline !== null && r.baseline > 0);
  const base = measured.reduce((s, r) => s + r.baseline, 0);
  const human = measured.reduce((s, r) => s + num(r.human_min), 0);
  const agent = measured.reduce((s, r) => s + num(r.agent_min), 0);
  const ciRuns = merged.filter((r) => num(r.ci_attempts) > 0);
  const sum = (xs, k) => xs.reduce((s, r) => s + num(r[k]), 0);
  const automation = base ? 1 - human / base : null;
  const fromL0 = rs.filter((r) => r.baseline_source.startsWith('l0')).length;
  return {
    Tasks: rs.length,
    Merged: merged.length,
    'Avg human min': (sum(rs, 'human_min') / rs.length).toFixed(0),
    'Automation %': automation === null ? 'n/a' : pct(automation),
    'Time saving %': base ? pct(1 - (human + agent) / base) : 'n/a',
    'No-touch rate': pct(ratio(merged.filter((r) => !yes(r.human_code_edits)).length, merged.length)),
    'CI first-pass': pct(ratio(ciRuns.filter((r) => num(r.ci_attempts) === 1).length, ciRuns.length)),
    'Avg review rounds': ratio(sum(merged, 'review_rounds'), merged.length).toFixed(1),
    'Avg cost $': (sum(rs, 'cost_usd') / rs.length).toFixed(2),
    Escalation: pct(ratio(rs.filter((r) => yes(r.escalated)).length, rs.length)),
    Revert: pct(ratio(merged.filter((r) => yes(r.reverted)).length, merged.length)),
    'Baseline from L0': `${fromL0}/${rs.length}`,
    _automation: automation,
    _unmeasured: rs.length - measured.length,
  };
}
