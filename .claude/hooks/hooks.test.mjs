// Runs lint-file and check-on-stop through spawn against throwaway repos built from each config, with fake
// tools that log "<cwd>|<args>" and exit with FAKE_EXIT. Pure logic is tested in agent-kit/lib.test.mjs.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../agent-kit/config.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const lintHook = path.join(here, 'lint-file.mjs');
const stopHook = path.join(here, 'check-on-stop.mjs');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(repoRoot, '.claude/agent-kit', rel), 'utf8'));

// Per config: a file lintFile covers (with the app dir and args the linter must get), a file outside
// sources, and a source file of an app with a typecheck.
const CONFIGS = [
  { name: 'shoplab', config: loadConfig(repoRoot).config,
    lint: { file: 'apps/web/src/A.tsx', appDir: 'apps/web', cmd: 'node_modules/.bin/eslint', args: '--no-warn-ignored src/A.tsx' },
    outside: 'apps/web/vite.config.ts', typed: 'apps/api/src/a.ts' },
  { name: 'python-single', config: readJson('fixtures/python-single.config.json'),
    lint: { file: 'src/a.py', appDir: '.', cmd: 'ruff', args: 'check src/a.py' }, outside: 'setup.py', typed: 'src/a.py' },
  { name: 'three-apps', config: readJson('fixtures/three-apps.config.json'),
    lint: { file: 'services/api/internal/x.go', appDir: 'services/api', cmd: 'gofmt', args: '-l internal/x.go' },
    outside: 'services/api/README.md', typed: 'services/worker/worker/a.py' },
];

const dirs = [];
const tmpFiles = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('agent-kit-check-'));
const before = new Set(tmpFiles());
after(() => {
  dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
  for (const n of tmpFiles()) if (!before.has(n)) fs.rmSync(path.join(os.tmpdir(), n), { force: true });
});

const FAKE = '#!/bin/sh\necho "$(pwd)|$*" >> "$FAKE_LOG"\necho "fake output: $*"\nexit "${FAKE_EXIT:-0}"\n';
const writeFile = (file, text, mode) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  if (mode) fs.chmodSync(file, mode);
};

/** A git repo holding `config`, with a fake for every check command (on PATH or at its relative path). */
function setup(config) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-hooks-')));
  dirs.push(dir);
  const bin = path.join(dir, '.bin');
  const log = path.join(dir, 'calls.log');
  for (const app of config.apps) {
    fs.mkdirSync(path.join(dir, app.path), { recursive: true });
    for (const [cmd] of Object.values(app.checks ?? {})) {
      writeFile(cmd.includes('/') ? path.join(dir, app.path, cmd) : path.join(bin, cmd), FAKE, 0o755);
    }
  }
  writeFile(path.join(dir, '.claude/project.config.json'), JSON.stringify(config));
  writeFile(path.join(dir, '.gitignore'), '.bin/\ncalls.log\nnode_modules/\n.claude/\n');
  writeFile(log, '');
  const git = (...a) => execFileSync('git', a, { cwd: dir });
  git('init', '-q');
  git('add', '.gitignore');
  git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'init');
  const spawn = (hook, input, { exit = 0, pathEnv = `${bin}${path.delimiter}${process.env.PATH}` } = {}) =>
    spawnSync(process.execPath, [hook], {
      input: JSON.stringify(input),
      env: { ...process.env, PATH: pathEnv, CLAUDE_PROJECT_DIR: dir, FAKE_LOG: log, FAKE_EXIT: String(exit) },
      encoding: 'utf8',
    });
  const calls = () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean);
  const write = (rel, text) => writeFile(path.join(dir, rel), text);
  return { dir, bin, spawn, calls, write };
}

for (const { name, config, lint, outside } of CONFIGS) {
  const lintFile = (repo, file, opts) => repo.spawn(lintHook, { tool_input: { file_path: path.join(repo.dir, file) } }, opts);

  test(`AC6 ${name}: a lint failure exits 2 with the output and the repo path; a pass exits 0`, () => {
    const repo = setup(config);
    const r = lintFile(repo, lint.file, { exit: 1 });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, new RegExp(`Lint failed for ${lint.file.replace(/\./g, '\\.')}\\.`));
    assert.match(r.stderr, new RegExp(`fake output: ${lint.args}`));
    assert.equal(lintFile(repo, lint.file).status, 0);
    assert.deepEqual(repo.calls(), Array(2).fill(`${path.join(repo.dir, lint.appDir)}|${lint.args}`), 'cwd = app dir');
  });

  test(`AC6 ${name}: a file outside sources is not linted`, () => {
    const repo = setup(config);
    assert.equal(lintFile(repo, outside, { exit: 1 }).status, 0);
    assert.deepEqual(repo.calls(), []);
  });

  test(`AC6 ${name}: a missing linter or an invalid config exits 0`, () => {
    const missing = setup(config);
    fs.rmSync(lint.cmd.includes('/') ? path.join(missing.dir, lint.appDir, lint.cmd) : path.join(missing.bin, lint.cmd));
    // PATH holds only the fake bin, so a real linter installed on this machine cannot be found either.
    assert.equal(lintFile(missing, lint.file, { exit: 1, pathEnv: missing.bin }).status, 0);

    const invalid = setup(config);
    invalid.write('.claude/project.config.json', '{');
    const r = lintFile(invalid, lint.file, { exit: 1 });
    assert.equal(r.status, 0);
    assert.match(r.stderr, /^lint-file skipped: \.claude\/project\.config\.json: is not valid JSON/);
    assert.deepEqual(invalid.calls(), []);
  });
}

for (const { name, config, typed, outside } of CONFIGS) {
  const stop = (repo, { exit = 0, session = 's1' } = {}) =>
    repo.spawn(stopHook, { session_id: `${path.basename(repo.dir)}-${session}` }, { exit });

  test(`AC8 ${name}: nothing changed, or only a non-source file, runs no typecheck`, () => {
    const repo = setup(config);
    assert.equal(stop(repo).status, 0);
    repo.write(outside, 'x\n');
    assert.equal(stop(repo).status, 0);
    assert.deepEqual(repo.calls(), []);
  });

  test(`AC8 ${name}: a file in a new untracked folder is typechecked, in its app dir`, () => {
    const repo = setup(config);
    repo.write(typed, 'x\n');
    assert.equal(stop(repo).status, 0);
    const app = config.apps.find((a) => a.checks?.typecheck && typed.startsWith(a.path === '.' ? '' : `${a.path}/`));
    assert.deepEqual(repo.calls(), [`${path.join(repo.dir, app.path)}|${app.checks.typecheck.slice(1).join(' ')}`]);
  });

  test(`AC8 ${name}: a pass is cached until the checked files change`, () => {
    const repo = setup(config);
    repo.write(typed, 'x\n');
    assert.equal(stop(repo).status, 0);
    assert.equal(stop(repo).status, 0);
    assert.equal(repo.calls().length, 1, 'second stop reuses the cached pass');
    repo.write(typed, 'y\n');
    assert.equal(stop(repo).status, 0);
    assert.equal(repo.calls().length, 2, 'a change invalidates the cache');
  });

  test(`AC8 ${name}: a failure blocks with attempt 1/3 and is never cached`, () => {
    const repo = setup(config);
    repo.write(typed, 'x\n');
    const r = stop(repo, { exit: 1 });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /Typecheck failed \(attempt 1\/3\)/);
    assert.equal(stop(repo, { exit: 1 }).status, 2);
    assert.equal(repo.calls().length, 2);
  });

  test(`AC8 ${name}: after 3 blocks in a session it lets the agent stop so a human can take over`, () => {
    const repo = setup(config);
    repo.write(typed, 'x\n');
    for (let i = 0; i < 3; i++) assert.equal(stop(repo, { exit: 1 }).status, 2);
    const r = stop(repo, { exit: 1 });
    assert.equal(r.status, 0);
    assert.match(r.stderr, /stopping so a human can take over/);
  });
}

test('AC8: two project dirs do not share cache files, and temp names hold no project name', () => {
  const { config, typed } = CONFIGS[1];
  const [a, b] = [setup(config), setup(config)];
  for (const repo of [a, b]) {
    repo.write(typed, 'x\n');
    assert.equal(repo.spawn(stopHook, { session_id: 'same' }).status, 0);
    assert.equal(repo.calls().length, 1, 'the other repo passing does not count as a pass here');
  }
  for (const repo of [a, b]) {
    const key = createHash('sha256').update(repo.dir).digest('hex').slice(0, 12);
    assert.ok(fs.existsSync(path.join(os.tmpdir(), `agent-kit-check-${key}-pass`)), repo.dir);
  }
  for (const n of tmpFiles()) assert.match(n, /^agent-kit-check-[0-9a-f]{12}-/, n);
});

test('D5: an invalid config makes check-on-stop exit 0 without checking', () => {
  const repo = setup(CONFIGS[1].config);
  repo.write(CONFIGS[1].typed, 'x\n');
  repo.write('.claude/project.config.json', '{');
  const r = repo.spawn(stopHook, { session_id: 'x' }, { exit: 1 });
  assert.equal(r.status, 0);
  assert.match(r.stderr, /^check-on-stop skipped: /);
  assert.deepEqual(repo.calls(), []);
});
