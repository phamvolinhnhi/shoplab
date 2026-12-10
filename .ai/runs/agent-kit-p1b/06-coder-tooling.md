## Coder (tooling): agent-kit P1b, security fix round 1 (findings 2, 3, 4 of 05-security-reviewer.md)

The Owner approved editing `.claude/agent-kit/` with the Edit tool for this round. The three low findings are
deferred to a follow-up issue.

### Changes
- **Finding 2 (guard exits 1 when a kit module fails to load).**
  - `.claude/agent-kit/guard-protected-paths.mjs` now loads `config.mjs` and `lib.mjs` with `await import()`
    inside the `try`, so a missing or broken module exits 2.
  - `doctor.mjs` `GUARD_HOOK` (what `--print settings` writes) is now
    `node "$CLAUDE_PROJECT_DIR/.claude/agent-kit/guard-protected-paths.mjs" || exit 2`. The `|| exit 2` also
    covers a missing guard file.
  - D7 (`hasGuardHook`) now requires the command to end in `|| exit 2`; the error message says so.
- **Finding 3 (folder spelled without its slash, or a parent folder).**
  - `lib.mjs` has a new `isDirOf(word, p)`. `blockedPath` now also hits when a write word, after
    `path.posix.normalize` and trimming trailing slashes, equals a protected folder, ends in `/<protected>`
    (absolute path), or is a parent folder of a protected path.
  - `.`, empty, flags and `..` paths are excluded, so `cp a.txt .` still runs.
  - Known gap, documented in the hooks README: absolute parent folders (`rm -rf /abs/repo/.claude`) and
    `cd .claude && rm -rf agent-kit`. The `|| exit 2` backstop turns a deleted guard into "every Bash command
    blocked", so neither can silently switch the guard off.
- **Finding 4 (`settings.local.json` not protected).** `.claude/settings.local.json` is added to `CORE_PROTECTED`.

### Tests
- `lib.test.mjs`:
  - New: "AC1: a protected folder spelled without its slash, or a folder that holds a protected path, is blocked"
    (8 blocked commands, 5 allowed ones).
  - New: "AC2: a missing or broken kit module makes the guard exit 2, not 1" (the guard is copied alone, and
    then with a `config.mjs` that has a syntax error).
  - The kit-folder test now builds its list from a config with empty `protectedPaths`, so it keeps testing the
    core list after the Owner adds `.claude/agent-kit/` to the config. It also checks `settings.local.json`.
  - AC10 now accepts string-literal `import('./x.mjs')` and still rejects `require(` and computed `import(`.
- `doctor.test.mjs`:
  - `KIT_GUARD` and the `--print` expectation now include `|| exit 2`.
  - New D7 case: a guard command without `|| exit 2` is not the guard hook.

### Commands
- `node --test .claude/agent-kit/*.test.mjs .claude/hooks/*.test.mjs`: 178 pass, 3 fail. The three failures are
  the real-repo doctor tests (AC8, D6, AC9). They all show the same expected error, because the live
  `settings.json` hook does not end in `|| exit 2` yet. They turn green after Owner step A below.
- Live guard (pipe JSON):

  | Command | Exit |
  |---|---|
  | `rm -rf .claude/agent-kit` | 2 |
  | `rm -rf .claude` | 2 |
  | `tee .claude/settings.local.json` | 2 |
  | `cat .claude/agent-kit/lib.mjs` | 0 |

  `node /nonexistent/guard.mjs || exit 2` exits 2.
- `pnpm lint`: exit 0. `pnpm typecheck`: exit 0.

### Owner steps (agents cannot edit these files)
- **A. `.claude/settings.json`:**
  - Change the guard hook command to
    `node \"$CLAUDE_PROJECT_DIR/.claude/agent-kit/guard-protected-paths.mjs\" || exit 2`.
  - Add `"Edit(.claude/agent-kit/**)"` and `"Edit(.claude/settings.local.json)"` to `permissions.deny`.
    Claude Code applies Edit rules to every built-in file-editing tool (Edit, Write, NotebookEdit), so no separate
    `Write(...)` rule is needed. `doctor` checks only for the Edit rules.
- **B. `.claude/project.config.json`:** add `".claude/agent-kit/"` and `".claude/settings.local.json"` to
  `protectedPaths`. Do this in the same change as A, because `doctor` errors when a protected path has no deny rule.
- Then restart the session or check with `/hooks`, and rerun `pnpm test`.

### Process note
`.claude/hooks/README.md` was edited with a python3 heredoc. It is not a protected path.
