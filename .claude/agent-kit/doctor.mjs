// agent-kit doctor: checks that the repo matches .claude/project.config.json before any agent relies on it,
// so a wrong path or a missing skill fails in the test run instead of halfway through an agent session.
// It assumes no stack: it only reads files and looks commands up on PATH, and never runs or writes anything;
// --print gives the settings, --allowedTools and CODEOWNERS snippets to paste by hand.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.mjs';

const CONFIG_REL = '.claude/project.config.json';
const VERSION_REL = '.claude/agent-kit/VERSION';
const SETTINGS_REL = '.claude/settings.json';
const WORKFLOWS_REL = '.github/workflows';
const CODEOWNERS_FILES = ['.github/CODEOWNERS', 'CODEOWNERS', 'docs/CODEOWNERS']; // GitHub's lookup order
const PRINT_KINDS = ['settings', 'allowed-tools', 'codeowners'];
const USAGE = `Usage: node .claude/agent-kit/doctor.mjs [--project <dir>] [--print ${PRINT_KINDS.join('|')}]\n`;
const VERSION_KEYS = ['version', 'coreSkills'];
const GUARD_REL = '.claude/agent-kit/guard-protected-paths.mjs';
// `|| exit 2`: Claude Code treats exit 1 as non-blocking, so a missing or unloadable guard must still block.
const GUARD_HOOK = { matcher: 'Bash', hooks: [{ type: 'command', command: `node "$CLAUDE_PROJECT_DIR/${GUARD_REL}" || exit 2` }] };
const FAILS_CLOSED = /\|\|\s*exit 2\s*$/;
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
const readText = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };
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

// Protected paths are prefixes. A folder needs "/**" in deny, or the files inside it stay editable.
// ".env" stands for every .env variant; Read is denied only for ".env" itself so ".env.example" stays readable.
const trimSlash = (p) => p.replace(/\/+$/, '');
const protectedKind = (p, projectDir) => {
  if (p === '.env') return 'env';
  return p.endsWith('/') || isDir(path.join(projectDir, p)) ? 'dir' : 'file';
};
const denyRules = (p, kind) => {
  if (kind === 'env') return ['Edit(**/.env*)', 'Read(**/.env)'];
  return [kind === 'dir' ? `Edit(${trimSlash(p)}/**)` : `Edit(${p})`];
};
const protectedKinds = (config, projectDir) => config.protectedPaths.map((p) => [p, protectedKind(p, projectDir)]);
const codeownersLine = (p, kind) => {
  if (kind === 'env') return '.env*';
  return kind === 'dir' ? `/${trimSlash(p)}/` : `/${p}`;
};

/** Commands an agent must be allowed to run: every check except lintFile (the hook runs it), then fullCheck. */
function checkCommands(config) {
  const appChecks = config.apps.flatMap((app) => Object.entries(app.checks ?? {})
    .filter(([key]) => key !== 'lintFile').map(([, command]) => command));
  return [...new Set([...appChecks, ...config.fullCheck].map((command) => command.join(' ')))];
}

// Claude Code runs a hook entry for every tool when its matcher is absent, "" or "*"; otherwise the matcher
// is a "|" list of tool names.
const matchesBash = (matcher) => matcher === undefined || matcher === '' || matcher === '*'
  || (typeof matcher === 'string' && matcher.split('|').map((m) => m.trim()).includes('Bash'));
/** True when settings register the kit guard as a PreToolUse hook that runs on Bash and fails closed. */
export function hasGuardHook(settings) {
  const entries = settings?.hooks?.PreToolUse;
  return Array.isArray(entries) && entries.some((e) => matchesBash(e?.matcher)
    && Array.isArray(e?.hooks) && e.hooks.some((h) => typeof h?.command === 'string'
      && h.command.includes(GUARD_REL) && FAILS_CLOSED.test(h.command)));
}

/** True when a permission rule lets the agent run `cmd`: `Bash(cmd)`, or `Bash(P:*)` / `Bash(P *)` on a word boundary. */
export function covers(rule, cmd) {
  const body = /^Bash\((.*)\)$/.exec(rule)?.[1];
  if (body === undefined) return false;
  if (body === cmd) return true;
  const prefix = /(:\*| \*)$/.test(body) ? body.slice(0, -2) : null;
  return prefix !== null && (cmd === prefix || cmd.startsWith(`${prefix} `));
}

// The flag value is a shell argument inside a YAML scalar, so finding the quoted string is enough (no YAML parser);
// trim() absorbs the line breaks of a list folded at its commas.
const ALLOWED_TOOLS = /--allowed-?[tT]ools(?:[\s=]+(?:"([^"]*)"|'([^']*)'))?/g;
const readAllowedTools = (text) => [...text.matchAll(ALLOWED_TOOLS)].map((m) => {
  const value = m[1] ?? m[2];
  return value === undefined ? null : value.split(',').map((t) => t.trim()).filter(Boolean);
});
// Only an agent that changes code must run the checks; a read-only reviewer does not need them.
const grantsEdit = (tools) => tools.some((t) => ['Edit', 'Write', 'MultiEdit'].includes(t)
  || t.startsWith('Edit(') || t.startsWith('Write('));

// Minimal gitignore-style matcher, enough for CODEOWNERS: a leading or inner "/" anchors the pattern at the
// root, a trailing "/" matches folders only, and "**", "*", "?" are wildcards.
const parseCodeowners = (text) => text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [pattern, ...owners] = l.split(/\s+/);
    const body = trimSlash(pattern);
    const anchored = body.includes('/');
    const source = body.replace(/^\//, '').split(/(\*\*|\*|\?)/).map((part) => ({ '**': '.*', '*': '[^/]*', '?': '[^/]' })[part]
      ?? part.replace(/[.+^${}()|[\]\\]/g, '\\$&')).join('');
    return { pattern, owners, dirOnly: pattern.endsWith('/'), re: new RegExp(`^${anchored ? '' : '(?:.*/)?'}${source}$`) };
  });
/** Owners of `target` (a repo path): the last matching line wins, and a line with no owners leaves it unowned. */
function ownersOf(codeowners, target, targetIsDir) {
  const parts = trimSlash(target).split('/');
  // A pattern owns a path when it matches the path or one of its parent folders.
  const candidates = parts.map((_, i) => ({ p: parts.slice(0, i + 1).join('/'), dir: i < parts.length - 1 || targetIsDir }));
  let owners = [];
  for (const line of codeowners) {
    if (candidates.some((c) => (c.dir || !line.dirOnly) && line.re.test(c.p))) owners = line.owners;
  }
  return owners;
}
const findCodeowners = (projectDir) => {
  const file = CODEOWNERS_FILES.find((f) => isFile(path.join(projectDir, f)));
  return file ? { file, lines: parseCodeowners(readText(path.join(projectDir, file)) ?? '') } : null;
};
const defaultOwner = (lines) => lines.findLast((l) => l.pattern === '*' && l.owners.length)?.owners.join(' ') ?? '@OWNER';

/** The snippet `--print <kind>` writes: rules and lines derived from a valid config, to merge by hand. */
export function renderPrint(kind, config, projectDir) {
  const allow = checkCommands(config).map((c) => `Bash(${c}:*)`);
  const kinds = protectedKinds(config, projectDir);
  if (kind === 'settings') {
    const deny = [...new Set(kinds.flatMap(([p, k]) => denyRules(p, k)))];
    return `${JSON.stringify({ permissions: { allow, deny }, hooks: { PreToolUse: [GUARD_HOOK] } }, null, 2)}\n`;
  }
  if (kind === 'allowed-tools') return `${allow.join(',')}\n`;
  const owner = defaultOwner(findCodeowners(projectDir)?.lines ?? []);
  return kinds.map(([p, k]) => `${codeownersLine(p, k)} ${owner}\n`).join('');
}

function checkSync(projectDir, config, errors, warnings) {
  const rel = (p) => path.join(projectDir, p);
  const kinds = protectedKinds(config, projectDir);
  const commands = checkCommands(config);

  const settingsText = readText(rel(SETTINGS_REL));
  let settings;
  if (settingsText === null) {
    errors.push(`${SETTINGS_REL}: file not found. Fix: create it; start from --print settings`);
  } else {
    try {
      settings = JSON.parse(settingsText);
    } catch (e) {
      errors.push(`${SETTINGS_REL}: is not valid JSON (${e.message}). Fix: correct the JSON syntax`);
    }
  }
  if (settings !== undefined) {
    const list = (v) => (Array.isArray(v) ? v : []);
    const deny = list(settings?.permissions?.deny);
    const allow = list(settings?.permissions?.allow);
    // Exact rules only: proving that a broader glob covers a path is not worth the matcher it needs.
    for (const [p, kind] of kinds) {
      for (const rule of denyRules(p, kind)) {
        if (!deny.includes(rule)) {
          errors.push(`${SETTINGS_REL} permissions.deny: no rule "${rule}" for protected path "${p}". `
            + `Fix: add "${rule}" to permissions.deny`);
        }
      }
    }
    for (const c of commands) {
      if (!allow.some((r) => covers(r, c))) {
        warnings.push(`${SETTINGS_REL} permissions.allow: no rule allows "${c}". Fix: add "Bash(${c}:*)" to permissions.allow`);
      }
    }
    // deny covers only the Edit/Write tools; without the guard a shell command can still write protected paths.
    if (!hasGuardHook(settings)) {
      errors.push(`${SETTINGS_REL} hooks.PreToolUse: no Bash hook runs "${GUARD_REL}" ending in "|| exit 2". Fix: add the hook from --print settings`);
    }
  }

  let workflows = [];
  try { workflows = fs.readdirSync(rel(WORKFLOWS_REL)).filter((n) => /\.ya?ml$/.test(n)).sort(); } catch { /* no workflows */ }
  for (const name of workflows) {
    const file = `${WORKFLOWS_REL}/${name}`;
    for (const tools of readAllowedTools(readText(rel(file)) ?? '')) {
      if (tools === null) {
        warnings.push(`${file}: cannot read the --allowedTools value. Fix: quote the comma-separated list`);
      } else if (grantsEdit(tools)) {
        for (const c of commands) {
          if (!tools.some((t) => covers(t, c))) {
            warnings.push(`${file}: --allowedTools has no rule that allows "${c}". Fix: add Bash(${c}:*) to the list`);
          }
        }
      }
    }
  }

  const codeowners = findCodeowners(projectDir);
  if (!codeowners) {
    warnings.push('CODEOWNERS: no file in .github/, the repo root or docs/. '
      + 'Fix: create .github/CODEOWNERS; start from --print codeowners');
    return;
  }
  const owner = defaultOwner(codeowners.lines);
  for (const [p, kind] of kinds) {
    if (ownersOf(codeowners.lines, p, kind === 'dir').length === 0) {
      warnings.push(`${codeowners.file}: protected path "${p}" has no owner. `
        + `Fix: add the line "${codeownersLine(p, kind)} ${owner}"`);
    }
  }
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
  checkSync(projectDir, config, errors, warnings);
  return { errors, warnings };
}

function main(argv) {
  let projectDir = path.resolve(here, '../..');
  let print = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--project' && argv[i + 1] !== undefined) {
      projectDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--print' && PRINT_KINDS.includes(argv[i + 1])) {
      print = argv[i + 1];
      i += 1;
    } else {
      process.stderr.write(`agent-kit doctor: unknown argument "${argv[i]}"\n${USAGE}`);
      return 2;
    }
  }
  if (print) {
    const { config } = loadConfig(projectDir, CONFIG_REL);
    if (config) {
      process.stdout.write(renderPrint(print, config, projectDir));
      return 0;
    }
  }
  // An invalid config with --print falls through here: report it instead of printing a snippet.
  const { errors, warnings } = runDoctor(projectDir);
  const lines = [...errors.map((e) => `error: ${e}`), ...warnings.map((w) => `warning: ${w}`)];
  lines.push(`agent-kit doctor: ${errors.length} errors, ${warnings.length} warnings`);
  process.stdout.write(`${lines.join('\n')}\n`);
  return errors.length ? 1 : 0;
}

// Node resolves a symlinked main module to its real path, so argv[1] must be resolved too or nothing runs.
const realPath = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && realPath(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
