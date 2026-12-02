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
  'evidence/kpi/',
  'apps/api/src/database/migrations/',
  '.env',
];

const WRITE_CMD = /(^|[\s;&|(])(sed\s+[^|;&]*-i|perl\s+[^|;&]*-i|tee|rm|mv|cp|truncate|chmod|ln|git\s+(checkout|restore|rm|mv))(\s|$)/;
const REDIRECT_TARGET = /(?:^|[^0-9&>])>{1,2}\s*["']?([^\s"';&|]+)/g;

/**
 * Best-effort guard for Bash: `.claude/settings.json` denies Edit/Write on protected paths, but
 * a shell command (`sed -i`, `>`, `rm`...) would bypass that. Reading (cat, grep, git diff) and
 * generating a NEW migration via `pnpm typeorm migration:generate` stay allowed.
 * Returns the protected path that was hit, or null.
 */
export function blockedPath(command) {
  const hit = (s) => PROTECTED.find((p) => s.includes(p)) ?? null;
  for (const m of command.matchAll(REDIRECT_TARGET)) {
    const target = hit(m[1]);
    if (target) return target;
  }
  if (WRITE_CMD.test(command)) return hit(command);
  return null;
}
