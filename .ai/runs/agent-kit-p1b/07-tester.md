## 07-tester: agent-kit P1b re-test after security fix round 1

Everything ran in this session and I read the output. No files were modified.

| AC | Test (file › name) | Verdict | Note |
|---|---|---|---|
| AC1 | lib.test.mjs › "AC1: the kit folder is protected even when the config leaves it out"; "AC1: a protected folder spelled without its slash, or a folder that holds a protected path, is blocked" | PASS | Both are new or updated in round 1. The first still tests the core list, and also covers settings.local.json. |
| AC2 | lib.test.mjs › "AC2: a missing or broken kit module makes the guard exit 2, not 1". Live probe: `echo 'not json' \| node .claude/agent-kit/guard-protected-paths.mjs` gives exit 2 | PASS | Finding 2: the guard now exits 2 when a kit module is missing or has a syntax error. |
| AC3 | lib.test.mjs, per-fixture guard tests | PASS | All of lib.test.mjs ran green (181 of 181 in the node run). |
| AC4 | lib.test.mjs, CLAUDE_PROJECT_DIR and script-repo fallback tests | PASS | |
| AC5 | lib.test.mjs, `lintTarget` tests | PASS | |
| AC6 | hooks.test.mjs › "AC6 python-single: a lint failure exits 2 with the output and the repo path; a pass exits 0", and the same name for three-apps (ShopLab covered too) | PASS | |
| AC7 | lib.test.mjs, `changedApps` tests | PASS | |
| AC8 | hooks.test.mjs › "AC8 shoplab: after 3 blocks in a session it lets the agent stop so a human can take over" (and 4 sibling cases per config); "AC8: two project dirs do not share cache files, and temp names hold no project name" | PASS | |
| AC9 | doctor.test.mjs › "D7: a guard command without \"\|\| exit 2\" is not the guard hook"; "D7: the old .claude/hooks/ guard path is not the guard hook"; "D7: an Edit matcher is not the guard hook" | PASS | The real-repo doctor tests (AC8, D6, AC9) are green now. They failed in 06 only because settings.json lacked `\|\| exit 2`. |
| AC10 | lib.test.mjs › "AC10: hook code is neutral and imports only node: modules and kit files" | PASS | |
| AC11 | Commands below | PASS | Details under the commands. |

### 06 fixes
- **Finding 2 (guard exits 1 on a module load failure):** PASS. The test above passes, and the settings.json hook ends in `|| exit 2`.
- **Finding 3 (folder without slash, or a parent folder):** PASS for the cases the coder documented. See Gaps for the ones left open.
- **Finding 4 (settings.local.json):** PASS.
  - `tee .claude/settings.local.json` exits 2.
  - settings.json has `Edit(.claude/settings.local.json)` and `Edit(.claude/agent-kit/**)` in deny.
  - project.config.json protectedPaths lists both.

### Commands and results
- `node --test .claude/agent-kit/*.test.mjs .claude/hooks/*.test.mjs`: 181 tests, 181 pass, 0 fail, 0 cancelled, 0 skipped.
- `node .claude/agent-kit/doctor.mjs`: "agent-kit doctor: 0 errors, 0 warnings", exit 0.
- `pnpm lint`: exit 0.
- `pnpm typecheck`: exit 0.
- `pnpm test`: exit 0.
  - Kit and hook node tests: 194 pass, 0 fail. This count is higher than the 181 above, so `pnpm test` runs more node test files than my glob.
  - api Jest: 9 tests pass across 3 suites.
  - web Vitest: 16 tests pass across 6 files.
- README "Try it" commands: all five give the documented codes.
  - `sed -i` on governance gives exit 2.
  - `rm` on the kit's lib file gives exit 2.
  - `cat` on governance gives exit 0.
  - non-JSON input gives exit 2.
  - lint-file on `apps/api/src/main.ts` gives exit 0.
- Live guard probes, piping JSON:

  | Command | Exit |
  |---|---|
  | `rm -rf .claude/agent-kit` | 2 |
  | `rm -rf .claude/agent-kit/` | 2 |
  | `mv .claude/agent-kit x` | 2 |
  | `rm -rf .claude` | 2 |
  | `rm -rf ./.claude/` | 2 |
  | `tee .claude/settings.local.json` | 2 |
  | `cp a.txt .` | 0 |
  | `cp a.txt ./` | 0 |
  | `cat .claude/agent-kit/lib.mjs` | 0 |
  | `ls` | 0 |

- AC11, remaining items:
  - Editing an `apps/` file with a lint error is still caught. This is covered by the lint-file tests, and the lint-file "Try it" command gives the expected exit.
  - Stale references to the deleted hook paths:
    - `.claude/agent-kit/doctor.test.mjs:354` has `OLD_GUARD`. That is the intentional fixture for the "old path is not the guard hook" test.
    - `docs/agent-kit-adoption-plan.md:239` and `:241` mention `typecheck-on-stop.mjs`, as history of the rename.
    - There are no live references.

### Gaps (documented known gaps, no test exists for them)
- `rm -rf /home/nhi/Documents/Projects/shoplab/shoplab/.claude` (absolute parent folder) exits 0.
- `cd .claude && rm -rf agent-kit` exits 0.
- Both are listed in the hooks README. The `|| exit 2` backstop turns a deleted guard into "every Bash command blocked".
- The Edit deny rules on `.claude/agent-kit/**` and `.claude/settings.local.json` cover only the built-in edit tools, not Bash.
- Suggested test if the Owner wants these gaps pinned (in lib.test.mjs, next to the folder test, not applied because it would need a guard change): `assert.equal(blockedPath('rm -rf /abs/repo/.claude', list), null) // KNOWN GAP, documented in hooks README`.
- The three low findings are deferred to a follow-up issue, as agreed in 06.

### Not verified
- API e2e and Playwright: not run. No `apps/` code changed.
- That Claude Code actually loads the new hook command after a session restart. I only tested the script by piping JSON.
- ESLint and tsc on `.claude/**/*.mjs`: deferred under D8.

DoD 6 self-check: done. I added no tests. I found nothing duplicate or empty in the existing ones.
