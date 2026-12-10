import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';
import { CORE_PROTECTED, appOf, blockedPath, changedApps, lintTarget, protectedList, splitShell } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const guard = path.join(here, 'guard-protected-paths.mjs');
const CFG = '.claude/project.config.json';
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(here, rel), 'utf8'));
const python = readJson('fixtures/python-single.config.json');
const threeApps = readJson('fixtures/three-apps.config.json');
const shoplab = loadConfig(repoRoot).config;
const shoplabList = protectedList(shoplab);
const root = '/repo';

const dirs = [];
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tempDir = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-lib-'));
  dirs.push(d);
  return d;
};

test('D1: protectedList is CORE_PROTECTED plus the config paths, without duplicates', () => {
  const list = protectedList(python);
  assert.deepEqual(list.slice(0, CORE_PROTECTED.length), CORE_PROTECTED);
  assert.equal(new Set(list).size, list.length);
  for (const p of python.protectedPaths) assert.ok(list.includes(p), p);
});

test('AC1: blockedPath blocks writes to protected paths', () => {
  const blocked = [
    "sed -i 's/main/master/' .github/workflows/ci.yml",
    'echo x >> governance/scope-charter.md',
    'cat a > .claude/settings.json',
    'rm apps/api/src/database/migrations/1700-Init.ts',
    'echo row | tee -a evidence/kpi/kpi-log.csv',
    'git checkout -- governance/permission-matrix.md',
    'cp .env.example .env',
    'cat a > ".claude/settings.json"',
    'pnpm kpi &> evidence/kpi/report.md',
    'ls && rm governance/scope-charter.md',
    "find . -name '*.yml' | xargs rm .github/workflows/ci.yml",
    "perl -pi -e 's/a/b/' governance/scope-charter.md",
    'cat a > .claude/project.config.json',
    'sed -i s/a/b/ .claude/project.config.json',
  ];
  for (const c of blocked) assert.ok(blockedPath(c, shoplabList), c);
});

test('AC1: the kit folder is protected even when the config leaves it out', () => {
  const list = protectedList({ ...shoplab, protectedPaths: [] });
  for (const c of ['rm .claude/agent-kit/lib.mjs', 'git mv .claude/agent-kit/x y']) {
    assert.equal(blockedPath(c, list), '.claude/agent-kit/', c);
  }
  assert.equal(blockedPath('tee .claude/settings.local.json', list), '.claude/settings.local.json');
});

test('AC1: a protected folder spelled without its slash, or a folder that holds a protected path, is blocked', () => {
  // Regression (security review P1b): deleting the kit folder deleted the guard, and only `.claude/agent-kit/` matched.
  const blocked = [
    ['rm -rf .claude/agent-kit', '.claude/agent-kit/'],
    ['mv .claude/agent-kit /x', '.claude/agent-kit/'],
    ['git checkout -- .claude/agent-kit', '.claude/agent-kit/'],
    ['rm -rf ./.claude//agent-kit', '.claude/agent-kit/'],
    ['rm -rf /home/u/repo/.claude/agent-kit', '.claude/agent-kit/'],
    ['rm -rf .claude', '.claude/settings.json'],
    ['rm -rf governance', 'governance/'],
    ['mv apps/api/src/database /tmp/db', 'apps/api/src/database/migrations/'],
  ];
  for (const [c, hit] of blocked) assert.equal(blockedPath(c, shoplabList), hit, c);
  for (const c of ['cp a.txt .', 'rm -rf .claude/skills/old-skill', 'rm -rf apps/api/dist', 'mv ../x y', 'rm -rf .github/cache']) {
    assert.equal(blockedPath(c, shoplabList), null, c);
  }
});

test('AC1: blockedPath ignores protected paths in quoted text and in read-only commands', () => {
  // Regression: these were blocked because the whole command was scanned as one string, which
  // would stop the AI Review agent from posting its verdict on PRs that touch these paths.
  const allowed = [
    'gh pr comment 1 --body "Rename main -> .github/workflows/ci.yml looks fine"',
    'gh pr comment 1 --body "> governance/permission-matrix.md: ok"',
    'gh pr comment 1 --body "the guard does not rm or cp into governance/ yet"',
    'rm -rf node_modules && cat .github/workflows/ci.yml',
    'echo "x > .claude/settings.json" | grep settings',
    'grep -rn master .github/workflows governance/ 2>/dev/null | head',
    'cat governance/scope-charter.md',
    'grep -rn main .github/workflows 2>&1',
    'git diff master...HEAD -- governance/',
    'pnpm typeorm migration:generate src/database/migrations/AddCategory',
    'pnpm test > /dev/null 2>&1',
    'node scripts/kpi-report.mjs evidence/kpi/kpi-log.csv --out evidence/L5/kpi-report.md',
    'cat .claude/project.config.json',
  ];
  for (const c of allowed) assert.equal(blockedPath(c, shoplabList), null, c);
});

test('D2: with a null list every write is blocked and reads still run', () => {
  for (const c of ['echo x > src/a.py', 'rm README.md', 'sed -i s/a/b/ x', 'git checkout -- x', 'ls | tee out']) {
    assert.ok(blockedPath(c, null), c);
  }
  for (const c of ['cat README.md', 'git status', 'node .claude/agent-kit/doctor.mjs', 'ls > /dev/null', 'ls 2>/dev/null']) {
    assert.equal(blockedPath(c, null), null, c);
  }
});

test('splitShell separates commands, de-quotes words and finds redirect targets', () => {
  assert.deepEqual(splitShell(`a 'b c' && d "e>f" 2>&1 >> out.txt | g`), [
    { words: ['a', 'b c'], redirects: [] },
    { words: ['d', 'e>f'], redirects: ['out.txt'] },
    { words: ['g'], redirects: [] },
  ]);
});

test('AC5: lintTarget keeps the ShopLab lint scope', () => {
  const t = lintTarget(shoplab, root, '/repo/apps/api/src/cart/cart.service.ts');
  assert.deepEqual(t, {
    app: 'api', appDir: path.join(root, 'apps/api'), file: 'src/cart/cart.service.ts',
    command: ['node_modules/.bin/eslint', '--no-warn-ignored', 'src/cart/cart.service.ts'],
  });
  assert.equal(lintTarget(shoplab, root, '/repo/apps/api/test/cart.e2e-spec.ts').file, 'test/cart.e2e-spec.ts');
  assert.equal(lintTarget(shoplab, root, 'apps/web/src/pages/Cart.tsx').app, 'web');
  assert.equal(lintTarget(shoplab, root, '/repo/apps/web/e2e/checkout.spec.ts').app, 'web');
  for (const f of ['/repo/README.md', '/repo/apps/api/src/x.tsx', '/repo/apps/web/vite.config.ts', '/repo/scripts/a.mjs']) {
    assert.equal(lintTarget(shoplab, root, f), null, f);
  }
});

test('AC5: lintTarget follows each fixture config', () => {
  assert.deepEqual(lintTarget(python, root, 'src/a.py').command, ['ruff', 'check', 'src/a.py']);
  assert.equal(lintTarget(python, root, 'setup.py'), null);
  const go = lintTarget(threeApps, root, '/repo/services/api/internal/x.go');
  assert.deepEqual([go.app, go.appDir, go.command], ['api', path.join(root, 'services/api'), ['gofmt', '-l', 'internal/x.go']]);
  assert.equal(lintTarget(threeApps, root, 'web/src/A.tsx'), null, 'web has no lintFile');
  assert.equal(lintTarget(python, root, '/elsewhere/src/a.py'), null, 'outside the repo');
});

test('D4: appOf picks the longest app path and rejects paths outside the repo', () => {
  const overlap = {
    apps: [
      { name: 'root', path: '.', sources: { dirs: ['src/'], exts: ['.ts'] } },
      { name: 'web', path: 'web', sources: { dirs: ['src/'], exts: ['.ts'] } },
    ],
  };
  assert.equal(appOf(overlap, 'web/src/a.ts').app.name, 'web');
  assert.equal(appOf(overlap, 'src/a.ts').app.name, 'root');
  assert.equal(appOf(overlap, 'web/a.ts'), null, 'web owns it, but it is outside web sources');
  assert.equal(appOf(overlap, '../x'), null);
  assert.equal(appOf(overlap, '../src/a.ts'), null);
});

test('AC7: changedApps reads porcelain with renames and untracked files, only for apps with a typecheck', () => {
  const out = [' M apps/api/src/a.ts', '?? apps/web/src/B.tsx', 'R  apps/api/x.ts -> apps/api/src/y.ts', ' M apps/web/README.md'].join('\n');
  assert.deepEqual(changedApps(shoplab, out), ['api', 'web']);
  assert.deepEqual(changedApps(shoplab, 'R  apps/api/src/y.ts -> apps/api/x.ts\n'), []);
  assert.deepEqual(changedApps(shoplab, ' M README.md\n M apps/web/vite.config.ts\n'), []);
  assert.deepEqual(changedApps(threeApps, ' M services/api/internal/x.go\n'), [], 'api has no typecheck');
  assert.deepEqual(changedApps(threeApps, '?? services/worker/worker/a.py\n M web/src/A.tsx\n'), ['web', 'worker']);
  assert.deepEqual(changedApps(python, ' M src/a.py\n'), ['app']);
});

// The guard through spawn, against a temp repo holding the given config text.
const runGuard = (command, { configText, env = {}, input } = {}) => {
  const dir = tempDir();
  if (configText !== undefined) {
    fs.mkdirSync(path.join(dir, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(dir, CFG), configText);
  }
  return spawnSync(process.execPath, [guard], {
    input: input ?? JSON.stringify({ tool_input: { command } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir, ...env },
    encoding: 'utf8',
  });
};

test('AC3: each fixture config protects its own paths', () => {
  const cases = [
    [python, 'rm migrations/0001.py', 2],
    [threeApps, 'cp x services/api/migrations/a.sql', 2],
    [shoplab, 'rm apps/api/src/database/migrations/1700-Init.ts', 2],
    [python, 'rm src/app.py', 0], [threeApps, 'rm src/app.py', 0], [shoplab, 'rm src/app.py', 0],
  ];
  for (const [config, command, status] of cases) {
    const r = runGuard(command, { configText: JSON.stringify(config) });
    assert.equal(r.status, status, `${command}: ${r.stderr}`);
    if (status === 2) assert.match(r.stderr, /only a human may change/);
  }
});

test('AC2: an unusable config makes the guard fail closed', () => {
  const placeholder = JSON.stringify({ ...python, baseBranch: '<branch>' });
  for (const configText of [undefined, '{', JSON.stringify({ ...python, bogus: 1 }), placeholder]) {
    for (const c of ['echo x > src/a.py', 'rm README.md', 'sed -i s/a/b/ x']) {
      const r = runGuard(c, { configText });
      assert.equal(r.status, 2, `${configText} / ${c}`);
      assert.match(r.stderr, /\.claude\/project\.config\.json/);
      assert.match(r.stderr, /node \.claude\/agent-kit\/doctor\.mjs/);
    }
    for (const c of ['cat README.md', 'git status', 'node .claude/agent-kit/doctor.mjs', 'ls > /dev/null']) {
      assert.equal(runGuard(c, { configText }).status, 0, `${configText} / ${c}`);
    }
  }
});

test('AC2: stdin that is not JSON exits 2', () => {
  const r = runGuard('', { configText: JSON.stringify(python), input: 'not json' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /the guard failed/);
});

test('AC2: a missing or broken kit module makes the guard exit 2, not 1', () => {
  // Regression (security review P1b): static imports crashed with exit 1 before the catch, which Claude Code ignores.
  for (const configModule of [undefined, 'export const loadConfig = ;\n']) {
    const kit = tempDir();
    fs.copyFileSync(guard, path.join(kit, 'guard-protected-paths.mjs'));
    if (configModule !== undefined) fs.writeFileSync(path.join(kit, 'config.mjs'), configModule);
    const r = spawnSync(process.execPath, [path.join(kit, 'guard-protected-paths.mjs')], {
      input: JSON.stringify({ tool_input: { command: 'cat README.md' } }), encoding: 'utf8',
    });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /the guard failed/);
  }
});

test('AC4: without CLAUDE_PROJECT_DIR the guard reads the config of the repo that contains it', () => {
  // An empty CLAUDE_PROJECT_DIR counts as unset; the temp dir has no config, so reading it would fail closed.
  const r = runGuard('rm src/app.py', { env: { CLAUDE_PROJECT_DIR: '' } });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(runGuard('rm governance/x.md', { env: { CLAUDE_PROJECT_DIR: '' } }).status, 2);
});

test('AC10: hook code is neutral and imports only node: modules and kit files', () => {
  const files = [path.join(here, 'lib.mjs'), guard,
    path.join(repoRoot, '.claude/hooks/lint-file.mjs'), path.join(repoRoot, '.claude/hooks/check-on-stop.mjs')];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(src, /shoplab|apps\//i, f);
    const kit = path.dirname(f) === here ? /^(node:|\.\/[\w-]+\.mjs$)/ : /^(node:|\.\.\/agent-kit\/[\w-]+\.mjs$)/;
    // Static imports and string-literal import() (the guard loads kit modules inside its try); nothing computed.
    const specifiers = [...src.matchAll(/(?:\bfrom\s*|\bimport\(\s*)['"]([^'"]+)['"]/g)];
    assert.ok(specifiers.length > 0, f);
    for (const [, s] of specifiers) assert.match(s, kit, `${f}: ${s}`);
    assert.doesNotMatch(src, /\brequire\s*\(|\bimport\(\s*[^'"\s]/, f);
  }
});
