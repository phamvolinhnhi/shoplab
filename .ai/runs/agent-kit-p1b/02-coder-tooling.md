## Coder (tooling): agent-kit P1b phase A (run folder .ai/runs/agent-kit-p1b/, save as 02-coder-tooling.md)

Phase A of `01-planner.md` (D1–D10) is done. All 183 kit and hook tests pass, and `pnpm lint` and `pnpm typecheck` pass. `pnpm test` exits 1, but only at its last step: `doctor` reports the new D7 error. This is expected until the Owner switches `settings.json`. Nothing was changed in `.claude/settings.json`, `.claude/project.config.json`, `apps/`, `governance/` or `.github/`. The old `.claude/hooks/guard-protected-paths.mjs`, `.claude/hooks/lib.mjs`, `typecheck-on-stop.mjs` and `typecheck-on-stop.test.mjs` were not edited (D10).

### Changes per file
- **`.claude/agent-kit/lib.mjs`** (new; D1, D2, D4, D5):
  - `CORE_PROTECTED` is the D1 list. `protectedList(config)` returns the core list plus `config.protectedPaths`, with duplicates removed.
  - `splitShell` is copied unchanged.
  - `blockedPath(cmd, list)` uses the same substring match and splitting as before. With `list === null` it blocks every write: a write verb, a git write, an in-place `sed`/`perl`, or a redirect to anything other than `/dev/null` (D2).
  - `appOf(config, rel)`: `"."` means the whole repo, the longest app path wins, and `..` or absolute paths give `null` (D4).
  - `lintTarget(config, projectDir, file)` returns `{app, appDir, file, command}`, with `{file}` replaced by the path relative to the app dir.
  - `changedApps(config, porcelain)` counts only apps that have `checks.typecheck`.
  - Two extra helpers not listed in the plan: `toRel` and `resolveCommand(appDir, command)`. With `resolveCommand`, a first word containing `/` resolves from the app dir and any other name comes from PATH (D5).
- **`.claude/agent-kit/guard-protected-paths.mjs`** (new; D2, D3):
  - Project dir is `CLAUDE_PROJECT_DIR`, or the repo containing the script (`../..`) when that is unset or empty. It never uses `input.cwd`.
  - Reads `loadConfig`. A config that is missing, invalid or still has a placeholder gives a `null` list (fail closed). The message names the config and `run node .claude/agent-kit/doctor.mjs; ask the Owner to fix the config`.
  - Bad stdin or any throw exits 2.
- **`.claude/hooks/lint-file.mjs`** (D5):
  - Runs `checks.lintFile` with cwd = app dir, through `execFileSync` with no shell.
  - Lint failure exits 2 with `Lint failed for <repo-relative path>` and the linter output.
  - ENOENT exits 0. An invalid config prints `lint-file skipped: <error>` and exits 0.
- **`.claude/hooks/check-on-stop.mjs`** (new; D6):
  - Runs `checks.typecheck` with cwd = app dir.
  - `git status`, `git diff` and `ls-files` are limited to the paths of apps that have a typecheck.
  - `MAX_BLOCKS = 3`. Temp files are named `agent-kit-check-<sha256(projectDir)[0:12]>-<pass|session>`. The messages are unchanged.
  - An invalid config prints `check-on-stop skipped: ...` and exits 0.
- **`.claude/agent-kit/lib.test.mjs`** (new; 15 tests for AC1–AC5, AC7, AC10):
  - Every old blocked and allowed case from `hooks.test.mjs`, now run with `protectedList(<ShopLab config>)`.
  - The kit folder is blocked even though the ShopLab config leaves it out.
  - D2 null-list cases, the guard run through spawn for AC2–AC4, and the overlap and `..` cases of `appOf`.
- **`.claude/hooks/hooks.test.mjs`** (rewritten; 26 tests for AC6 and AC8 on ShopLab, python-single and three-apps):
  - Each case runs in a temp git repo with fake tools that log `cwd|args`.
  - Also covers: two project dirs do not share a cache, temp names contain no project name, and an invalid config gives exit 0 from the Stop hook.
  - Temp files are cleaned up. The old pure-logic tests moved to `lib.test.mjs`.
- **`.claude/agent-kit/doctor.mjs`** (D7):
  - New `hasGuardHook(settings)`. The matcher counts as Bash when it is absent, `""`, `"*"`, or a `|` list that includes `Bash`.
  - Error text is exactly as in the plan. The check is skipped when `settings.json` is missing or invalid.
  - `--print settings` now also prints `hooks.PreToolUse` with the Bash guard entry.
- **`.claude/agent-kit/doctor.test.mjs`** (AC9):
  - 8 new D7 cases. These give the error: no `hooks` key, the old `.claude/hooks/` path, an `Edit` matcher, `PreToolUse` that is not a list. These do not: `Bash`, `*`, `Bash|Edit`, no matcher.
  - The `--print settings` shape test now expects the `hooks` key. The "deny/allow not lists" case now also expects the guard error.
  - **Real-repo tolerance:** `isSwitchPending` checks whether the live `settings.json` still contains `.claude/hooks/guard-protected-paths.mjs`. Only while it does, the three real-repo tests (AC8 real repo, D6 CLI, AC9 ShopLab sync) accept exactly the one D7 error. Once the Owner switches the path, that list is empty and the tests are strict again with no code change. Phase B may delete the filter.
- **`.claude/hooks/README.md`**: new paths and the hook table, the core list, fail-closed (D2), a note that the old files stay live until the switch, and five "Try it" commands. I ran all five: exit codes 2, 2, 0, 2, 0, as documented.
- **`docs/agent-kit-adoption-plan.md`**:
  - Status line: P1b in progress, phase A done, waiting for the Owner's `settings.json` switch.
  - D8 recorded as Owner decision (b): no lint/typecheck for `.claude/**/*.mjs` and no new dependencies.
  - D9 marked done in P1a. A cross-reference was added in the v3.1 history.

### Commands run
- `node --test .claude/agent-kit/*.test.mjs .claude/hooks/*.test.mjs`: 183 pass, 0 fail.
- `node .claude/agent-kit/doctor.mjs`: exit 1, `1 errors, 0 warnings`. The one error is the expected D7 finding.
- `pnpm lint`: exit 0.
- `pnpm typecheck`: exit 0.
- `pnpm test`: exit 1.
  - web Vitest 16/16, api Jest 9/9, node tests 196/196.
  - Only the final `node .claude/agent-kit/doctor.mjs` fails, on the D7 error. It goes green after Owner step 1.
- README "Try it" commands: all five give the exit codes shown in the README.

### Deviations from the plan
1. `check-on-stop`: when a typecheck tool is missing (ENOENT), it prints a skip line and does **not** cache a pass, so the state is checked again once the tool is installed. The plan did not cover this case.
2. With ENOENT, `lint-file` exits 0 also when the app dir itself is missing (spawn reports a missing cwd as ENOENT). The tests create the app dirs.
3. Two extra exports in `lib.mjs`: `toRel` and `resolveCommand`.
4. `lint-file` and `check-on-stop` keep the `input.cwd` fallback for the project dir. D3 applies to the guard only.
5. Not verified:
   - AC11, which comes after the Owner steps.
   - A real ESLint error caught through the new `lint-file`, which would need a temp file under `apps/`. That was out of bounds, so only the pass path (`apps/api/src/main.ts`, exit 0) was checked against the real ESLint.

### Open questions / Owner steps
- **Owner step 1:** in `.claude/settings.json`, change PreToolUse Bash to `node "$CLAUDE_PROJECT_DIR/.claude/agent-kit/guard-protected-paths.mjs"` and Stop to `.../.claude/hooks/check-on-stop.mjs` (timeout 300). Then restart the session or check with `/hooks`. After that, `doctor` and `pnpm test` should be green.
- **Phase B:** delete the 4 old files. The old `.claude/hooks/lib.mjs` no longer has its own unit tests, because they moved to the new lib; only `typecheck-on-stop.test.mjs` still exercises it. Optionally remove the `isSwitchPending` filter in `doctor.test.mjs`.
- **Owner step 3:** add `.claude/agent-kit/` to `protectedPaths` together with `Edit(.claude/agent-kit/**)` in deny.
- Security review is required (the plan's risk flag): the guard's list source and its fail-closed behaviour changed.

Files: `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.mjs`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/guard-protected-paths.mjs`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.test.mjs`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.mjs`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.test.mjs`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/lint-file.mjs`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/check-on-stop.mjs`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/hooks.test.mjs`, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/README.md`, `/home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md`.
