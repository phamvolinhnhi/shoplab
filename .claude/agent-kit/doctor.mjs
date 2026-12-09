// agent-kit doctor: checks that the repo matches .claude/project.config.json before any agent relies on it,
// so a wrong path or a missing skill fails in the test run instead of halfway through an agent session.
// It assumes no stack: it only reads files and looks commands up on PATH, and never runs anything.
// Comparing the config with settings.json, workflows and CODEOWNERS comes in a later kit version.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';

const CONFIG_REL = '.claude/project.config.json';
const VERSION_REL = '.claude/agent-kit/VERSION';
const VERSION_KEYS = ['version', 'coreSkills'];
const SEMVER = /^\d+\.\d+\.\d+$/;
const here = path.dirname(fileURLToPath(import.meta.url));

// Probes swallow every error (EACCES, ENOTDIR, ...): a broken repo must become a finding, never a crash.
const stat = (p) => { try { return fs.statSync(p); } catch { return null; } };
const isFile = (p) => stat(p)?.isFile() ?? false;
const isDir = (p) => stat(p)?.isDirectory() ?? false;
const isExecutable = (p) => {
  if (!isFile(p)) return false;
  try { fs.accessSync(p, fs.constants.X_OK); return true; } catch { return false; }
};
// Config paths are prefixes: "src/pages/CartPage" stands for CartPage.tsx, CartPage.test.tsx and so on.
const prefixExists = (root, prefix) => {
  if (prefix.endsWith('/')) return isDir(path.join(root, prefix));
  const full = path.join(root, prefix);
  if (stat(full)) return true;
  try {
    return fs.readdirSync(path.dirname(full)).some((name) => name.startsWith(path.basename(full)));
  } catch {
    return false;
  }
};
// Empty PATH entries are dropped so the current directory is never searched by accident.
const onPath = (cmd, pathEnv) => pathEnv.split(path.delimiter).filter(Boolean)
  .some((dir) => isExecutable(path.join(dir, cmd)));

/** Reads VERSION (`key: value` lines, `#` comments). Never throws. */
export function readVersion(projectDir) {
  const errors = [];
  const err = (key, problem) => errors.push(`${VERSION_REL}${key ? ` ${key}` : ''}: ${problem}. `
    + 'Fix: copy VERSION again from the kit release; do not edit it');
  let text;
  try {
    text = fs.readFileSync(path.join(projectDir, VERSION_REL), 'utf8');
  } catch {
    return { version: null, coreSkills: [], errors: [`${VERSION_REL}: file not found. `
      + 'Fix: copy VERSION from the agent-kit release you use; do not edit it'] };
  }
  const values = {};
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) return;
    const colon = line.indexOf(':');
    if (colon < 1) return err('', `line ${i + 1} is not "key: value"`);
    const key = line.slice(0, colon).trim();
    if (!VERSION_KEYS.includes(key)) return err(key, `is not a known key (use only ${VERSION_KEYS.join(', ')})`);
    values[key] = line.slice(colon + 1).trim();
  });
  let version = null;
  let coreSkills = [];
  if (!('version' in values)) err('version', 'is required');
  else if (!SEMVER.test(values.version)) err('version', `"${values.version}" is not a version like 1.2.3`);
  else version = values.version;
  // An empty list would silently turn off the core-name check on reviews.
  const names = (values.coreSkills ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (names.length === 0) err('coreSkills', 'is required');
  else coreSkills = names;
  return { version, coreSkills, errors };
}

/** Checks the repo against its config. Never throws; returns findings as `<where>: <problem>. Fix: <hint>`. */
export function runDoctor(projectDir, { pathEnv = process.env.PATH ?? '' } = {}) {
  const errors = [];
  const warnings = [];
  if (!isDir(projectDir)) {
    errors.push(`${projectDir}: is not a directory. Fix: pass the repo root with --project <dir>`);
    return { errors, warnings };
  }
  const { config, errors: configErrors } = loadConfig(projectDir, CONFIG_REL);
  // loadConfig already names the file for a missing file or bad JSON; validator errors only carry the JSON path.
  for (const e of configErrors) errors.push(e.startsWith(`${CONFIG_REL}: `) ? e : `${CONFIG_REL} ${e}`);
  const version = readVersion(projectDir);
  errors.push(...version.errors);
  if (!config) return { errors, warnings };

  const where = (p) => `${CONFIG_REL} ${p}`;
  const rel = (p) => path.join(projectDir, p);
  const needFile = (p, at) => {
    if (!isFile(rel(p))) errors.push(`${where(at)}: "${p}" is not a file. Fix: create it or remove it from the list`);
  };

  config.docs.forEach((p, i) => needFile(p, `docs[${i}]`));
  const appExists = config.apps.map((app, i) => {
    (app.docs ?? []).forEach((p, j) => needFile(p, `apps[${i}].docs[${j}]`));
    if (isDir(rel(app.path))) return true;
    errors.push(`${where(`apps[${i}].path`)}: "${app.path}" is not a directory. `
      + 'Fix: point path at the app folder, relative to the repo root');
    return false;
  });
  (config.securityPaths ?? []).forEach((p, i) => {
    if (!prefixExists(projectDir, p)) {
      errors.push(`${where(`securityPaths[${i}]`)}: "${p}" matches no file or folder. `
        + 'Fix: correct the prefix or remove it');
    }
  });

  // Only command[0] is looked up: arguments and {file} are the tool's business.
  // base is null when the app folder is missing: that is already an error, so its path-style commands are skipped.
  const checkCommand = (cmd, at, base, baseName) => {
    if (!cmd.includes('/')) {
      if (!onPath(cmd, pathEnv)) {
        warnings.push(`${where(at)}: "${cmd}" was not found on PATH. `
          + 'Fix: install it (this is expected before dependencies are installed)');
      }
    } else if (base !== null && !isExecutable(path.join(base, cmd))) {
      warnings.push(`${where(at)}: "${cmd}" is not an executable file in ${baseName}. `
        + 'Fix: install dependencies or correct the path');
    }
  };
  config.apps.forEach((app, i) => {
    for (const [key, command] of Object.entries(app.checks ?? {})) {
      const base = appExists[i] ? rel(app.path) : null;
      checkCommand(command[0], `apps[${i}].checks.${key}[0]`, base, `"${app.path}"`);
    }
  });
  config.fullCheck.forEach((command, i) => {
    checkCommand(command[0], `fullCheck[${i}][0]`, projectDir, 'the repo root');
  });

  (config.reviews ?? []).forEach((r, i) => {
    const at = where(`reviews[${i}].skill`);
    if (version.coreSkills.includes(r.skill)) {
      errors.push(`${at}: "${r.skill}" is a core agent-kit skill. `
        + 'Fix: point reviews at a project review skill with its own name');
    } else if (!isFile(rel(`.claude/skills/${r.skill}/SKILL.md`))) {
      errors.push(`${at}: ".claude/skills/${r.skill}/SKILL.md" does not exist. `
        + 'Fix: create the skill or correct the name');
    }
  });
  return { errors, warnings };
}

function main(argv) {
  let projectDir = path.resolve(here, '../..');
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--project' && argv[i + 1] !== undefined) {
      projectDir = path.resolve(argv[i + 1]);
      i += 1;
    } else {
      process.stderr.write(`agent-kit doctor: unknown argument "${argv[i]}"\n`
        + 'Usage: node .claude/agent-kit/doctor.mjs [--project <dir>]\n');
      return 2;
    }
  }
  const { errors, warnings } = runDoctor(projectDir);
  const lines = [...errors.map((e) => `error: ${e}`), ...warnings.map((w) => `warning: ${w}`)];
  lines.push(`agent-kit doctor: ${errors.length} errors, ${warnings.length} warnings`);
  process.stdout.write(`${lines.join('\n')}\n`);
  return errors.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
