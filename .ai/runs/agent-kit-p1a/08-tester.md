## 08-tester: P1a-1 fix round (slim config schema)

All 15 acceptance criteria pass, and I found no bugs in `config.mjs`. Four things are short of target or unproven:
- **Test file length:** `config.test.mjs` is 200 lines, about 10 over the ~190 target. Four table rows are 151–159 characters wide.
- **Mutation check NOT RUN:** the permission system denied it. So I have not shown that each new test fails when its rule is removed.
- **Precondition met:** the hand-edited `.claude/project.config.json` is byte-identical to the coder's scratch file (`cmp` printed SAME-BYTES), and test 1 passes on it.
- **Size:** 458 added lines in 8 files, under the 500-line and 15-file limits.

### File changed (test file only)
`/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs`. It ran 38 tests. `hooks.test.mjs` is unchanged. Changes, following section 3 of `06-planner.md`:
- **Test 2 (AC2, reviewer nit 1):**
  - python-single has 1 app at `path: '.'`;
  - three-apps has 3 different `sources.exts[0]` values, an app without `docs`, and an app without `checks.lint`;
  - neither fixture contains `shoplab`, `@` or `#N` (the old test checked only three-apps).
- **Test 5 (AC5):** uses the new required and optional lists. I also added each required sub-key: `limits.maxFiles` and `maxLines`, `apps[0].name` and `path`, `sources.dirs` and `exts`, `reviews[0].skill` and `paths`.
- **Unknown-key test:** cut down to the 6 levels, without the `withAll` setup.
  - The top-level error must list `schemaVersion`, `$schema`, `securityPaths` and `protectedPaths`.
  - The `limits` error must match `maxFiles, maxLines`.
- **New AC10 test:** one row for each of the 11 removed fields. The plan says "10" but lists 11, and I tested all 11. Each row asserts `<path>: is not a known key`.
- **`rejected` table:**
  - removed the rows section 3 lists;
  - added `limits.maxLines missing`, `securityPaths` set to `[]` and to `[1]`, and the two AC9 rows (the lintFile row also checks the error text);
  - added `lintFile` = `['ruff','--path={file}']` with the hint `/own argument/`;
  - added `{file}` inside a word in `checks.test`;
  - added a placeholder in `reviews[0].skill`;
  - rows can now carry an optional hint regex.
- **Accepts test:** 4 cases, each must give `[]`:
  - `checks: {}` with no `sources`;
  - `checks: {lint, test}` with no `sources`;
  - an app with neither `checks` nor `sources`;
  - a command word `'a < b > c'`.
- **Repo-path test (AC7):** the 7 fields from the spec, with `securityPaths[0]`.
- **Format test (AC12):** the `taskSkills` change is now `delete c.apps[1].sources`, and the test also asserts an error at `apps[1].sources`. `errors.length >= 5` is kept.
- **Import scan (AC13, reviewer nit 2):** collects `from '…'` and `from "…"` imports plus side-effect `import '…'`, and each must start with `node:`. It also requires that `\b(?:import|require)\s*\(` does not appear.

### Criteria
| criterion | test (file › name) | result | note |
|---|---|---|---|
| AC1 | config.test.mjs › the ShopLab config is valid and leaves .claude/agent-kit/ out of protectedPaths (D3) | PASS | The test is unchanged. I also checked that the config is byte-identical to the scratch file in `07` (`cmp` printed SAME-BYTES). |
| AC2 | config.test.mjs › the python-single and three-apps fixtures are valid and have the shape AC2 asks for | PASS | Reviewer nit 1 is now covered by the test. |
| AC3 | config.test.mjs › loadConfig never throws and returns config null for a missing file, bad JSON or an invalid config | PASS | Unchanged. |
| AC4 | config.test.mjs › schemaVersion that is missing, a string or unsupported names the supported versions | PASS | Unchanged. |
| AC5 | config.test.mjs › each missing required key gives its own error; optional top-level keys may be absent · › an unknown key is rejected at every object level and the error lists the allowed keys · › rejects limits.maxLines missing … | PASS | 6 levels; also tests each required sub-key. |
| AC6 | config.test.mjs › rejects … (limits.\*, apps empty or not an array, checks.test ×3, fullCheck ×2, app name with underscore, duplicate app name, lower-case verdict, securityPaths empty, securityPaths number) | PASS | |
| AC7 | config.test.mjs › repo paths reject empty, absolute, "..", backslash and glob characters in every path field | PASS | 7 fields × 8 bad values; `"."` is accepted for `apps[0].path`. |
| AC8 | config.test.mjs › rejects unknown check key / lintFile without {file} / lintFile with {file} inside a word (hint /own argument/) / {file} in checks.test / {file} inside a word in checks.test / {file} in fullCheck / source ext without dot · › accepts … (`checks: {}`) | PASS | |
| AC9 | config.test.mjs › rejects no sources with lintFile with an error at apps[0].sources · › rejects no sources with only typecheck … · › accepts optional checks, apps without sources when no lintFile/typecheck, and spaced angle brackets | PASS | Also checked by the format test (`apps[1].sources` in three-apps). |
| AC10 | config.test.mjs › every field removed from the old shape is rejected as an unknown key (AC10) | PASS | 11 fields. |
| AC11 | config.test.mjs › rejects placeholder in baseBranch / in a command word / in a review skill · › accepts … (`a < b > c`) | PASS | |
| AC12 | config.test.mjs › every validation error has the form "<jsonPath>: <problem>. Fix: <hint>" | PASS | `validateConfig(null)` gives a `$:` error. |
| AC13 | config.test.mjs › config.mjs imports only node: built-ins and holds no project-specific names | PASS | Wider scan, reviewer nit 2. `git diff HEAD -- package.json` changes only the `test` script, so there are no new dependencies. |
| AC14 | hooks.test.mjs › blockedPath blocks writes to protected paths · › blockedPath allows reads and new migrations | PASS | Hooks tests are unchanged and pass. `lib.mjs` is +1 against HEAD. |
| AC15 | `pnpm test` (root script runs `.claude/agent-kit/*.test.mjs`, package.json line 10) · `pnpm lint` · `pnpm typecheck` | PASS | All three exit 0. |
| API e2e | none | NOT RUN | No app or API change. |
| Playwright UI e2e | none | NOT RUN | No user-journey change. |

### Bugs found
None. No test failed at any point in this round.

### Commands run
1. `node --test .claude/agent-kit/config.test.mjs .claude/hooks/hooks.test.mjs`: 45 tests, 45 pass, 0 fail (run 3 times while editing; same result each time).
2. `pnpm lint`: exit 0 (api and web Done). It does not cover the `.claude/**/*.mjs` files.
3. `pnpm typecheck`: exit 0 (api and web Done). It does not cover the `.mjs` files either.
4. `pnpm test`: exit 0.
   - api Jest: 3 suites, 9/9 pass.
   - web Vitest: 6 files, 16/16 pass.
   - root `node --test`: 58/58 pass, 0 fail.
5. `cmp` of `.claude/project.config.json` against `/tmp/claude-1000/s/829366820205/scratchpad/shoplab-config-slim.json`: identical.
6. `git diff --cached --numstat`, `git diff --numstat`, `git diff HEAD --numstat` (excluding `.ai/runs` and `.claude/settings.json`) and `wc -l`. These are read-only: no `git add`, no commit, and `git status` is the same as at the start.
- **NOT RUN:** the mutation check. It would have changed one rule at a time in a scratch copy of `config.mjs` (AC9, securityPaths, removed keys, glued `{file}`, a side-effect import, `require(`) and run the tests against it. The permission system denied the command, and I did not work around it.

### Size (final working tree against HEAD, excluding `.ai/runs/` and `.claude/settings.json`)
| File | Added | Deleted |
|---|---|---|
| `.claude/agent-kit/config.mjs` | 175 | 0 |
| `.claude/agent-kit/config.test.mjs` | 200 | 0 |
| `.claude/agent-kit/fixtures/python-single.config.json` | 12 | 0 |
| `.claude/agent-kit/fixtures/three-apps.config.json` | 24 | 0 |
| `.claude/project.config.json` | 42 | 0 |
| `.claude/hooks/hooks.test.mjs` | 3 | 0 |
| `.claude/hooks/lib.mjs` | 1 | 0 |
| `package.json` | 1 | 1 |
| **Total** | **458** | **1** |

8 files, so under both limits. The earlier 514-line overage approval is no longer needed. Note that the index still holds the older staged versions of 5 files; they need `git add` again before committing.

### Notes for the reviewer and Owner
- The test file is 200 lines, not about 190. To shorten it I grouped table rows, and four rows are now 151–159 characters wide. The extra lines come from the AC10 table (11 rows) and the AC5 required sub-key loop I added. I removed no cases.
- `docs/l5-setup-explained.md` is still untracked and outside P1a-1. Keep it out of the commit.
- Still open from `06`: the decision date (2026-12-09 vs 2026-12-08) and the Owner's "Plan approved" for the amendment.
