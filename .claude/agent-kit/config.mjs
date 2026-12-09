// Validator for .claude/project.config.json. Hand-written so the kit has no dependencies: the JSON
// Schema next to it only drives editor hints, while tests, doctor and the guard trust this file.
// Every error is `<jsonPath>: <problem>. Fix: <hint>`, and all errors are collected so one run
// shows the whole list instead of a fix-and-retry loop.
import fs from 'node:fs';
import path from 'node:path';

export const SUPPORTED_SCHEMA_VERSIONS = [1];

const NAME = /^[a-z0-9][a-z0-9-]*$/;
const PLACEHOLDER = /<[^<>\s][^<>]*>/;
const VERDICT = /^[A-Z][A-Z_]*$/;
const FILE_WORD = '{file}';
// Exported so the tests can keep project.config.schema.json in step with what this file accepts.
export const PATTERNS = { name: NAME, verdict: VERDICT };
export const KEYS = {
  // schemaVersion is required too, but it is checked on its own so its error names the supported versions.
  top: {
    required: ['baseBranch', 'docs', 'limits', 'apps', 'fullCheck', 'protectedPaths'],
    optional: ['schemaVersion', '$schema', 'reviews', 'securityPaths'],
  },
  limits: { required: ['maxFiles', 'maxLines'], optional: [] },
  app: { required: ['name', 'path'], optional: ['docs', 'sources', 'checks'] },
  sources: { required: ['dirs', 'exts'], optional: [] },
  checks: { required: [], optional: ['lintFile', 'lint', 'typecheck', 'test'] },
  review: { required: ['skill', 'paths'], optional: ['verdict'] },
};
const CHECK_KEYS = KEYS.checks.optional;

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const at = (base, key) => (typeof key === 'number' ? `${base}[${key}]` : base ? `${base}.${key}` : key);

// Paths are matched as plain prefixes (no glob library), so anything that is not a clean
// repo-relative prefix would silently match nothing or escape the repo.
function repoPathProblem(v, allowDot) {
  if (typeof v !== 'string' || v === '') return 'must be a non-empty string';
  if (v === '.') return allowDot ? null : 'must not be "."';
  if (v.startsWith('/') || /^[A-Za-z]:/.test(v)) return 'must be relative to the repo root, not absolute';
  if (v.includes('\\')) return 'must use "/" as separator, not "\\"';
  if (v.split('/').includes('..')) return 'must not contain a ".." segment';
  if (/[*?[]/.test(v)) return 'must be a plain prefix without glob characters (* ? [)';
  return null;
}

export function validateConfig(value) {
  const errors = [];
  const err = (p, problem, fix) => errors.push(`${p || '$'}: ${problem}. Fix: ${fix}`);

  const checkKeys = (obj, p, { required, optional }) => {
    if (!isObject(obj)) {
      err(p, 'must be an object', 'write it as { ... }');
      return false;
    }
    const allowed = [...required, ...optional];
    for (const k of required) if (!(k in obj)) err(at(p, k), 'is required', `add "${k}"`);
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) err(at(p, k), 'is not a known key', `use only ${allowed.join(', ')}`);
    }
    return true;
  };
  const str = (v, p) => {
    if (typeof v === 'string' && v !== '') return true;
    err(p, 'must be a non-empty string', 'write a non-empty string');
    return false;
  };
  const strArray = (v, p, { nonEmpty = false, each } = {}) => {
    if (!Array.isArray(v)) return err(p, 'must be an array', 'write it as [ ... ]');
    if (nonEmpty && v.length === 0) err(p, 'must not be empty', 'add at least one entry');
    v.forEach((item, i) => { if (str(item, at(p, i)) && each) each(item, at(p, i)); });
  };
  const match = (re, fix) => (v, p) => { if (!re.test(v)) err(p, `"${v}" does not match ${re}`, fix); };
  const repoPath = (v, p, allowDot = false) => {
    const problem = repoPathProblem(v, allowDot);
    if (problem) err(p, problem, 'use a repo-relative prefix such as "src/" or "docs/README.md"');
  };
  const paths = (v, p, nonEmpty = false) => strArray(v, p, { nonEmpty, each: (s, q) => repoPath(s, q) });
  // An empty list or a bare "." matches no file, so the per-file hooks would silently never run.
  const exts = (v, p) => strArray(v, p, { nonEmpty: true, each: (s, q) => {
    if (!s.startsWith('.')) err(q, `"${s}" must start with "."`, `write ".${s}"`);
    else if (s === '.') err(q, 'must name an extension after "."', 'write an extension such as ".py"');
  } });
  const posInt = (v, p) => { if (!Number.isInteger(v) || v < 1) err(p, 'must be a positive integer', 'write a whole number such as 3'); };
  const checkCommand = (v, p) => {
    if (!Array.isArray(v) || v.length === 0) {
      err(p, 'must be a non-empty array [cmd, ...args]', 'write it as ["cmd", "arg"]');
      return false;
    }
    let ok = true;
    v.forEach((word, i) => { ok = str(word, at(p, i)) && ok; });
    return ok;
  };
  const noFileWord = (cmd, p) => {
    if (cmd.some((w) => w.includes(FILE_WORD))) err(p, `${FILE_WORD} is only allowed in checks.lintFile`, `remove ${FILE_WORD}`);
  };
  const array = (v, p, each, nonEmpty = false) => {
    if (!Array.isArray(v)) return err(p, 'must be an array', 'write it as [ ... ]');
    if (nonEmpty && v.length === 0) err(p, 'must not be empty', 'add at least one entry');
    v.forEach((item, i) => each(item, at(p, i)));
  };

  if (!checkKeys(value, '', KEYS.top)) return errors;
  const c = value;
  const has = (obj, k) => isObject(obj) && k in obj;

  if (!SUPPORTED_SCHEMA_VERSIONS.includes(c.schemaVersion)) {
    const problem = c.schemaVersion === undefined ? 'is required' : `${JSON.stringify(c.schemaVersion)} is not a supported version`;
    err('schemaVersion', problem, `set it to one of: ${SUPPORTED_SCHEMA_VERSIONS.join(', ')}`);
  }
  if (has(c, '$schema')) str(c.$schema, '$schema');
  if (has(c, 'baseBranch')) str(c.baseBranch, 'baseBranch');
  if (has(c, 'docs')) paths(c.docs, 'docs', true);
  if (has(c, 'limits') && checkKeys(c.limits, 'limits', KEYS.limits)) {
    for (const k of KEYS.limits.required) if (k in c.limits) posInt(c.limits[k], at('limits', k));
  }

  const appNames = new Set();
  if (has(c, 'apps')) array(c.apps, 'apps', (app, p) => {
    if (!checkKeys(app, p, KEYS.app)) return;
    if ('name' in app && str(app.name, at(p, 'name'))) {
      match(NAME, 'use lowercase letters, digits and "-"')(app.name, at(p, 'name'));
      if (appNames.has(app.name)) err(at(p, 'name'), `"${app.name}" is used by another app`, 'give each app a unique name');
      appNames.add(app.name);
    }
    if ('path' in app) repoPath(app.path, at(p, 'path'), true);
    if ('docs' in app) paths(app.docs, at(p, 'docs'));
    const sp = at(p, 'sources');
    if ('sources' in app && checkKeys(app.sources, sp, KEYS.sources)) {
      if ('dirs' in app.sources) paths(app.sources.dirs, at(sp, 'dirs'));
      if ('exts' in app.sources) exts(app.sources.exts, at(sp, 'exts'));
    }
    const cp = at(p, 'checks');
    if ('checks' in app && checkKeys(app.checks, cp, KEYS.checks)) {
      for (const k of CHECK_KEYS) {
        if (!(k in app.checks) || !checkCommand(app.checks[k], at(cp, k))) continue;
        if (k !== 'lintFile') noFileWord(app.checks[k], at(cp, k));
        // The hook swaps whole array elements, so {file} glued into a word (--path={file}) is never replaced.
        else if (!app.checks[k].includes(FILE_WORD) || app.checks[k].some((w) => w !== FILE_WORD && w.includes(FILE_WORD))) {
          err(at(cp, k), `must contain ${FILE_WORD} as its own argument`, `make "${FILE_WORD}" its own array element where the file path goes`);
        }
      }
    }
    // The hooks pick an app's files by sources, so per-file lint and typecheck need it to know when to run.
    const needsSources = isObject(app.checks) && ('lintFile' in app.checks || 'typecheck' in app.checks);
    if (needsSources && !('sources' in app)) {
      err(sp, 'is required when checks.lintFile or checks.typecheck is set', 'add "sources": { "dirs": [...], "exts": [...] } so the hooks know which files belong to this app');
    }
  }, true);

  if (has(c, 'fullCheck')) array(c.fullCheck, 'fullCheck', (cmd, p) => { if (checkCommand(cmd, p)) noFileWord(cmd, p); }, true);
  if (has(c, 'protectedPaths')) paths(c.protectedPaths, 'protectedPaths', true);

  if (has(c, 'reviews')) array(c.reviews, 'reviews', (r, p) => {
    if (!checkKeys(r, p, KEYS.review)) return;
    if ('skill' in r) str(r.skill, at(p, 'skill'));
    if ('verdict' in r && str(r.verdict, at(p, 'verdict'))) match(VERDICT, 'use upper case such as "CHECKOUT"')(r.verdict, at(p, 'verdict'));
    if ('paths' in r) paths(r.paths, at(p, 'paths'), true);
  });
  // To declare no security paths, leave the key out: an empty list reads like a forgotten value.
  if (has(c, 'securityPaths')) paths(c.securityPaths, 'securityPaths', true);

  // A copied template that still holds `<...>` would run with nonsense values, so it fails here.
  const walk = (v, p) => {
    if (typeof v === 'string' && PLACEHOLDER.test(v)) err(p, `"${v}" still contains a placeholder`, 'replace <...> with the real value');
    else if (Array.isArray(v)) v.forEach((item, i) => walk(item, at(p, i)));
    else if (isObject(v)) for (const [k, item] of Object.entries(v)) walk(item, at(p, k));
  };
  walk(c, '');
  return errors;
}

/** Never throws; any problem gives config null so callers (the guard in P1b) can fail closed. */
export function loadConfig(projectDir, rel = '.claude/project.config.json') {
  let text;
  try {
    text = fs.readFileSync(path.join(projectDir, rel), 'utf8');
  } catch (e) {
    const missing = e instanceof Error && 'code' in e && e.code === 'ENOENT';
    const problem = missing ? 'file not found' : `cannot be read (${e instanceof Error ? e.message : String(e)})`;
    return { config: null, errors: [`${rel}: ${problem}. Fix: create it from the agent-kit template and fill in every value`] };
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    return { config: null, errors: [`${rel}: is not valid JSON (${detail}). Fix: correct the JSON syntax`] };
  }
  const errors = validateConfig(value);
  return { config: errors.length ? null : value, errors };
}
