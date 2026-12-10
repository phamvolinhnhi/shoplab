import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';
import { covers, readVersion, renderPrint, runDoctor } from './doctor.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const doctorPath = path.join(here, 'doctor.mjs');
const CFG = '.claude/project.config.json';
const VERSION = '.claude/agent-kit/VERSION';
const C = `${CFG} `;
const SETTINGS = '.claude/settings.json';
const AGENT_WF = '.github/workflows/agent.yml';
const REVIEW_WF = '.github/workflows/review.yml';
const OWNERS = '.github/CODEOWNERS';
const LINE = /^(error|warning): \S+( [\w.$[\]]+)?: .+\. Fix: .+$/;
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(here, rel), 'utf8'));
const python = readJson('fixtures/python-single.config.json');
const threeApps = readJson('fixtures/three-apps.config.json');
const shoplab = loadConfig(repoRoot).config;
const changed = (base, change) => { const c = structuredClone(base); change(c); return c; };

const dirs = [];
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tempDir = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-doctor-'));
  dirs.push(d);
  return d;
};
const write = (file, text, mode) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  if (mode) fs.chmodSync(file, mode);
};

// Builds a repo that satisfies `config`, written with Node fs only. `skip` leaves out every item whose
// key equals a skip entry or lies under it, so each "wrong" repo differs from a clean one by one thing.
function makeRepo(config, { skip = [] } = {}) {
  const dir = tempDir();
  const skipped = [].concat(skip);
  const isSkipped = (key) => skipped.some((s) => key === s || key.startsWith(s.endsWith('/') ? s : `${s}/`));
  const make = (rel, kind, { text = '# test\n', key = rel } = {}) => {
    if (isSkipped(key)) return;
    if (kind === 'dir') fs.mkdirSync(path.join(dir, rel), { recursive: true });
    else write(path.join(dir, rel), text, kind === 'exe' ? 0o755 : undefined);
  };
  const command = (cmd, base) => make(cmd.includes('/') ? path.posix.join(base, cmd) : `bin/${cmd}`, 'exe');
  make(CFG, 'file', { text: JSON.stringify(config, null, 2) });
  make(VERSION, 'file', { text: fs.readFileSync(path.join(repoRoot, VERSION), 'utf8') });
  for (const p of config.docs) make(p, 'file');
  for (const app of config.apps) {
    make(app.path, 'dir');
    for (const p of app.docs ?? []) make(p, 'file');
    for (const cmd of Object.values(app.checks ?? {})) command(cmd[0], app.path);
  }
  for (const p of config.securityPaths ?? []) {
    if (p.endsWith('/')) make(p, 'dir');
    else make(`${p}.md`, 'file', { key: p });
  }
  for (const cmd of config.fullCheck) command(cmd[0], '.');
  for (const r of config.reviews ?? []) make(`.claude/skills/${r.skill}/SKILL.md`, 'file');
  // Sync files come last and from renderPrint: folders first, because a protected path is a folder rule only
  // when it is a folder on disk. agent.yml edits code (folded block, list broken at a comma); review.yml is read-only.
  make('.github/workflows', 'dir');
  for (const p of config.protectedPaths) if (p.endsWith('/')) make(p, 'dir');
  const tools = `Edit,Write,Read,${renderPrint('allowed-tools', config, dir).trim()}`;
  const cut = tools.indexOf(',', tools.length / 2) + 1;
  const step = (list) => 'jobs:\n  run:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: anthropics/claude-code-action@v1\n'
    + `        with:\n          claude_args: >-\n            --max-turns 30\n            --allowedTools "${list}"\n`;
  make(AGENT_WF, 'file', { text: step(`${tools.slice(0, cut)}\n            ${tools.slice(cut)}`) });
  make(REVIEW_WF, 'file', { text: step('Read,Grep,Glob') });
  make(SETTINGS, 'file', { text: renderPrint('settings', config, dir) });
  make(OWNERS, 'file', { text: renderPrint('codeowners', config, dir) });
  return { dir, pathEnv: path.join(dir, 'bin') };
}
const doctor = (config, { skip, tweak } = {}) => {
  const { dir, pathEnv } = makeRepo(config, { skip });
  if (tweak) tweak(dir);
  return runDoctor(dir, { pathEnv });
};

test('AC9: the ShopLab, python-single and three-apps configs give no findings in a repo built from them', () => {
  assert.ok(shoplab, 'the real ShopLab config must load');
  for (const config of [shoplab, python, threeApps]) assert.deepEqual(doctor(config), { errors: [], warnings: [] });
});

const NOT_FILE = 'is not a file. Fix: create it or remove it from the list';
const NOT_DIR = 'is not a directory. Fix: point path at the app folder, relative to the repo root';
const NO_MATCH = 'matches no file or folder. Fix: correct the prefix or remove it';
const NOT_ON_PATH = 'was not found on PATH. Fix: install it (this is expected before dependencies are installed)';
const NOT_EXE = 'Fix: install dependencies or correct the path';
const CORE = 'is a core agent-kit skill. Fix: point reviews at a project review skill with its own name';
const NO_SKILL = 'does not exist. Fix: create the skill or correct the name';
const NO_CONFIG = 'file not found. Fix: create it from the agent-kit template and fill in every value';
const NO_VERSION = `${VERSION}: file not found. Fix: copy VERSION from the agent-kit release you use; do not edit it`;
const ALLOWED_TOP = 'baseBranch, docs, limits, apps, fullCheck, protectedPaths, '
  + 'schemaVersion, $schema, reviews, securityPaths';
const withLint = (cmd) => changed(threeApps, (c) => { c.apps[2].checks.lint = [cmd, '.']; });
const withFullCheck = (cmd) => changed(threeApps, (c) => { c.fullCheck = [[cmd]]; });
const chmod = (rel, mode) => (dir) => fs.chmodSync(path.join(dir, rel), mode);
const touch = (rel, mode) => (dir) => write(path.join(dir, rel), '#!/bin/sh\n', mode);

// [title, config, { skip, tweak }, expected errors, expected warnings]
const cases = [
  // AC1 + AC3: an invalid config reports only config errors, even though AGENTS.md is missing too.
  ['an unknown top-level key', { ...threeApps, bogus: 1 }, { skip: 'AGENTS.md' },
    [`${C}bogus: is not a known key. Fix: use only ${ALLOWED_TOP}`], []],
  ['a missing config file', threeApps, { skip: CFG }, [`${CFG}: ${NO_CONFIG}`], []],
  ['schemaVersion 2', { ...threeApps, schemaVersion: 2 }, {},
    [`${C}schemaVersion: 2 is not a supported version. Fix: set it to one of: 1`], []],
  ['a placeholder', { ...threeApps, baseBranch: '<base>' }, {},
    [`${C}baseBranch: "<base>" still contains a placeholder. Fix: replace <...> with the real value`], []],
  ['a missing docs file', threeApps, { skip: 'docs/architecture.md' },
    [`${C}docs[1]: "docs/architecture.md" ${NOT_FILE}`], []],
  ['a missing app docs file', threeApps, { skip: 'services/api/AGENTS.md' },
    [`${C}apps[0].docs[0]: "services/api/AGENTS.md" ${NOT_FILE}`], []],
  ['a missing app folder', threeApps, { skip: 'services/worker' },
    [`${C}apps[1].path: "services/worker" ${NOT_DIR}`], []],
  ['a missing securityPaths folder', threeApps, { skip: 'services/api/internal/auth/' },
    [`${C}securityPaths[0]: "services/api/internal/auth/" ${NO_MATCH}`], []],
  ['a file-name prefix in securityPaths that matches a file', changed(threeApps, (c) => {
    c.securityPaths = ['web/src/pages/CartPage'];
  }), {}, [], []],
  ['a file-name prefix in securityPaths that matches no file', changed(threeApps, (c) => {
    c.securityPaths = ['web/src/pages/CartPage'];
  }), { skip: 'web/src/pages/CartPage', tweak: touch('web/src/pages/OrdersPage.tsx') },
  [`${C}securityPaths[0]: "web/src/pages/CartPage" ${NO_MATCH}`], []],
  ['a missing review skill', threeApps, { skip: '.claude/skills/ui-review' },
    [`${C}reviews[1].skill: ".claude/skills/ui-review/SKILL.md" ${NO_SKILL}`], []],
  ['a review skill named like a core skill', changed(threeApps, (c) => { c.reviews[1].skill = 'escalate'; }), {},
    [`${C}reviews[1].skill: "escalate" ${CORE}`], []],
  // AC6: the full core-name scan is deferred to P5.
  ['an unreferenced project skill named like a core skill', threeApps,
    { tweak: touch('.claude/skills/escalate/SKILL.md') }, [], []],
  ['a missing VERSION', threeApps, { skip: VERSION }, [NO_VERSION], []],
  // AC5: bare names come from pathEnv only, one warning per location.
  ['a bare command that is not on pathEnv', threeApps, { skip: 'bin/make' }, [],
    [`${C}fullCheck[0][0]: "make" ${NOT_ON_PATH}`, `${C}fullCheck[1][0]: "make" ${NOT_ON_PATH}`]],
  ['a path command present only at the repo root', withLint('node_modules/.bin/eslint'),
    { skip: 'web/node_modules', tweak: touch('node_modules/.bin/eslint', 0o755) }, [],
    [`${C}apps[2].checks.lint[0]: "node_modules/.bin/eslint" is not an executable file in "web". ${NOT_EXE}`]],
  ['a path command without the execute bit', withLint('node_modules/.bin/eslint'),
    { tweak: chmod('web/node_modules/.bin/eslint', 0o644) }, [],
    [`${C}apps[2].checks.lint[0]: "node_modules/.bin/eslint" is not an executable file in "web". ${NOT_EXE}`]],
  ['a fullCheck path command resolved from the repo root', withFullCheck('scripts/check.sh'), {}, [], []],
  ['a fullCheck path command present only under an app path', withFullCheck('scripts/check.sh'),
    { skip: 'scripts', tweak: touch('web/scripts/check.sh', 0o755) }, [],
    [`${C}fullCheck[0][0]: "scripts/check.sh" is not an executable file in the repo root. ${NOT_EXE}`]],
];
for (const [title, config, opts, errors, warnings] of cases) {
  test(`AC1: ${title} gives exactly the expected findings`, () => {
    assert.deepEqual(doctor(config, opts), { errors, warnings });
  });
}

test('AC3: a missing app folder skips its path-style commands but still looks up bare names', () => {
  const config = changed(threeApps, (c) => { c.apps[1].checks.lintFile = ['.venv/bin/ruff', 'check', '{file}']; });
  const { dir, pathEnv } = makeRepo(config, { skip: ['services/worker', 'bin/mypy'] });
  assert.deepEqual(runDoctor(dir, { pathEnv }), {
    errors: [`${C}apps[1].path: "services/worker" ${NOT_DIR}`],
    warnings: [`${C}apps[1].checks.typecheck[0]: "mypy" ${NOT_ON_PATH}`],
  });
});

test('AC3: an invalid config with a missing VERSION reports only config and VERSION errors', () => {
  const config = changed(threeApps, (c) => { c.limits.maxLines = 0; });
  const result = doctor(config, { skip: [VERSION, 'AGENTS.md', 'services/worker', 'bin'] });
  assert.deepEqual(result, {
    errors: [`${C}limits.maxLines: must be a positive integer. Fix: write a whole number such as 3`, NO_VERSION],
    warnings: [],
  });
});

test('AC4: runDoctor never throws and returns an error for a broken project dir', () => {
  const missing = path.join(os.tmpdir(), `agent-kit-doctor-nonexistent-${process.pid}`);
  assert.deepEqual(runDoctor(missing, { pathEnv: '' }), {
    errors: [`${missing}: is not a directory. Fix: pass the repo root with --project <dir>`], warnings: [],
  });
  const empty = tempDir();
  assert.deepEqual(runDoctor(empty, { pathEnv: '' }), { errors: [`${CFG}: ${NO_CONFIG}`, NO_VERSION], warnings: [] });

  const configIsDir = tempDir();
  fs.mkdirSync(path.join(configIsDir, CFG), { recursive: true });
  const r1 = runDoctor(configIsDir, { pathEnv: '' });
  assert.equal(r1.errors.length, 2, r1.errors.join('\n'));
  assert.match(r1.errors[0], /^\.claude\/project\.config\.json: cannot be read \(.*EISDIR.*\)\. Fix: /);

});

const VERSION_FIX = 'Fix: copy VERSION again from the kit release; do not edit it';
const versionCases = [
  ['a version that is not X.Y.Z', 'version: 1.0\ncoreSkills: escalate\n',
    [`${VERSION} version: "1.0" is not a version like 1.2.3. ${VERSION_FIX}`]],
  ['no coreSkills', 'version: 0.1.0\n', [`${VERSION} coreSkills: is required. ${VERSION_FIX}`]],
  ['an empty coreSkills', 'version: 0.1.0\ncoreSkills: , \n', [`${VERSION} coreSkills: is required. ${VERSION_FIX}`]],
  ['an unknown key', '# c\n\nversion: 0.1.0\ncoreSkills: escalate\nsha256: abc\n',
    [`${VERSION} sha256: is not a known key (use only version, coreSkills). ${VERSION_FIX}`]],
  ['no version', 'coreSkills: escalate\n', [`${VERSION} version: is required. ${VERSION_FIX}`]],
];
for (const [title, text, errors] of versionCases) {
  test(`AC7: readVersion reports ${title}`, () => {
    const dir = tempDir();
    write(path.join(dir, VERSION), text);
    assert.deepEqual(readVersion(dir).errors, errors);
  });
}

test('AC7: readVersion reports a missing file and reads the real VERSION', () => {
  assert.deepEqual(readVersion(tempDir()), { version: null, coreSkills: [], errors: [NO_VERSION] });
  assert.deepEqual(readVersion(repoRoot), {
    version: '0.1.0',
    coreSkills: ['escalate', 'open-pr', 'fix-bug', 'write-tests', 'systematic-debugging',
      'verification-before-completion'],
    errors: [],
  });
});

const GUARD_MISSING = `${SETTINGS} hooks.PreToolUse: no Bash hook runs ".claude/agent-kit/guard-protected-paths.mjs" ending in "|| exit 2". `
  + 'Fix: add the hook from --print settings';

test('AC8: the real repo has no doctor errors', () => {
  assert.deepEqual(runDoctor(repoRoot).errors, []);
});

const cli = (args, { pathEnv, cwd } = {}) => spawnSync(process.execPath, [doctorPath, ...args], {
  encoding: 'utf8', cwd, env: pathEnv === undefined ? process.env : { ...process.env, PATH: pathEnv },
});
const outLines = (r) => r.stdout.trimEnd().split('\n');

test('AC2: the CLI prints errors, then warnings, then the summary, and exits 1 on any error', () => {
  const { dir, pathEnv } = makeRepo(threeApps, { skip: ['AGENTS.md', 'bin/make'] });
  const r = cli(['--project', dir], { pathEnv });
  assert.equal(r.status, 1, r.stderr);
  assert.deepEqual(outLines(r), [
    `error: ${C}docs[0]: "AGENTS.md" ${NOT_FILE}`,
    `warning: ${C}fullCheck[0][0]: "make" ${NOT_ON_PATH}`,
    `warning: ${C}fullCheck[1][0]: "make" ${NOT_ON_PATH}`,
    'agent-kit doctor: 1 errors, 2 warnings',
  ]);
  for (const line of outLines(r).slice(0, -1)) assert.match(line, LINE);
});

test('AC2: the CLI exits 0 with only warnings or no findings', () => {
  const warned = makeRepo(threeApps, { skip: 'bin/make' });
  const w = cli(['--project', warned.dir], { pathEnv: warned.pathEnv });
  assert.equal(w.status, 0, w.stderr);
  assert.equal(outLines(w).at(-1), 'agent-kit doctor: 0 errors, 2 warnings');
  for (const line of outLines(w).slice(0, -1)) assert.match(line, LINE);

  const clean = makeRepo(python);
  const ok = cli(['--project', clean.dir], { pathEnv: clean.pathEnv });
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.stdout, 'agent-kit doctor: 0 errors, 0 warnings\n');
});

test('AC2: an unknown argument or --project without a value exits 2 with usage on stderr', () => {
  for (const args of [['--bogus'], ['--project']]) {
    const r = cli(args);
    assert.equal(r.status, 2, args.join(' '));
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /Usage: node \.claude\/agent-kit\/doctor\.mjs \[--project <dir>\]/);
  }
});

test('D6: without --project the CLI checks the repo it lives in, whatever the cwd', () => {
  const r = cli([], { cwd: tempDir() });
  assert.equal(r.status, 0, r.stdout);
  assert.match(outLines(r).at(-1), /^agent-kit doctor: 0 errors, \d+ warnings$/);
});

test('AC12: doctor.mjs imports only node: built-ins and ./config.mjs, runs nothing, and is neutral', () => {
  const src = fs.readFileSync(doctorPath, 'utf8');
  const specifiers = [...src.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g),
    ...src.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)];
  assert.ok(specifiers.length > 0);
  for (const [, s] of specifiers) assert.match(s, /^(node:(?!child_process)|\.\/config\.mjs$)/);
  assert.doesNotMatch(src, /\b(?:import|require)\s*\(|child_process/);
  for (const f of ['doctor.mjs', 'project.config.schema.json', 'VERSION']) {
    assert.doesNotMatch(fs.readFileSync(path.join(here, f), 'utf8'), /shoplab|pnpm|apps\//i, f);
  }
});

// P1a-3: settings, workflows and CODEOWNERS. Every case starts from a clean three-apps repo and changes one item.
const THREE_DENY = [['.github/workflows', 'Edit(.github/workflows/**)'], ['governance/', 'Edit(governance/**)'],
  [SETTINGS, `Edit(${SETTINGS})`], [CFG, `Edit(${CFG})`], ['.claude/agent-kit/', 'Edit(.claude/agent-kit/**)'],
  ['services/api/migrations/', 'Edit(services/api/migrations/**)'], ['.env', 'Edit(**/.env*)'], ['.env', 'Read(**/.env)']];
const THREE_CMDS = ['go vet ./...', 'go test ./...', 'mypy worker', 'pytest -q', 'npm run lint', 'npm run typecheck',
  'npm test', 'make lint', 'make test'];
const DENY = ([p, rule]) => `${SETTINGS} permissions.deny: no rule "${rule}" for protected path "${p}". `
  + `Fix: add "${rule}" to permissions.deny`;
const ALLOW = (c) => `${SETTINGS} permissions.allow: no rule allows "${c}". Fix: add "Bash(${c}:*)" to permissions.allow`;
const TOOLS = (c) => `${AGENT_WF}: --allowedTools has no rule that allows "${c}". Fix: add Bash(${c}:*) to the list`;
const UNOWNED = (p, line, owner = '@OWNER', file = OWNERS) => `${file}: protected path "${p}" has no owner. `
  + `Fix: add the line "${line} ${owner}"`;
const NO_SETTINGS = `${SETTINGS}: file not found. Fix: create it; start from --print settings`;
const NO_OWNERS = 'CODEOWNERS: no file in .github/, the repo root or docs/. Fix: create .github/CODEOWNERS; start from --print codeowners';
const UNREADABLE = `${AGENT_WF}: cannot read the --allowedTools value. Fix: quote the comma-separated list`;

// Tweaks: each one asserts that the text it changes is there, so a case can never pass by changing nothing.
const edit = (rel, fn) => (dir) => write(path.join(dir, rel), fn(fs.readFileSync(path.join(dir, rel), 'utf8')));
const cut = (rel, text) => edit(rel, (t) => { assert.ok(t.includes(text), `${rel} lacks ${text}`); return t.replace(text, ''); });
const setRules = (list, fn) => edit(SETTINGS, (t) => {
  const s = JSON.parse(t);
  s.permissions[list] = fn(s.permissions[list]);
  return JSON.stringify(s, null, 2);
});
const dropRule = (list, rule) => setRules(list, (rules) => { assert.ok(rules.includes(rule), rule); return rules.filter((r) => r !== rule); });
const both = (...fns) => (dir) => fns.forEach((fn) => fn(dir));
const singleQuoted = edit(AGENT_WF, (t) => t.replace(/--allowedTools "([^"]*)"/, "--allowed-tools '$1'"));

// [AC, title, { skip, tweak }, expected errors, expected warnings]
const syncCases = [
  ...THREE_DENY.map((d) => ['AC1', `a missing deny rule ${d[1]}`, { tweak: dropRule('deny', d[1]) }, [DENY(d)], []]),
  ['AC1', 'Edit(**) alone in deny', { tweak: setRules('deny', () => ['Edit(**)']) }, THREE_DENY.map(DENY), []],
  ['AC3', 'a missing allow rule', { tweak: dropRule('allow', 'Bash(make test:*)') }, [], [ALLOW('make test')]],
  ['AC3', 'a Bash(P *) allow rule', { tweak: setRules('allow', (r) => [...r.filter((x) => x !== 'Bash(make test:*)'), 'Bash(make *)']) },
    [], []],
  ['AC4', 'a missing rule in the code-changing workflow', { tweak: cut(AGENT_WF, 'Bash(make test:*)') }, [], [TOOLS('make test')]],
  ['AC4', 'a read-only workflow that allows only some commands',
    { tweak: edit(REVIEW_WF, (t) => t.replace('Read,Grep,Glob', 'Read,Grep,Glob,Bash(git diff:*)')) }, [], []],
  ['AC4', "--allowed-tools in single quotes missing a rule", { tweak: both(singleQuoted, cut(AGENT_WF, 'Bash(make lint:*)')) },
    [], [TOOLS('make lint')]],
  ['AC4', 'an unquoted --allowedTools value', { tweak: edit(AGENT_WF, (t) => t.replaceAll('"', '')) }, [], [UNREADABLE]],
  ['AC5', 'a missing folder line', { tweak: cut(OWNERS, '/governance/ @OWNER\n') }, [], [UNOWNED('governance/', '/governance/')]],
  ['AC5', 'a missing line for a folder found on disk', { tweak: cut(OWNERS, '/.github/workflows/ @OWNER\n') }, [],
    [UNOWNED('.github/workflows', '/.github/workflows/')]],
  ['AC5', 'a missing file line', { tweak: cut(OWNERS, `/${CFG} @OWNER\n`) }, [], [UNOWNED(CFG, `/${CFG}`)]],
  ['AC5', 'a missing .env line', { tweak: cut(OWNERS, '.env* @OWNER\n') }, [], [UNOWNED('.env', '.env*')]],
  ['AC5', '.github/CODEOWNERS winning over a root CODEOWNERS', { tweak: both(cut(OWNERS, '/governance/ @OWNER\n'),
    (d) => write(path.join(d, 'CODEOWNERS'), '* @root\n')) }, [], [UNOWNED('governance/', '/governance/')]],
  ['AC5', 'docs/CODEOWNERS alone', { skip: OWNERS, tweak: (d) => write(path.join(d, 'docs/CODEOWNERS'), '* @d\n/governance/\n') },
    [], [UNOWNED('governance/', '/governance/', '@d', 'docs/CODEOWNERS')]],
  ['AC5', 'a root CODEOWNERS alone', { skip: OWNERS, tweak: (d) => write(path.join(d, 'CODEOWNERS'), '* @r\n') },
    [], []],
  ['AC5', 'no CODEOWNERS file', { skip: OWNERS }, [], [NO_OWNERS]],
  ['AC6', 'a missing settings.json, while workflow and CODEOWNERS findings still appear',
    { skip: SETTINGS, tweak: both(cut(AGENT_WF, 'Bash(make test:*)'), cut(OWNERS, '/governance/ @OWNER\n')) },
    [NO_SETTINGS], [TOOLS('make test'), UNOWNED('governance/', '/governance/')]],
  ['AC6', 'a settings.json whose deny and allow are not lists', { tweak: (d) => write(path.join(d, SETTINGS), '{"permissions":{"deny":"x"}}') },
    [...THREE_DENY.map(DENY), GUARD_MISSING], THREE_CMDS.map(ALLOW)],
];
for (const [ac, title, opts, errors, warnings] of syncCases) {
  test(`${ac}: ${title} gives exactly the expected findings`, () => {
    assert.deepEqual(doctor(threeApps, opts), { errors, warnings });
  });
}

// P1b D7: [title, hooks value (undefined = no hooks key), is the guard found]
const OLD_GUARD = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/guard-protected-paths.mjs"';
const KIT_GUARD = 'node "$CLAUDE_PROJECT_DIR/.claude/agent-kit/guard-protected-paths.mjs" || exit 2';
const pre = (matcher, command = KIT_GUARD) => ({ PreToolUse: [{ ...(matcher === undefined ? {} : { matcher }),
  hooks: [{ type: 'command', command }] }] });
const guardCases = [
  ['no hooks key', undefined, false],
  ['the old .claude/hooks/ guard path', pre('Bash', OLD_GUARD), false],
  ['an Edit matcher', pre('Edit'), false],
  ['a guard command without "|| exit 2"', pre('Bash', KIT_GUARD.replace(' || exit 2', '')), false],
  ['PreToolUse that is not a list', { PreToolUse: {} }, false],
  ['a Bash matcher', pre('Bash'), true],
  ['a * matcher', pre('*'), true],
  ['a Bash|Edit matcher', pre('Bash|Edit'), true],
  ['no matcher', pre(undefined), true],
];
for (const [title, hooks, isFound] of guardCases) {
  test(`D7: ${title} ${isFound ? 'counts as' : 'is not'} the guard hook`, () => {
    const tweak = edit(SETTINGS, (t) => {
      const s = JSON.parse(t);
      if (hooks === undefined) delete s.hooks; else s.hooks = hooks;
      return JSON.stringify(s);
    });
    assert.deepEqual(doctor(threeApps, { tweak }), { errors: isFound ? [] : [GUARD_MISSING], warnings: [] });
  });
}

test('AC6: a settings.json with invalid JSON gives one error and skips deny and allow', () => {
  const r = doctor(threeApps, { tweak: both((d) => write(path.join(d, SETTINGS), '{"permissions":'), cut(OWNERS, '.env* @OWNER\n')) });
  assert.equal(r.errors.length, 1, r.errors.join('\n'));
  assert.match(r.errors[0], /^\.claude\/settings\.json: is not valid JSON \(.+\)\. Fix: correct the JSON syntax$/);
  assert.deepEqual(r.warnings, [UNOWNED('.env', '.env*')]);
});

// [rule, command, covered]
const coverCases = [
  ['Bash(pnpm lint)', 'pnpm lint', true], ['Bash(pnpm lint:*)', 'pnpm lint', true], ['Bash(pnpm:*)', 'pnpm lint', true],
  ['Bash(pnpm *)', 'pnpm lint', true], ['Bash(pnpm lint *)', 'pnpm lint', true],
  ['Bash(pnpm --filter api lint:*)', 'pnpm --filter api lint', true],
  ['Bash(pnp:*)', 'pnpm lint', false], ['Bash(pnpm lint)', 'pnpm lint --fix', false], ['Bash(pnpm lint:*)', 'pnpm lin', false],
  ['Bash', 'pnpm lint', false], ['Bash(*)', 'pnpm lint', false], ['Read(pnpm lint)', 'pnpm lint', false],
  ['Bash(pnpm test:*)', 'pnpm lint', false],
];
test('AC3: covers matches Bash(C), Bash(P:*) and Bash(P *) on a word boundary only', () => {
  for (const [rule, cmd, expected] of coverCases) assert.equal(covers(rule, cmd), expected, `${rule} / ${cmd}`);
});

// The CODEOWNERS matcher is private, so it is tested through files. [protected path, CODEOWNERS, owned]
const ownerCases = [
  ['governance/', 'governance/ @a', true], ['governance/', '/gov/ @a', false],
  ['governance/', '# /governance/ @a', false], ['services/api/migrations/', 'migrations/ @a', true],
  ['services/api/migrations/', '/migrations/ @a', false], ['services/api/migrations/', '/services/ @a', true],
  ['services/api/migrations/', '/services/**/migrations/ @a', true], ['services/api/migrations/', '/services/*/ @a', true],
  ['services/api/migrations/', '/services/*/migrations/ @a', true], ['services/api/migrations/', '/serv?ces/api/ @a', true],
  [SETTINGS, `/${SETTINGS}/ @a`, false], [SETTINGS, '/.claude/*.json @a', true],
  [SETTINGS, 'settings.json @a', true], [SETTINGS, '/settings.json @a', false],
  ['.env', '* @a\n/.env', false], ['.env', '/.env\n* @a', true], ['.env', '* @a @b\n.env* @c', true],
];
for (const [p, text, owned] of ownerCases) {
  test(`AC5: CODEOWNERS ${JSON.stringify(text)} ${owned ? 'owns' : 'does not own'} "${p}"`, () => {
    const config = changed(python, (c) => { c.protectedPaths = [p]; });
    const { warnings } = doctor(config, { tweak: (d) => write(path.join(d, OWNERS), `${text}\n`) });
    assert.equal(warnings.length, owned ? 0 : 1, warnings.join('\n'));
    if (!owned) assert.match(warnings[0], new RegExp(`^\\.github/CODEOWNERS: protected path "${p.replace(/\./g, '\\.')}" has no owner\\. Fix: add the line "`));
  });
}

test('AC7: --print writes only the renderPrint snippet and exits 0, without running checks', () => {
  const { dir } = makeRepo(threeApps, { skip: 'AGENTS.md' });
  const out = {};
  for (const kind of ['settings', 'allowed-tools', 'codeowners']) {
    const r = cli(['--project', dir, '--print', kind]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, renderPrint(kind, threeApps, dir), kind);
    out[kind] = r.stdout;
  }
  const settings = JSON.parse(out.settings);
  assert.deepEqual(Object.keys(settings), ['permissions', 'hooks']);
  assert.deepEqual(settings.hooks, { PreToolUse: [{ matcher: 'Bash',
    hooks: [{ type: 'command', command: KIT_GUARD }] }] });
  assert.deepEqual(Object.keys(settings.permissions), ['allow', 'deny']);
  assert.deepEqual(settings.permissions.deny, THREE_DENY.map(([, rule]) => rule));
  assert.deepEqual(settings.permissions.allow, THREE_CMDS.map((c) => `Bash(${c}:*)`));
  assert.equal(renderPrint('allowed-tools', python, dir), 'Bash(mypy src:*),Bash(pytest -q:*),Bash(ruff check .:*)\n');
  write(path.join(dir, OWNERS), '* @x @y\n');
  assert.match(cli(['--project', dir, '--print', 'codeowners']).stdout, /^\/\.github\/workflows\/ @x @y\n\/governance\/ @x @y\n/);
});

test('AC7: --print with an invalid config exits 1 with findings and no snippet; bare or unknown --print exits 2', () => {
  const { dir } = makeRepo({ ...threeApps, bogus: 1 });
  const r = cli(['--project', dir, '--print', 'settings']);
  assert.equal(r.status, 1, r.stderr);
  assert.deepEqual(outLines(r), [`error: ${C}bogus: is not a known key. Fix: use only ${ALLOWED_TOP}`,
    'agent-kit doctor: 1 errors, 0 warnings']);
  for (const args of [['--print'], ['--print', 'bogus'], ['--project', dir, '--print']]) {
    const bad = cli(args);
    assert.equal(bad.status, 2, args.join(' '));
    assert.equal(bad.stdout, '');
    assert.match(bad.stderr, /Usage: .*\[--print settings\|allowed-tools\|codeowners\]/);
  }
});

test('AC8: the CLI run through a symlink prints the summary and exits 0 clean, 1 broken', () => {
  const link = path.join(tempDir(), 'doctor-link.mjs');
  fs.symlinkSync(doctorPath, link);
  const run = (repo) => spawnSync(process.execPath, [link, '--project', repo.dir],
    { encoding: 'utf8', env: { ...process.env, PATH: repo.pathEnv } });
  const ok = run(makeRepo(python));
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.stdout, 'agent-kit doctor: 0 errors, 0 warnings\n');
  const broken = run(makeRepo(python, { skip: 'AGENTS.md' }));
  assert.equal(broken.status, 1, broken.stderr);
  assert.equal(outLines(broken).at(-1), 'agent-kit doctor: 1 errors, 0 warnings');
});

test('AC9: the ShopLab repo has no finding about settings, workflows or CODEOWNERS', () => {
  const { errors, warnings } = runDoctor(repoRoot);
  const sync = [...errors, ...warnings].filter((f) => /^(\.claude\/settings\.json|\.github\/|CODEOWNERS|docs\/CODEOWNERS)/.test(f));
  assert.deepEqual(sync, []);
});

test('AC10: the CLI, with and without --print, leaves every file byte-identical', () => {
  const { dir, pathEnv } = makeRepo(threeApps);
  const snapshot = () => Object.fromEntries(fs.readdirSync(dir, { recursive: true })
    .filter((r) => fs.statSync(path.join(dir, r)).isFile()).map((r) => [r, fs.readFileSync(path.join(dir, r))]));
  const before = snapshot();
  for (const kind of ['settings', 'allowed-tools', 'codeowners']) cli(['--project', dir, '--print', kind]);
  cli(['--project', dir], { pathEnv });
  assert.deepEqual(snapshot(), before);
});
