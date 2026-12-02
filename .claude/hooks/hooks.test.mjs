import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockedPath, changedApps, lintTarget } from './lib.mjs';

const root = '/repo';

test('lintTarget follows each app lint script', () => {
  assert.equal(lintTarget(root, '/repo/apps/api/src/cart/cart.service.ts').app, 'api');
  assert.equal(lintTarget(root, '/repo/apps/api/test/cart.e2e-spec.ts').file, 'test/cart.e2e-spec.ts');
  assert.equal(lintTarget(root, 'apps/web/src/pages/Cart.tsx').app, 'web');
  assert.equal(lintTarget(root, '/repo/apps/web/e2e/checkout.spec.ts').app, 'web');
});

test('lintTarget skips files outside lint scope', () => {
  for (const f of ['/repo/README.md', '/repo/apps/api/src/x.tsx', '/repo/apps/web/vite.config.ts', '/repo/scripts/a.mjs']) {
    assert.equal(lintTarget(root, f), null, f);
  }
});

test('changedApps reads git porcelain, incl. renames and untracked', () => {
  const out = [' M apps/api/src/a.ts', '?? apps/web/src/B.tsx', 'R  apps/api/x.ts -> apps/api/y.ts', ' M apps/web/README.md'].join('\n');
  assert.deepEqual(changedApps(out), ['api', 'web']);
  assert.deepEqual(changedApps(' M README.md\n'), []);
});

test('blockedPath blocks writes to protected paths', () => {
  const blocked = [
    "sed -i 's/main/master/' .github/workflows/ci.yml",
    'echo x >> governance/scope-charter.md',
    'cat a > .claude/settings.json',
    'rm apps/api/src/database/migrations/1700-Init.ts',
    'echo row | tee -a evidence/kpi/kpi-log.csv',
    'git checkout -- governance/permission-matrix.md',
    'cp .env.example .env',
  ];
  for (const c of blocked) assert.ok(blockedPath(c), c);
});

test('blockedPath allows reads and new migrations', () => {
  const allowed = [
    'cat governance/scope-charter.md',
    'grep -rn main .github/workflows 2>&1',
    'git diff master...HEAD -- governance/',
    'pnpm typeorm migration:generate src/database/migrations/AddCategory',
    'pnpm test > /dev/null 2>&1',
    'node scripts/kpi-report.mjs evidence/kpi/kpi-log.csv --out evidence/L5/kpi-report.md',
  ];
  for (const c of allowed) assert.equal(blockedPath(c), null, c);
});
