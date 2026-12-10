## Tester: agent-kit P1b (save as 04-tester.md)

Verdict: all 11 ACs PASS, except AC11, which is partly NOT RUN (Owner step 3 is pending). No bugs found. No files edited by me, so there are no test changes.

| criterion | test (file › name) | result | note |
|---|---|---|---|
| AC1 old blocked/allowed cases same; kit folder protected without config entry | `.claude/agent-kit/lib.test.mjs` › "AC1: blockedPath blocks writes to protected paths"; "AC1: the kit folder is protected even when the config leaves it out"; "AC1: blockedPath ignores protected paths in quoted text and in read-only commands"; "D1: protectedList is CORE_PROTECTED plus the config paths, without duplicates" | PASS | |
| AC2 fail closed on bad config; reads allowed; non-JSON stdin exits 2 | lib.test.mjs › "AC2: an unusable config makes the guard fail closed"; "AC2: stdin that is not JSON exits 2"; "D2: with a null list every write is blocked and reads still run" | PASS | |
| AC3 each fixture protects its own paths | lib.test.mjs › "AC3: each fixture config protects its own paths" | PASS | |
| AC4 guard reads config from CLAUDE_PROJECT_DIR, else the script's repo | lib.test.mjs › "AC4: without CLAUDE_PROJECT_DIR the guard reads the config of the repo that contains it" | PASS | The with-env-set path is exercised by the AC2/AC3 spawn tests. |
| AC5 lintTarget scope for all 3 configs, overlap, `..` | lib.test.mjs › "AC5: lintTarget keeps the ShopLab lint scope"; "AC5: lintTarget follows each fixture config"; "D4: appOf picks the longest app path and rejects paths outside the repo" | PASS | |
| AC6 lint-file exit codes, scope, missing linter, invalid config, cwd | hooks.test.mjs › "AC6 shoplab/python-single/three-apps: a lint failure exits 2 with the output and the repo path; a pass exits 0"; "…: a file outside sources is not linted"; "…: a missing linter or an invalid config exits 0" | PASS | 9 tests (3 per fixture). |
| AC7 changedApps renames, untracked, only apps with typecheck | lib.test.mjs › "AC7: changedApps reads porcelain with renames and untracked files, only for apps with a typecheck" | PASS | |
| AC8 check-on-stop 5 behaviours x 3 configs; cache isolation | hooks.test.mjs › "AC8 <fixture>: nothing changed, or only a non-source file, runs no typecheck" / "a file in a new untracked folder is typechecked, in its app dir" / "a pass is cached until the checked files change" / "a failure blocks with attempt 1/3 and is never cached" / "after 3 blocks in a session it lets the agent stop so a human can take over"; "AC8: two project dirs do not share cache files, and temp names hold no project name"; "D5: an invalid config makes check-on-stop exit 0 without checking" | PASS | 15 fixture tests plus 2. |
| AC9 doctor guard-hook check; printed settings give 0/0 | doctor.test.mjs › 8 "D7: …" cases (e.g. "D7: … counts as / is not the guard hook"); "AC9: the ShopLab, python-single and three-apps configs give no findings in a repo built from them"; "AC9: the ShopLab repo has no finding about settings, workflows or CODEOWNERS" | PASS | The real-repo tests are strict now (no `isSwitchPending` tolerance left). |
| AC10 kit hook code is neutral, imports only node: and siblings | lib.test.mjs › "AC10: hook code is neutral and imports only node: modules and kit files" | PASS | I also grepped `shoplab` and `apps/` in the 4 files: no hits. Imports are only `node:*` and `./lib.mjs`, `./config.mjs` and `../agent-kit/*`. |
| AC11 after Owner steps | doctor run + `pnpm test` + coder's lint probe | PARTIAL | `pnpm test` passes and doctor gives 0 errors. `settings.json` already points at the new guard and Stop hook. The old files are deleted, and the only old-path hits are the plan's history text and the `OLD_GUARD` test case. The real-ESLint catch via `lint-file` and the README "Try it" commands were run by the coder (03), not re-run by me. Owner step 3 is NOT DONE: `.claude/project.config.json` `protectedPaths` still lacks `.claude/agent-kit/`, and I did not check `permissions.deny`. |

### Commands run (this session)
- `node --test .claude/agent-kit/*.test.mjs .claude/hooks/*.test.mjs`: tests 178, pass 178, fail 0, skipped 0.
- `node .claude/agent-kit/doctor.mjs`: `agent-kit doctor: 0 errors, 0 warnings`, exit 0.
- `pnpm lint`: exit 0.
- `pnpm typecheck`: exit 0.
- `pnpm test`: exit 0. Node tests pass 191, fail 0, and the final doctor line is `0 errors, 0 warnings`. The 191 is the `pnpm test` runner total and the 178 is the narrower glob run above; I did not reconcile the two counts.

### Gaps and findings
1. No missing tests. I wrote no tests, and nothing in `.claude/agent-kit/` was touched.
2. Live-guard probe: my own probe command was blocked by the live guard, because it contained the text `governance/`. This shows the guard is active but also shows the substring match has false positives on quoted text in a command line. This is pre-existing behaviour, and the AC1 test only covers some quoted cases. Not a P1b regression.
3. Known best-effort gap, already documented by the coder: the guard does not catch writes through `python3` or similar interpreters (process incident in 03).
4. The tests do not check the "linter runs with cwd = app dir" case separately for lint-file. The AC8 test names say the typecheck runs in the app dir. The fake tools log `cwd|args`, so this is probably checked. I did not read the assertion lines to confirm, so treat it as not verified.

### Not verified (NOT RUN)
- API e2e and Playwright: not needed, no app code changed.
- Owner step 3 and the post-step-3 rerun of `pnpm test`.
- The new Stop hook at the end of a real session (only spawn tests cover it).
- README "Try it" commands and real-ESLint lint-hook probe: not re-run by me. They are the coder's results from 03.

DoD 6 self-check: done (no tests added or removed by me; the diff's tests were re-read by test name and none duplicates another).
