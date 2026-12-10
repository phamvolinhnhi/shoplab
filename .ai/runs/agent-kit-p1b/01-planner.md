## Planner: agent-kit P1b, hooks read the config (run folder `.ai/runs/agent-kit-p1b/`, save as `01-planner.md`)

**Scope check.** This is kit tooling under `.claude/` plus Markdown under `docs/`. It is approved as phase P1b in `docs/agent-kit-adoption-plan.md` §7. Nothing under `apps/` changes and the branch is not `claude/issue-*`, so the diff-size limit does not bind. Size is noted at the end. Agents cannot edit `.claude/settings.json` or `.claude/project.config.json`, so the Owner makes those edits (see "Owner steps"). There is no new dependency, so no escalation is needed. One question for the Owner sits in D8.

**Goal.** The guard, the lint hook and the Stop hook read `.claude/project.config.json` instead of hardcoded ShopLab paths. The guard and `lib.mjs` move into `.claude/agent-kit/`, the guard fails closed, and `doctor` checks that the guard hook is registered.

### Decisions
- **D1. Core list.** `lib.mjs` exports `CORE_PROTECTED = [".claude/settings.json", ".claude/project.config.json", ".claude/agent-kit/", ".github/workflows", ".env"]`. These are the files that control the agent itself. `governance/` and migrations stay project-specific in the config. `protectedList(config)` returns `CORE_PROTECTED ∪ config.protectedPaths` with duplicates removed. `blockedPath(command, list)` keeps today's substring match and splitting logic.
- **D2. Fail closed.** The guard loads the config with `loadConfig`. If the config is missing, unreadable, invalid JSON, fails validation or still has a placeholder, `list` is `null`. With `null`, every write is blocked: a write verb, a git write, an in-place `sed`/`perl`, or a redirect to anything other than `/dev/null`. Reads still run, so the agent can run `doctor` and escalate. The message names the config and says `run node .claude/agent-kit/doctor.mjs; ask the Owner to fix the config`. If stdin is not valid JSON, or anything throws, the guard exits 2. Today a throw exits 1, and Claude Code treats exit 1 as non-blocking, so the guard is silently skipped. This is stricter than "core list only", as plan §2 principle 4 asks.
- **D3. Project dir.** The guard uses `CLAUDE_PROJECT_DIR`. If that is not set, it uses the repo that contains the script (`../..` from its own folder), like `doctor`. It does not use `input.cwd`, because the agent controls the cwd.
- **D4. App matching.** One helper in `lib.mjs`, `appOf(config, relPath)`, decides which app a file belongs to:
  - The file must be under `app.path`. `"."` means the whole repo.
  - Its path inside the app must start with one of `sources.dirs`, and its extension must be in `sources.exts`.
  - If several app paths match, the longest wins.
  - Paths outside the repo (`..`) give `null`.

  `lintTarget(config, projectDir, file)` returns `{ app, appDir, file, command }` only when the app has `checks.lintFile`. `command` is `lintFile` with each `{file}` element replaced by the path relative to the app dir. `changedApps(config, porcelain)` returns the apps that have `checks.typecheck` and changed files, including renames and untracked files.
- **D5. Running checks.** Every check runs with cwd = the app dir. A command word that contains `/` is resolved from the app dir, which matches how `doctor` looks commands up; any other name comes from PATH. Commands run with `execFileSync` and no shell.
  - Lint fails: exit 2 with the linter output and the repo-relative path.
  - Linter executable missing (ENOENT): exit 0, because `doctor` already warns about it.
  - Config invalid: `lint-file` and `check-on-stop` print one stderr line and exit 0, without checking. Only the guard is a security control.
- **D6. Renaming `typecheck-on-stop.mjs` to `check-on-stop.mjs`.**
  - It runs `checks.typecheck` and skips apps that have none.
  - `git status` and `git diff` are limited to the paths of apps that have a typecheck.
  - `MAX_BLOCKS = 3` stays as a constant.
  - Temp files are named `agent-kit-check-<sha256(projectDir) first 12 hex>-<name>`.
  - The message stays `Typecheck failed (attempt n/3)`.
  - Behaviour change: only files inside `sources` trigger a typecheck, so for example `apps/web/vite.config.ts` no longer does.
- **D7. `doctor`.**
  - New check (§6 row "từ P1b", error): `settings.hooks.PreToolUse` must have an entry whose matcher covers Bash and whose command contains `.claude/agent-kit/guard-protected-paths.mjs`. The matcher covers Bash when it is absent, `""`, `"*"`, or a `|`-split list that includes `Bash`.
  - Message: `.claude/settings.json hooks.PreToolUse: no Bash hook runs ".claude/agent-kit/guard-protected-paths.mjs". Fix: add the hook from --print settings`.
  - `--print settings` adds `hooks.PreToolUse` with this guard entry (plan §5 says the printed snippet includes the guard hook).
  - The check is skipped when `settings.json` is missing or invalid (same short-circuit as P1a-3 D6).
- **D8. Lint/typecheck of `.claude/**/*.mjs`: deferred, needs an Owner decision.** The repo root has no eslint, typescript or tsconfig; they live only in `apps/*/node_modules`.
  - Reusing the api ESLint config does not work: ESLint ignores files outside its base path, and the config has no Node globals for `.mjs`.
  - `tsc --checkJs` cannot find `@types/node` from `.claude/`.
  - Doing either properly means root devDeps (`eslint`, `@eslint/js`, `globals`, `typescript`, `@types/node`). That is a new dependency, which is an escalation trigger.
  - Options for the Owner: (a) a follow-up PR that adds the root devDeps plus `eslint.config.mjs` and `tsconfig` for `.claude/`; (b) accept what exists now, where `node --test` imports or spawns every kit file, so a syntax error already fails `pnpm test`.
- **D9. Non-empty `sources.exts`: already done.** `config.mjs` enforces non-empty `exts` and requires `sources` whenever `lintFile` or `typecheck` is set (P1a). No change; the plan doc records it as done.
- **D10. Order with no gap in protection.** The old `.claude/hooks/guard-protected-paths.mjs`, `.claude/hooks/lib.mjs` and `typecheck-on-stop.mjs` stay untouched until the Owner switches the hook paths in `settings.json`. Deleting them earlier turns the guard into an exit-1 no-op. After the switch, a fresh session deletes them, because Claude Code reads hooks once at session start.

### Files
| File | Change |
|---|---|
| `.claude/agent-kit/lib.mjs` | new: `CORE_PROTECTED`, `protectedList`, `splitShell`, `blockedPath(cmd, list)`, `appOf`, `lintTarget`, `changedApps` |
| `.claude/agent-kit/guard-protected-paths.mjs` | new: D2, D3 |
| `.claude/agent-kit/lib.test.mjs` | new, from `hooks.test.mjs`: pure tests plus guard runs through spawn |
| `.claude/hooks/lint-file.mjs` | modify: D5, imports `../agent-kit/lib.mjs` and `config.mjs` |
| `.claude/hooks/check-on-stop.mjs` | new (replaces `typecheck-on-stop.mjs`): D6 |
| `.claude/hooks/hooks.test.mjs` | rewrite: runs `lint-file` and `check-on-stop` through spawn on all 3 configs (absorbs `typecheck-on-stop.test.mjs`) |
| `.claude/agent-kit/doctor.mjs`, `doctor.test.mjs` | D7 |
| `.claude/hooks/README.md` | new paths, D2, "Try it" commands |
| `docs/agent-kit-adoption-plan.md` | status P1b; D8 and D9 |
| delete (phase B) | `.claude/hooks/guard-protected-paths.mjs`, `.claude/hooks/lib.mjs`, `.claude/hooks/typecheck-on-stop.mjs`, `.claude/hooks/typecheck-on-stop.test.mjs` |

`pnpm test` already globs `.claude/hooks/*.test.mjs` and `.claude/agent-kit/*.test.mjs`, so root `package.json` does not change. `config.mjs`, the schema and the fixtures do not change either; the fixtures already list `.claude/agent-kit/`.

### Owner steps, in this order
1. After coder phase A: in `.claude/settings.json`, change the PreToolUse Bash command to `node "$CLAUDE_PROJECT_DIR/.claude/agent-kit/guard-protected-paths.mjs"` and the Stop command to `.../.claude/hooks/check-on-stop.mjs` (timeout 300 unchanged). Then restart the session or confirm with `/hooks`.
2. Coder phase B, in a new session: delete the old files, then run the full checks. Then tester and reviewer.
3. Last, just before merge: add `".claude/agent-kit/"` to `protectedPaths` in `.claude/project.config.json` **and** `"Edit(.claude/agent-kit/**)"` to `permissions.deny`, in the same edit, because `doctor` errors if only one is there. Rerun `pnpm test`. Any later fix inside `.claude/agent-kit/` needs the Owner to lift the deny.

`.github/CODEOWNERS` needs no change; its `*` line already covers `.claude/agent-kit/`.

### Acceptance criteria
- **AC1:** Every existing blocked and allowed case in `hooks.test.mjs` gives the same result with `protectedList(<ShopLab config>)`. `rm .claude/agent-kit/lib.mjs` and `git mv .claude/agent-kit/x y` are blocked even when the config leaves `.claude/agent-kit/` out.
- **AC2:** Config missing, invalid JSON, failing validation or with a placeholder → the guard exits 2 on `echo x > src/a.py`, `rm README.md` and `sed -i s/a/b/ x`, and stderr names the config and `doctor`. `cat README.md`, `git status`, `node .claude/agent-kit/doctor.mjs` and `ls > /dev/null` exit 0. Stdin that is not JSON → exit 2.
- **AC3:** Each fixture protects its own paths:
  - python-single: `rm migrations/0001.py` exits 2.
  - three-apps: `cp x services/api/migrations/a.sql` exits 2.
  - ShopLab: `rm apps/api/src/database/migrations/1700-Init.ts` exits 2.
  - Any fixture: `rm src/app.py` exits 0.
- **AC4:** The guard reads its config from `CLAUDE_PROJECT_DIR`; with that unset, from the repo that contains the script.
- **AC5:** `lintTarget` keeps the current ShopLab cases (`apps/api/src`/`test` `.ts`; `apps/web/src`/`e2e` `.ts`/`.tsx`; `vite.config.ts`, `README.md`, `apps/api/src/x.tsx` and `scripts/a.mjs` give `null`).
  - python-single: `src/a.py` → `app`, with `command` = `["ruff","check","src/a.py"]`; `setup.py` gives `null`.
  - three-apps: `services/api/internal/x.go` → `["gofmt","-l","internal/x.go"]`; `web/src/A.tsx` gives `null` (no `lintFile`).
  - A synthetic overlap (`"."` and `"web"`) picks `web`. `../x` gives `null`.
- **AC6:** `lint-file` run through spawn with a fake linter:
  - linter exits 1 → hook exits 2, with the linter output and the repo-relative path;
  - linter exits 0 → hook exits 0;
  - file outside `sources` → the linter is not run;
  - linter missing, or config invalid → exit 0;
  - the linter runs with cwd = app dir.
- **AC7:** `changedApps` handles renames and untracked files. With three-apps, a change under `services/api` alone gives `[]` (that app has no typecheck). With python-single, `src/a.py` gives `["app"]`.
- **AC8:** `check-on-stop` on each of the 3 configs keeps the 5 current behaviours:
  - nothing changed → no run;
  - a new untracked folder → it runs;
  - a cached pass → no rerun until a change;
  - a failure → exit 2 with `attempt 1/3`, never cached;
  - after 3 blocks → exit 0 with `human can take over`.

  Two project dirs do not share cache files, and the temp file names contain no project name.
- **AC9:** `doctor` gives the D7 error when the `hooks` key is missing, when it still has the old `.claude/hooks/` guard path, or when the matcher is `Edit`. It gives no error for `Bash`, `*` or `Bash|Edit`. Repos built from the 3 configs with `--print settings` give `0 errors, 0 warnings`.
- **AC10:** `lib.mjs`, the guard, `lint-file.mjs` and `check-on-stop.mjs` contain no `shoplab` (case-insensitive) and no `apps/`. Kit files import only `node:` modules and sibling files.
- **AC11:** After the Owner steps:
  - `pnpm test` passes and `doctor` reports 0 errors.
  - The README "Try it" commands give the exit codes shown there.
  - Editing a `.ts` file with a lint error under `apps/` is still caught by the lint hook.
  - No file under `.claude/` refers to the deleted paths.

### Test plan
- `lib.test.mjs` covers AC1–AC5, AC7 and AC10.
- `hooks.test.mjs` covers AC6 and AC8. Use a temp git repo per fixture, with the config copied to `.claude/project.config.json` and fake `pnpm`/`mypy`/`npm`/`ruff`/`gofmt` executables on PATH that record each call.
- `doctor.test.mjs` covers AC9; update the existing snippet and real-repo expectations.
- Run order: `node --test .claude/agent-kit/*.test.mjs .claude/hooks/*.test.mjs` → `node .claude/agent-kit/doctor.mjs` → `pnpm lint`, `pnpm typecheck`, `pnpm test` → the README "Try it" commands.
- No API e2e, Vitest or Playwright; no app code changes.

### Risk flags
- **security-review: required.** The guard enforces the agent's permission boundary. This PR changes where its list comes from, how it fails, and which paths deny covers. A mistake would let agents silently write to human-only paths.
- **needs-human-review:** the Owner edits `settings.json` and `project.config.json`.
- No checkout-review; nothing touches cart, checkout, orders or payment.

### Size
L by line count: about 10 changed or new files plus 4 deleted, roughly +500/−250. Recommended as one PR anyway: splitting would mean two rounds of Owner settings edits around the same shared `lib.mjs`. If a split is required: P1b-1 = guard + `lib.mjs` + `doctor` (D1–D4, D7); P1b-2 = `lint-file` + `check-on-stop` (D5, D6). Needs Owner "Plan approved" and an answer on D8.

Paths: `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/settings.json`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json`, `/home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md`.
