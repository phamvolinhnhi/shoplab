// Pure logic shared by the Claude Code hooks in this folder (tested in hooks.test.mjs).
import path from 'node:path';

/** Which app lints this file, mirroring each app's `lint` script. null = not linted. */
export function lintTarget(projectDir, filePath) {
  const rel = path.relative(projectDir, path.resolve(projectDir, filePath)).split(path.sep).join('/');
  const rules = [
    { app: 'api', dirs: ['src/', 'test/'], exts: ['.ts'] },
    { app: 'web', dirs: ['src/', 'e2e/'], exts: ['.ts', '.tsx'] },
  ];
  for (const { app, dirs, exts } of rules) {
    const prefix = `apps/${app}/`;
    if (!rel.startsWith(prefix)) continue;
    const inApp = rel.slice(prefix.length);
    if (dirs.some((d) => inApp.startsWith(d)) && exts.includes(path.extname(rel))) {
      return { app, appDir: path.join(projectDir, 'apps', app), file: inApp };
    }
  }
  return null;
}

/** Apps whose TypeScript changed, from `git status --porcelain` output. */
export function changedApps(porcelain) {
  const apps = new Set();
  for (const line of porcelain.split('\n')) {
    const file = line.slice(3).split(' -> ').pop()?.trim() ?? '';
    const m = /^apps\/(api|web)\/.+\.tsx?$/.exec(file);
    if (m) apps.add(m[1]);
  }
  return [...apps].sort();
}

// Paths only a human may change (AGENTS.md "Boundaries", governance/permission-matrix.md).
export const PROTECTED = [
  '.github/workflows',
  'governance/',
  '.claude/settings.json',
  '.claude/project.config.json',
  'evidence/kpi/',
  'apps/api/src/database/migrations/',
  '.env',
];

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
 * Best-effort guard for Bash: `.claude/settings.json` denies Edit/Write on protected paths, but
 * a shell command (`sed -i`, `>`, `rm`...) would bypass that. Each simple command is checked on
 * its own, so reading (cat, grep, git diff), commenting (`gh pr comment --body "..."`, whatever
 * the text says) and generating a NEW migration via `pnpm typeorm migration:generate` stay allowed.
 * Returns the protected path that was hit, or null.
 */
export function blockedPath(command) {
  const hit = (s) => PROTECTED.find((p) => s.includes(p)) ?? null;
  for (const { words, redirects } of splitShell(command)) {
    for (const target of redirects) {
      if (hit(target)) return hit(target);
    }
    const writes =
      words.some((w) => WRITE_VERBS.has(w)) ||
      words.some((w, i) => w === 'git' && GIT_WRITE.has(words[i + 1])) ||
      (words.some((w) => w === 'sed' || w === 'perl') && words.some((w) => IN_PLACE.test(w)));
    if (writes) {
      for (const w of words) {
        if (hit(w)) return hit(w);
      }
    }
  }
  return null;
}
