import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';
import { readVersion, runDoctor } from './doctor.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const doctorPath = path.join(here, 'doctor.mjs');
const CFG = '.claude/project.config.json';
const VERSION = '.claude/agent-kit/VERSION';
const C = `${CFG} `;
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
