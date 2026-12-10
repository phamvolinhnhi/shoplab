import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEYS, PATTERNS, SUPPORTED_SCHEMA_VERSIONS, loadConfig, validateConfig } from './config.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(here, rel), 'utf8'));
const python = readJson('fixtures/python-single.config.json');
const threeApps = readJson('fixtures/three-apps.config.json');
const FORMAT = /^[\w.$[\]]+: .+\. Fix: .+/;

const mutate = (fixture, change) => { const c = structuredClone(fixture); change(c); return validateConfig(c); };
const hasErrorAt = (errors, p) => errors.some((e) => e.startsWith(`${p}: `));
const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-config-'));

test('the ShopLab config is valid and protects the kit folder and settings.local.json (D3)', () => {
  const { config, errors } = loadConfig(repoRoot);
  assert.deepEqual(errors, []);
  assert.deepEqual(config.protectedPaths, ['.github/workflows', 'governance/', '.claude/agent-kit/', '.claude/settings.json',
    '.claude/project.config.json', '.claude/settings.local.json', 'evidence/kpi/', 'apps/api/src/database/migrations/', '.env']);
});

test('the python-single and three-apps fixtures are valid and have the shape AC2 asks for', () => {
  assert.deepEqual(validateConfig(python), []);
  assert.deepEqual(validateConfig(threeApps), []);
  assert.ok(python.apps.length === 1 && python.apps[0].path === '.');
  assert.deepEqual(threeApps.apps.map((a) => a.path), ['services/api', 'services/worker', 'web']);
  assert.equal(new Set(threeApps.apps.map((a) => a.sources.exts[0])).size, 3);
  assert.ok(threeApps.apps.some((a) => !('docs' in a)));
  assert.ok(threeApps.apps.some((a) => !a.checks || !('lint' in a.checks)));
  for (const f of [python, threeApps]) assert.doesNotMatch(JSON.stringify(f), /shoplab|@|#\d/i);
});

test('loadConfig never throws and returns config null for a missing file, bad JSON or an invalid config', () => {
  const dir = tempDir();
  const missing = loadConfig(dir);
  assert.equal(missing.config, null);
  assert.equal(missing.errors.length, 1);
  assert.match(missing.errors[0], /^\.claude\/project\.config\.json: .*Fix: /);

  fs.mkdirSync(path.join(dir, '.claude'));
  fs.writeFileSync(path.join(dir, 'bad.json'), '{ "name": ');
  const bad = loadConfig(dir, 'bad.json');
  assert.equal(bad.config, null);
  assert.equal(bad.errors.length, 1);
  assert.match(bad.errors[0], /^bad\.json: .*Fix: /);

  fs.writeFileSync(path.join(dir, '.claude/project.config.json'), JSON.stringify({ ...python, baseBranch: '' }));
  const invalid = loadConfig(dir);
  assert.equal(invalid.config, null);
  assert.ok(hasErrorAt(invalid.errors, 'baseBranch'), invalid.errors.join('\n'));

  fs.writeFileSync(path.join(dir, '.claude/project.config.json'), JSON.stringify(python));
  assert.deepEqual(loadConfig(dir), { config: python, errors: [] });
  assert.doesNotThrow(() => loadConfig(undefined));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('schemaVersion that is missing, a string or unsupported names the supported versions', () => {
  assert.deepEqual(SUPPORTED_SCHEMA_VERSIONS, [1]);
  for (const v of [undefined, '1', 2]) {
    const errors = mutate(python, (c) => { c.schemaVersion = v; if (v === undefined) delete c.schemaVersion; });
    const e = errors.find((x) => x.startsWith('schemaVersion: '));
    assert.ok(e, `schemaVersion ${v}: ${errors.join('\n')}`);
    assert.match(e, /one of: 1/);
  }
});

test('each missing required key gives its own error; optional top-level keys may be absent', () => {
  const required = ['schemaVersion', 'baseBranch', 'docs', 'limits', 'apps', 'fullCheck', 'protectedPaths'];
  const errors = mutate(python, (c) => { for (const k of required) delete c[k]; });
  for (const k of required) assert.ok(hasErrorAt(errors, k), `${k}: ${errors.join('\n')}`);
  assert.deepEqual(mutate(python, (c) => { for (const k of ['$schema', 'reviews', 'securityPaths']) delete c[k]; }), []);
  const sub = {
    limits: [(c) => c.limits, 'maxFiles', 'maxLines'], 'apps[0]': [(c) => c.apps[0], 'name', 'path'],
    'apps[0].sources': [(c) => c.apps[0].sources, 'dirs', 'exts'], 'reviews[0]': [(c) => c.reviews[0], 'skill', 'paths'],
  };
  for (const [p, [get, ...keys]] of Object.entries(sub)) {
    for (const k of keys) assert.ok(hasErrorAt(mutate(python, (c) => { delete get(c)[k]; }), `${p}.${k}`), `${p}.${k}`);
  }
});

test('an unknown key is rejected at every object level and the error lists the allowed keys', () => {
  const objects = {
    '': (c) => c, limits: (c) => c.limits, 'apps[0]': (c) => c.apps[0], 'apps[0].sources': (c) => c.apps[0].sources,
    'apps[0].checks': (c) => c.apps[0].checks, 'reviews[0]': (c) => c.reviews[0],
  };
  for (const [p, get] of Object.entries(objects)) {
    const errors = mutate(python, (c) => { get(c).bogus = 1; });
    const e = errors.find((x) => x.startsWith(`${p ? `${p}.` : ''}bogus: is not a known key`));
    assert.ok(e, `${p}: ${errors.join('\n')}`);
    if (p === '') for (const k of ['schemaVersion', '$schema', 'securityPaths', 'protectedPaths']) assert.ok(e.includes(k), `${k} in ${e}`);
    if (p === 'limits') assert.match(e, /maxFiles, maxLines/);
  }
});

test('every field removed from the old shape is rejected as an unknown key (AC10)', () => {
  const removed = {
    name: (c) => { c.name = 'clinic'; }, extraAllow: (c) => { c.extraAllow = ['Bash(make test)']; },
    taskSkills: (c) => { c.taskSkills = []; }, security: (c) => { c.security = { paths: ['src/auth/'] }; },
    escalation: (c) => { c.escalation = { labels: {} }; }, flow: (c) => { c.flow = { required: ['tester'] }; },
    'limits.maxFixAttempts': (c) => { c.limits.maxFixAttempts = 3; }, 'limits.maxStopBlocks': (c) => { c.limits.maxStopBlocks = 3; },
    'apps[0].tests': (c) => { c.apps[0].tests = { dirs: ['tests/'] }; }, 'apps[0].extraChecks': (c) => { c.apps[0].extraChecks = []; },
    'reviews[0].exts': (c) => { c.reviews[0].exts = ['.py']; },
  };
  for (const [p, add] of Object.entries(removed)) {
    const errors = mutate(python, add);
    assert.ok(errors.some((e) => e.startsWith(`${p}: is not a known key`)), `${p}: ${errors.join('\n')}`);
  }
});

const rejected = [
  // AC5 / AC6 type rules
  ['limits.maxLines 0', (c) => { c.limits.maxLines = 0; }, 'limits.maxLines'], ['limits.maxFiles 1.5', (c) => { c.limits.maxFiles = 1.5; }, 'limits.maxFiles'],
  ['limits.maxLines missing', (c) => { delete c.limits.maxLines; }, 'limits.maxLines'],
  ['apps empty', (c) => { c.apps = []; }, 'apps'], ['apps not an array', (c) => { c.apps = c.apps[0]; }, 'apps'],
  ['checks.test empty', (c) => { c.apps[0].checks.test = []; }, 'apps[0].checks.test'],
  ['checks.test a string', (c) => { c.apps[0].checks.test = 'pytest -q'; }, 'apps[0].checks.test'],
  ['checks.test empty word', (c) => { c.apps[0].checks.test = ['pytest', '']; }, 'apps[0].checks.test[1]'],
  ['fullCheck entry empty', (c) => { c.fullCheck[1] = []; }, 'fullCheck[1]'], ['fullCheck empty', (c) => { c.fullCheck = []; }, 'fullCheck'],
  ['app name with underscore', (c) => { c.apps[0].name = 'my_app'; }, 'apps[0].name'],
  ['duplicate app name', (c) => { c.apps.push({ ...c.apps[0], path: 'other' }); }, 'apps[1].name'],
  ['lower-case verdict', (c) => { c.reviews[0].verdict = 'Booking'; }, 'reviews[0].verdict'],
  ['securityPaths empty', (c) => { c.securityPaths = []; }, 'securityPaths'], ['securityPaths number', (c) => { c.securityPaths = [1]; }, 'securityPaths[0]'],
  // AC8 checks
  ['unknown check key', (c) => { c.apps[0].checks.format = ['black', '.']; }, 'apps[0].checks.format'],
  ['lintFile without {file}', (c) => { c.apps[0].checks.lintFile = ['ruff', 'check', '.']; }, 'apps[0].checks.lintFile'],
  ['lintFile with {file} inside a word', (c) => { c.apps[0].checks.lintFile = ['ruff', '--path={file}']; }, 'apps[0].checks.lintFile', /own argument/],
  ['{file} in checks.test', (c) => { c.apps[0].checks.test = ['pytest', '{file}']; }, 'apps[0].checks.test'],
  ['{file} inside a word in checks.test', (c) => { c.apps[0].checks.test = ['pytest', '--k={file}']; }, 'apps[0].checks.test'],
  ['{file} in fullCheck', (c) => { c.fullCheck[0] = ['ruff', '{file}']; }, 'fullCheck[0]'],
  ['source ext without dot', (c) => { c.apps[0].sources.exts = ['py']; }, 'apps[0].sources.exts[0]'],
  ['empty source exts', (c) => { c.apps[0].sources.exts = []; }, 'apps[0].sources.exts', /must not be empty/],
  ['source ext that is only a dot', (c) => { c.apps[0].sources.exts = ['.']; }, 'apps[0].sources.exts[0]'],
  // AC9 sources needed by lintFile / typecheck
  ['no sources with lintFile', (c) => { delete c.apps[0].sources; }, 'apps[0].sources', /is required when checks\.lintFile or checks\.typecheck is set/],
  ['no sources with only typecheck', (c) => { delete c.apps[0].sources; delete c.apps[0].checks.lintFile; }, 'apps[0].sources'],
  // AC11 placeholders, at any depth
  ['placeholder in baseBranch', (c) => { c.baseBranch = '<base branch>'; }, 'baseBranch'],
  ['placeholder in a command word', (c) => { c.apps[0].checks.test[1] = '<args>'; }, 'apps[0].checks.test[1]'],
  ['placeholder in a review skill', (c) => { c.reviews[0].skill = 'x-<skill>'; }, 'reviews[0].skill'],
];
for (const [title, change, p, hint] of rejected) {
  test(`rejects ${title} with an error at ${p}`, () => {
    const errors = mutate(python, change);
    const e = errors.find((x) => x.startsWith(`${p}: `));
    assert.ok(e, errors.join('\n'));
    if (hint) assert.match(e, hint);
  });
}

test('accepts optional checks, apps without sources when no lintFile/typecheck, and spaced angle brackets', () => {
  const accepted = [
    (c) => { c.apps[0].checks = {}; delete c.apps[0].sources; },
    (c) => { c.apps[0].checks = { lint: ['ruff', 'check', '.'], test: ['pytest'] }; delete c.apps[0].sources; },
    (c) => { delete c.apps[0].checks; delete c.apps[0].sources; },
    (c) => { c.fullCheck.push(['echo', 'a < b > c']); },
  ];
  for (const change of accepted) assert.deepEqual(mutate(python, change), [], change.toString());
});

test('repo paths reject empty, absolute, "..", backslash and glob characters in every path field', () => {
  const fields = {
    'docs[0]': (c, v) => { c.docs[0] = v; }, 'apps[0].path': (c, v) => { c.apps[0].path = v; },
    'apps[0].docs[0]': (c, v) => { c.apps[0].docs = [v]; }, 'apps[0].sources.dirs[0]': (c, v) => { c.apps[0].sources.dirs[0] = v; },
    'protectedPaths[0]': (c, v) => { c.protectedPaths[0] = v; }, 'reviews[0].paths[0]': (c, v) => { c.reviews[0].paths[0] = v; },
    'securityPaths[0]': (c, v) => { c.securityPaths[0] = v; },
  };
  for (const [p, set] of Object.entries(fields)) {
    for (const bad of ['', '/etc/x', 'a/../b', '..', 'a\\b', 'src/*', 'src/?', 'src/[a]']) {
      assert.ok(hasErrorAt(mutate(python, (c) => set(c, bad)), p), `${p} = ${JSON.stringify(bad)}`);
    }
  }
  assert.equal(python.apps[0].path, '.');
  assert.deepEqual(validateConfig(python), []);
});

test('every validation error has the form "<jsonPath>: <problem>. Fix: <hint>"', () => {
  const errors = mutate(threeApps, (c) => {
    c.apps[1].checks.lintFile = ['ruff', 'check']; c.limits.maxLines = -1; c.bogus = '<x>';
    c.reviews[1].paths = ['/abs']; delete c.apps[1].sources;
  });
  for (const p of ['apps[1].checks.lintFile', 'limits.maxLines', 'apps[1].sources']) assert.ok(hasErrorAt(errors, p), errors.join('\n'));
  assert.ok(errors.length >= 5);
  for (const e of errors) assert.match(e, FORMAT);
  const nullErrors = validateConfig(null);
  assert.equal(nullErrors.length, 1);
  assert.match(nullErrors[0], /^\$: must be an object\. Fix: /);
});

test('config.mjs imports only node: built-ins and holds no project-specific names', () => {
  const src = fs.readFileSync(path.join(here, 'config.mjs'), 'utf8');
  const specifiers = [...src.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g), ...src.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)];
  assert.ok(specifiers.length > 0);
  for (const [, s] of specifiers) assert.match(s, /^node:/);
  assert.doesNotMatch(src, /\b(?:import|require)\s*\(/);
  assert.doesNotMatch(src, /shoplab|pnpm|apps\//i);
});

// AC10: project.config.schema.json must accept and reject what config.mjs does. There is no validator
// dependency, so these tests compare the schema's structure with the KEYS and PATTERNS config.mjs uses.
const schemaPath = path.join(here, 'project.config.schema.json');
const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
const deref = (node) => {
  if (!node.$ref) return node;
  const m = /^#\/definitions\/([\w-]+)$/.exec(node.$ref);
  assert.ok(m && schema.definitions[m[1]], `unresolved $ref ${node.$ref}`);
  return schema.definitions[m[1]];
};
const schemaLevels = {
  top: schema,
  limits: schema.properties.limits,
  app: deref(schema.properties.apps.items),
  sources: deref(schema.properties.apps.items).properties.sources,
  checks: deref(schema.properties.apps.items).properties.checks,
  review: schema.properties.reviews.items,
};
const sorted = (a) => [...a].sort();

test('the schema is draft-07 and sits where the ShopLab config $schema points (AC10)', () => {
  assert.equal(schema.$schema, 'http://json-schema.org/draft-07/schema#');
  const config = JSON.parse(fs.readFileSync(path.join(repoRoot, '.claude/project.config.json'), 'utf8'));
  assert.equal(path.resolve(repoRoot, '.claude', config.$schema), schemaPath);
});

test('the schema keys, required lists and additionalProperties match KEYS at all 6 levels (AC10)', () => {
  assert.deepEqual(Object.keys(schemaLevels).sort(), Object.keys(KEYS).sort());
  for (const [level, node] of Object.entries(schemaLevels)) {
    const { required, optional } = KEYS[level];
    assert.deepEqual(sorted(Object.keys(node.properties)), sorted([...required, ...optional]), level);
    // config.mjs checks schemaVersion on its own for its message, so KEYS lists it as optional.
    const want = level === 'top' ? [...required, 'schemaVersion'] : required;
    assert.deepEqual(sorted(node.required ?? []), sorted(want), level);
    assert.equal(node.additionalProperties, false, level);
  }
});

test('the schema schemaVersion enum and name/verdict patterns match config.mjs (AC10)', () => {
  assert.deepEqual(schema.properties.schemaVersion.enum, SUPPORTED_SCHEMA_VERSIONS);
  assert.equal(schemaLevels.app.properties.name.pattern, PATTERNS.name.source);
  assert.equal(schemaLevels.review.properties.verdict.pattern, PATTERNS.verdict.source);
});

test('the schema requires sources when checks has lintFile or typecheck (AC10)', () => {
  const rule = (check) => ({
    if: { required: ['checks'], properties: { checks: { required: [check] } } },
    then: { required: ['sources'] },
  });
  assert.deepEqual(schemaLevels.app.allOf, [rule('lintFile'), rule('typecheck')]);
});

test('the schema path and extension patterns accept and reject what config.mjs does (AC10)', () => {
  const { repoPath, appPath } = schema.definitions;
  const schemaAccepts = (def, v) => new RegExp(def.pattern, 'u').test(v) && !(def.not && v === def.not.const);
  const values = ['src/', '.env', 'a..b/c', 'apps/web/src/pages/CartPage', '/abs', 'C:/x', 'a\\b', '../x',
    'a/../b', 'a/..', '..', 'src/*.ts', 'a?', '[x', '', '.'];
  for (const v of values) {
    const docOk = mutate(python, (c) => { c.docs[0] = v; }).length === 0;
    const appOk = mutate(python, (c) => { c.apps[0].path = v; }).length === 0;
    assert.equal(schemaAccepts(repoPath, v), docOk, `repoPath ${JSON.stringify(v)}`);
    assert.equal(schemaAccepts(appPath, v), appOk, `appPath ${JSON.stringify(v)}`);
  }
  const extPattern = new RegExp(schemaLevels.sources.properties.exts.items.pattern, 'u');
  for (const ext of ['.py', '.d.ts', 'py', '.']) {
    const ok = mutate(python, (c) => { c.apps[0].sources.exts = [ext]; }).length === 0;
    assert.equal(extPattern.test(ext), ok, `ext ${ext}`);
  }
});
