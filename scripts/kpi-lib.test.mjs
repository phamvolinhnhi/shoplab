import { test } from 'node:test';
import assert from 'node:assert/strict';
import { median, parseCsv, resolveBaselines, singleSampleBaselines, summarise } from './kpi-lib.mjs';

const row = (o) => ({
  level: 'L0', area: 'api', task_type: 'feature', baseline_min: '', human_min: '0', agent_min: '0',
  cost_usd: '0', ci_attempts: '1', review_rounds: '1', human_code_edits: 'no', escalated: 'no',
  merged: 'yes', reverted: 'no', task_id: 'X', ...o,
});

test('median handles odd, even and empty input', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([]), null);
});

test('L0 row uses its own human time, ignoring the CSV estimate', () => {
  const [r] = resolveBaselines([row({ human_min: '120', baseline_min: '999' })]);
  assert.deepEqual([r.baseline, r.baseline_source], [120, 'l0-self']);
});

test('later level uses median L0 of same area + task_type, overriding the estimate', () => {
  const rows = resolveBaselines([
    row({ human_min: '100' }),
    row({ human_min: '140' }),
    row({ level: 'L5', human_min: '10', baseline_min: '500' }),
  ]);
  assert.deepEqual([rows[2].baseline, rows[2].baseline_source], [120, 'l0-type']);
});

test('falls back to manual estimate, then same-area median, then none', () => {
  const rows = resolveBaselines([
    row({ human_min: '90' }),
    row({ level: 'L5', task_type: 'bug', baseline_min: '60' }),
    row({ level: 'L5', task_type: 'bug' }),
    row({ level: 'L5', area: 'web', task_type: 'bug' }),
  ]);
  assert.deepEqual(rows.slice(1).map((r) => r.baseline_source), ['manual', 'l0-area', 'none']);
  assert.deepEqual(rows.slice(1).map((r) => r.baseline), [60, 90, null]);
});

test('--manual-baseline keeps the CSV value when present', () => {
  const rows = resolveBaselines(
    [row({ human_min: '100' }), row({ level: 'L5', baseline_min: '500' })],
    { manual: true },
  );
  assert.deepEqual([rows[1].baseline, rows[1].baseline_source], [500, 'manual']);
});

test('automation % excludes rows without a baseline instead of dividing by a fake 1', () => {
  const s = summarise(
    resolveBaselines([
      row({ level: 'L5', area: 'web', human_min: '10', baseline_min: '100' }),
      row({ level: 'L5', area: 'docs', human_min: '50' }),
    ]),
  );
  assert.equal(s['Automation %'], '90%');
  assert.equal(s._unmeasured, 1);
  assert.equal(summarise(resolveBaselines([row({ level: 'L5', area: 'web' })]))['Automation %'], 'n/a');
});

test('baseline_n counts the L0 tasks behind a median; single-sample baselines are flagged', () => {
  const rows = resolveBaselines([
    row({ task_id: 'B-01', human_min: '100' }),
    row({ task_id: 'B-02', task_type: 'bug', human_min: '30' }),
    row({ task_id: 'B-03', task_type: 'bug', human_min: '50' }),
    row({ task_id: 'B-20', level: 'L5' }),
    row({ task_id: 'B-21', level: 'L5', task_type: 'bug' }),
    row({ task_id: 'B-22', level: 'L5', task_type: 'refactor' }),
  ]);
  assert.deepEqual(rows.map((r) => r.baseline_n), [null, null, null, 1, 2, 3]);
  assert.deepEqual(singleSampleBaselines(rows).map((r) => r.task_id), ['B-20']);
});

test('parseCsv maps header to values', () => {
  assert.deepEqual(parseCsv('a,b\n1, 2\n'), [{ a: '1', b: '2' }]);
});
