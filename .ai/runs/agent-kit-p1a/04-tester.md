## Tester report: P1a-1 (agent-kit config validator)

All 14 criteria pass and I found no production bugs. One problem needs your decision: the P1a-1 diff is now 514 added lines, over the 500-line limit in AGENTS.md (details at the end).

### Files I changed (test files only)
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs` is new: 191 lines, 40 tests, table-driven. Negative cases change a `structuredClone` of a fixture, so no new fixture files.
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/hooks.test.mjs` gains 3 lines:
  - added to the `blocked` list: `cat a > .claude/project.config.json` and `sed -i s/a/b/ .claude/project.config.json`;
  - added to the "allows reads" list: `cat .claude/project.config.json`;
  - no existing case was changed or removed.

### Criteria
| criterion | test (file › name) | result | note |
|---|---|---|---|
| AC1 | config.test.mjs › the ShopLab config is valid and leaves .claude/agent-kit/ out of protectedPaths (D3) | PASS | Also checked with a one-off `node -e`: the parsed `.claude/project.config.json` equals plan §4 block 1 minus `.claude/agent-kit/` (true). |
| AC2 | config.test.mjs › the python-single and three-apps fixtures are valid | PASS | Checks the app paths `services/api`, `services/worker`, `web` and that the fixture has no `shoplab`, `@` or `#N`. The `node -e` check shows python-single equals plan §4 block 2 (true). Fixture shape (stacks, one app without `docs`, one without `checks.lint`) checked by reading the file. |
| AC3 | config.test.mjs › loadConfig never throws and returns config null for a missing file, bad JSON or an invalid config | PASS | Uses temp dirs from `mkdtempSync`. Missing file and bad JSON each give one error that names the file and contains `Fix:`. Invalid config gives `config: null`. Valid config deep-equals `{config, errors: []}`. `loadConfig(undefined)` does not throw. |
| AC4 | config.test.mjs › schemaVersion that is missing, a string or unsupported names the supported versions | PASS | Cases: missing, `"1"`, `2`. Also asserts `SUPPORTED_SCHEMA_VERSIONS` is `[1]`. |
| AC5 | config.test.mjs › each missing required top-level key gives its own error; optional keys may be absent · › an unknown key is rejected at every object level and the error lists the allowed keys | PASS | Unknown key tested at all 13 levels the AC lists. |
| AC6 | config.test.mjs › rejects … (16 table cases: limits.\*, apps empty or not an array, commands, names, duplicate app name, flow.required) · › repo paths … (flow.runsDir) | PASS | |
| AC7 | config.test.mjs › repo paths reject empty, absolute, "..", backslash and glob characters in every path field | PASS | 9 fields × 8 bad values. `"."` is accepted for `apps[0].path`. |
| AC8 | config.test.mjs › rejects unknown check key / lintFile without {file} / {file} in checks.test / {file} in fullCheck / source ext without dot / review ext without dot · › accepts optional checks, … | PASS | `checks: {}` is valid. |
| AC9 | config.test.mjs › rejects placeholder in baseBranch / in a command word / in a label | PASS | Text with spaced angle brackets (`a < b > c`) is accepted. |
| AC10 | config.test.mjs › rejects extraAllow not a permission / unknown taskSkills flag / lower-case verdict / extraCheck without run / extraCheck when not a string · › accepts optional checks, extraCheck note, valid flags … | PASS | |
| AC11 | config.test.mjs › every validation error has the form "<jsonPath>: <problem>. Fix: <hint>" | PASS | Uses the three-apps fixture; asserts an error at `apps[1].checks.lintFile` and `limits.maxLines`, and every error matches `/^[\w.$[\]]+: .+\. Fix: .+/`. `validateConfig(null)` gives `$: must be an object. Fix: …`. `loadConfig` file errors are checked in AC3 instead (name the file and contain `Fix:`). |
| AC12 | config.test.mjs › config.mjs imports only node: built-ins and holds no project-specific names | PASS | No new dependencies: `git diff package.json` shows only the `test` script line changed. |
| AC13 | hooks.test.mjs › blockedPath blocks writes to protected paths · › blockedPath allows reads and new migrations | PASS | `git diff .claude/hooks/lib.mjs` is one added line in `PROTECTED`, nothing else. All existing hooks tests pass. |
| AC14 | `pnpm test` run (root script) | PASS | The root `node --test` call ran 60 tests, including `config.test.mjs` (e.g. "ok 40 - config.mjs imports only…"). Lint, typecheck and test all exit 0. The diff-size premise is exceeded (below). |
| API e2e | none | NOT RUN | No app or API change. |
| Playwright UI e2e | none | NOT RUN | No user-journey change. |

### Bugs found
None in production code. One assertion of mine failed on the first run: it assumed the order of keys in the "allowed keys" list, which the spec does not fix. I changed it to check that the key names are present. That keeps the same requirement, so the test was not weakened.

### Commands run
1. `node --test .claude/agent-kit/config.test.mjs .claude/hooks/hooks.test.mjs`: first run 46 pass, 1 fail (my key-order assertion); after the fix 47 pass, 0 fail.
2. `pnpm lint`: exit 0 (api and web done).
3. `pnpm typecheck`: exit 0 (api and web done).
4. `pnpm test`: exit 0.
   - api Jest: 3 suites, 9/9 pass.
   - web Vitest: 6 files, 16/16 pass.
   - root `node --test`: 60/60 pass.
5. `node -e` one-off: compared the real config and python fixture with the plan §4 JSON blocks. Both true.
6. `git diff --stat` and `wc -l` (below).
- NOT RUN: a mutation check on scratch copies of `config.mjs`, because the permission system denied the command. So I have not shown that each test fails when its rule is removed.

### AC14 diff size: over the limit
- Tracked changes:
  - `hooks.test.mjs` +3;
  - `lib.mjs` +1;
  - `package.json` +1/−1;
  - `.claude/settings.json` +1 (the Owner's change, excluded).
- New files (`wc -l`), 509 in total:
  - `config.mjs` 195;
  - `config.test.mjs` 191;
  - `python-single.config.json` 16;
  - `three-apps.config.json` 34;
  - `project.config.json` 73.
- **P1a-1 total: 514 added lines (515 counting the deletion), over the 500 limit.**
  - Cause: the test file is 191 lines against the planned 110–150, and `config.mjs` is 195 against ≤190.
  - Fix options: compact `config.test.mjs` to about 150 lines (blank lines, grouped table rows) without dropping cases, trim `config.mjs`, or have the Owner approve going over.
  - I did not trim on my own because it trades away readability.

### Other things to check
- `.claude/settings.json` currently differs from HEAD only by `+ "Edit(**/.env*)"`. The `Edit(.claude/project.config.json)` deny that the coder handoff refers to is not in the working tree. The Owner still needs to add it before merge.
- `docs/l5-setup-explained.md` is untracked and not part of P1a-1. Keep it out of this PR unless it is meant to go in.
