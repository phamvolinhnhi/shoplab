// Pure logic shared by the agent-kit hooks: which paths are protected and which app owns a file.
// Everything project-specific comes from .claude/project.config.json; nothing here names a stack.
import path from 'node:path';

// Files that control the agent itself, protected whatever the config says, so a config that forgets
// them cannot hand the agent its own permissions.
export const CORE_PROTECTED = [
  '.claude/settings.json',
  '.claude/project.config.json',
  '.claude/settings.local.json',
  '.claude/agent-kit/',
  '.github/workflows',
  '.env',
];

/** CORE_PROTECTED plus the config's protectedPaths, without duplicates. */
export function protectedList(config) {
  return [...new Set([...CORE_PROTECTED, ...config.protectedPaths])];
}

const WRITE_VERBS = new Set(['rm', 'mv', 'cp', 'tee', 'truncate', 'chmod', 'ln']);
const GIT_WRITE = new Set(['checkout', 'restore', 'rm', 'mv']);
const IN_PLACE = /^(-[a-zA-Z]*i|--in-place)/;

/**
 * Split a shell command into simple commands (on unquoted `;` `&&` `||` `|` `&` `(` `)` newline).
 * Quotes are respected, so text inside `--body "..."` is one word and never an operator.
 * Returns [{ words, redirects }]: words are de-quoted; redirects are `>`/`>>`/`&>` targets
 * (fd duplication such as `2>&1` is not a target).
 */
export function splitShell(command) {
  const segments = [];
  let seg = { words: [], redirects: [] };
  let word = '';
  let inWord = false;
  let quoted = false; // the current word contains quoted text, so it is not an fd number
  let redirectNext = false;

  const endWord = () => {
    if (!inWord) return;
    (redirectNext ? seg.redirects : seg.words).push(word);
    redirectNext = false;
    word = '';
    inWord = false;
    quoted = false;
  };
  const endSegment = () => {
    endWord();
    if (seg.words.length || seg.redirects.length) segments.push(seg);
    seg = { words: [], redirects: [] };
  };

  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === "'" || c === '"') {
      const close = command.indexOf(c, i + 1);
      const end = close < 0 ? command.length : close;
      let text = command.slice(i + 1, end);
      if (c === '"') text = text.replace(/\\(["\\$`])/g, '$1');
      word += text;
      inWord = quoted = true;
      i = end;
    } else if (c === '\\') {
      word += command[i + 1] ?? '';
      inWord = true;
      i++;
    } else if (/\s/.test(c) && c !== '\n') {
      endWord();
    } else if (c === '>') {
      if (inWord && !quoted && /^\d+$/.test(word)) [word, inWord] = ['', false]; // `2>`: fd, not a word
      endWord();
      if (command[i + 1] === '>') i++;
      if (command[i + 1] === '&') {
        // `>&1`: duplicate an fd, nothing is written to a path
        i++;
        while (/[\d-]/.test(command[i + 1] ?? '')) i++;
      } else {
        redirectNext = true;
      }
    } else if (c === '&' && command[i + 1] === '>') {
      endWord();
      i++;
      if (command[i + 1] === '>') i++;
      redirectNext = true;
    } else if (';&|()\n'.includes(c)) {
      endSegment();
      if ((c === '&' || c === '|') && command[i + 1] === c) i++;
    } else {
      word += c;
      inWord = true;
    }
  }
  endSegment();
  return segments;
}

/**
 * True when `word` names protected path `p` without its trailing slash, or a folder that contains it:
 * `rm -rf .claude/agent-kit` or `rm -rf .claude` would delete the guard, yet hold no `.claude/agent-kit/` substring.
 * `.` and `..` paths are left out, so `cp x .` still runs.
 */
function isDirOf(word, p) {
  const w = path.posix.normalize(word).replace(/\/+$/, '');
  if (w === '.' || w === '' || w.startsWith('-') || w.startsWith('..')) return false;
  const target = p.replace(/\/+$/, '');
  return w === target || w.endsWith(`/${target}`) || target.startsWith(`${w}/`);
}

/**
 * Best-effort guard for Bash: settings.json denies Edit/Write on protected paths, but a shell command
 * (`sed -i`, `>`, `rm`...) would bypass that. Each simple command is checked on its own, so reading,
 * commenting (`gh pr comment --body "..."`, whatever the text says) and generating new files stay allowed.
 * `list` null means the config is unusable: then every write is blocked (fail closed), reads still run.
 * Returns what was hit (a protected path, or with a null list the write target or verb), or null.
 */
export function blockedPath(command, list) {
  const hit = (s) => list?.find((p) => s.includes(p) || isDirOf(s, p)) ?? null;
  for (const { words, redirects } of splitShell(command)) {
    for (const target of redirects) {
      if (list === null && target !== '/dev/null') return target || '>';
      if (hit(target)) return hit(target);
    }
    const verb = words.find((w) => WRITE_VERBS.has(w))
      ?? words.find((w, i) => w === 'git' && GIT_WRITE.has(words[i + 1]))
      ?? (words.some((w) => w === 'sed' || w === 'perl') ? words.find((w) => IN_PLACE.test(w)) : undefined);
    if (verb === undefined) continue;
    if (list === null) return verb;
    for (const w of words) {
      if (hit(w)) return hit(w);
    }
  }
  return null;
}

/** Repo-relative POSIX path of `file` (absolute, or relative to projectDir). */
export function toRel(projectDir, file) {
  return path.relative(projectDir, path.resolve(projectDir, file)).split(path.sep).join('/');
}

/**
 * The app that owns `rel` (a repo-relative path), with the path inside the app, or null.
 * The longest app path containing the file owns it ("." is the whole repo); the file then counts only
 * when it is under one of that app's sources.dirs and has one of its sources.exts.
 */
export function appOf(config, rel) {
  if (rel === '..' || rel.startsWith('../') || path.isAbsolute(rel)) return null;
  let owner = null;
  for (const app of config.apps) {
    const base = app.path === '.' ? '' : `${app.path.replace(/\/+$/, '')}/`;
    if (rel.startsWith(base) && (!owner || base.length > owner.base.length)) owner = { app, base };
  }
  const sources = owner?.app.sources;
  if (!sources) return null;
  const file = rel.slice(owner.base.length);
  if (!sources.dirs.some((d) => file.startsWith(d)) || !sources.exts.includes(path.extname(file))) return null;
  return { app: owner.app, file };
}

/** What lint-file runs for `file`: `{ app, appDir, file, command }`, or null when the app has no lintFile. */
export function lintTarget(config, projectDir, file) {
  const hit = appOf(config, toRel(projectDir, file));
  const lintFile = hit?.app.checks?.lintFile;
  if (!lintFile) return null;
  return {
    app: hit.app.name,
    appDir: path.join(projectDir, hit.app.path),
    file: hit.file,
    command: lintFile.map((w) => (w === '{file}' ? hit.file : w)),
  };
}

/** Names of apps with checks.typecheck whose source files changed, from `git status --porcelain`. */
export function changedApps(config, porcelain) {
  const names = new Set();
  for (const line of porcelain.split('\n')) {
    const file = line.slice(3).split(' -> ').pop()?.trim() ?? '';
    const hit = file ? appOf(config, file) : null;
    if (hit?.app.checks?.typecheck) names.add(hit.app.name);
  }
  return [...names].sort();
}

/**
 * The executable and arguments for a check run with cwd = appDir. A first word with "/" is a path from
 * the app dir (as doctor looks it up); any other name is found on PATH. No shell is involved.
 */
export function resolveCommand(appDir, command) {
  const [cmd, ...args] = command;
  return { file: cmd.includes('/') ? path.resolve(appDir, cmd) : cmd, args };
}
