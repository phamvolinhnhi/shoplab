## Tester: agent-kit P1a-3, doctor syncs with settings, workflows and CODEOWNERS (run folder `.ai/runs/agent-kit-p1a/`, `19-tester.md`)

Inputs: `17-planner.md` (AC1–AC10 and the tester brief), `18-coder-tooling.md`, `.claude/agent-kit/doctor.mjs`.
Write scope: only `.claude/agent-kit/doctor.test.mjs` and this handoff. `doctor.mjs` was not edited.

### What changed in `doctor.test.mjs`

- The import now also brings in `covers` and `renderPrint`. That is the only line removed from the old file, so no existing assertion changed.
- `makeRepo` now writes the sync files after all other paths. It first creates `.github/workflows/` and every protected path that ends in `/`. A protected path only counts as a folder rule when it is a folder on disk, so this order matters. It then writes:
  - `.github/workflows/agent.yml`, a workflow that changes code. It has a `claude_args: >-` folded block and `--allowedTools "Edit,Write,Read,<renderPrint('allowed-tools')>"`, with the list broken onto a second line at a comma.
  - `.github/workflows/review.yml`, a read-only workflow with `--allowedTools "Read,Grep,Glob"`.
  - `.claude/settings.json`, from `renderPrint('settings')`.
  - `.github/CODEOWNERS`, from `renderPrint('codeowners')`. It has no `*` line, so the hint owner is `@OWNER`.
  
  The existing `skip` and `tweak` options apply to these files too. With these files in place, the 19 tests that failed before now pass, with their assertions unchanged.
- Small helpers make sure each wrong case changes exactly one thing:
  - `cut` asserts that the text it removes is present.
  - `dropRule` asserts that the rule it removes is present.
  - `setRules` and `edit` change one file.
  - `both` combines tweaks for the AC6 case, which needs several findings at once.
- New tests, mostly tables, assert exact finding lists including the Fix hint: `syncCases` (29 rows at hand-off, 25 after the trims), `coverCases` (13 rows), `ownerCases` (23 rows) and 7 standalone tests. The file has about 200 new lines.

### AC → test mapping (all in `.claude/agent-kit/doctor.test.mjs`)

| AC | Test(s) in `doctor.test.mjs` (current titles, after all trim passes) | Result |
|---|---|---|
| AC1 deny | `syncCases` rows "AC1: a missing deny rule <rule>" (8 rows, one per required rule: dir found on disk, dir with trailing slash, file, both `.env` rules), each exactly one error; "AC1: Edit(**) alone in deny" gives all 8 errors. That no `Read(**/.env*)` is required is asserted by AC7's exact deny list. | PASS |
| AC2 shapes | "AC9: the ShopLab, python-single and three-apps configs give no findings …" (now with all sync files written by `makeRepo`) and "AC2: the CLI exits 0 …". | PASS |
| AC3 allow | "AC3: a missing allow rule", "AC3: a Bash(P *) allow rule", and `coverCases` "AC3: covers …" (13 rows, incl. `Bash(pnp:*)` not covering `pnpm lint`). | PASS |
| AC4 workflows | `syncCases` AC4 rows: a missing rule in the code-changing workflow, a read-only workflow (no warning), single quotes with a missing rule, an unquoted value ("cannot read" warning). The folded two-line list is parsed in every clean repo. | PASS |
| AC5 CODEOWNERS | `syncCases` AC5 rows: removed folder, on-disk folder, file and `.env*` lines; `.github/` winning over the root file; `docs/CODEOWNERS` alone (also proves a later ownerless line un-owns and the `*` owner is the hint owner); root `CODEOWNERS` alone; no file. `ownerCases` "AC5: CODEOWNERS "<line>" owns / does not own "<path>"" (17 rows): unanchored, ancestor folder, `**`, `*`, `?`, folder-only vs file, comment, last match wins. | PASS |
| AC6 short-circuits | "AC6: a missing settings.json, while workflow and CODEOWNERS findings still appear"; "AC6: a settings.json with invalid JSON gives one error …"; row "AC6: a settings.json whose deny and allow are not lists" (every deny and allow finding). | PASS |
| AC7 `--print` | "AC7: --print writes only the renderPrint snippet and exits 0 …" and "AC7: --print with an invalid config exits 1 …" (exit 1 with findings only; exit 2 with usage for bare/unknown `--print`). | PASS |
| AC8 symlink | "AC8: the CLI run through a symlink …" (clean exit 0, broken exit 1). | PASS |
| AC9 ShopLab | "AC9: the ShopLab repo has no finding about settings, workflows or CODEOWNERS"; `pnpm test` ends with `0 errors, 0 warnings`. | PASS |
| AC10 read-only | "AC10: the CLI, with and without --print, leaves every file byte-identical" (temp repo snapshot) and the P1a-2 "AC12: doctor.mjs imports only node: built-ins …" test. | PASS |

### Commands run (repo root, this session)

- `node --test .claude/agent-kit/*.test.mjs` at the tester's hand-off: 140 pass, 0 fail (129 after the trims, see addenda). The baseline before my changes was 80 tests, 61 pass and 19 fail, as the coder reported.
- `pnpm lint`: exit 0 (apps/api and apps/web eslint done).
- `pnpm test`: exit 0. Web Vitest 16/16, api Jest 9/9, `node --test` for scripts, hooks and agent-kit 160/160, and the final `node .claude/agent-kit/doctor.mjs` printed `agent-kit doctor: 0 errors, 0 warnings`.
- `node .claude/agent-kit/doctor.mjs`: `agent-kit doctor: 0 errors, 0 warnings`, exit 0.
- `git diff .claude/agent-kit/doctor.test.mjs | grep '^-'`: only the old import line was removed.

### Bugs found in `doctor.mjs`

None. Every new case passed against the coder's implementation on its first run.

### Not verified

- **Mutation check: NOT RUN.** I planned to check that the new tests fail against deliberately broken copies of `doctor.mjs`, for example: always treating a workflow as code-changing, not collapsing whitespace, always anchoring, ignoring folder-only patterns, a loose `covers`, no un-owning, a wrong CODEOWNERS order, no realpath, and `--print` writing a file. The permission system denied that command, because it copied the repo, protected files included, into the scratchpad. So I have not shown that each new test can fail. Every wrong-case row asserts an exact, non-empty finding list, and the tweak helpers assert that their edit really happened, which partly makes up for this.
- **`pnpm typecheck`, API e2e and Playwright: NOT RUN.** This change only touches agent-kit `.mjs` tooling, and nothing under `apps/` changed.
- I did not run the AC8 symlink test on macOS or Windows, only on Linux with Node 22.22.3.

### Notes for the reviewer

- The new tests are labelled with P1a-3 AC numbers (AC1–AC10). Earlier P1a-2 tests in the same file use their own AC numbers, for example "AC7: readVersion …" and "AC12 …". So a label like "AC7" can mean either set, and a test name has to be read with its context.
- `git status` also shows `docs/agent-kit-adoption-plan.md` and `CLAUDE.md` as modified. I did not touch either file.

### Addendum by the orchestrator: mutation check
The tester could not run the mutation check, so the orchestrator ran it in place: it backed up `doctor.mjs`, applied one mutation at a time, ran `node --test .claude/agent-kit/doctor.test.mjs`, then restored the file.

| Mutation | Failing tests |
|---|---|
| `covers` drops the word boundary (`startsWith(prefix)`) | 1 |
| `.env` no longer requires `Read(**/.env)` | 4 |
| `grantsEdit` always true (read-only workflows get checked) | 75 |
| CODEOWNERS first match wins instead of last | 4 |
| directory-only patterns also match files | 1 |
| symlink fix reverted (`path.resolve(argv[1])`) | 1 |

After the restore: `node --test .claude/agent-kit/*.test.mjs` gives 140 pass, 0 fail.

### Addendum by the orchestrator: after the trim passes (18, 21)
Tests removed as duplicates, and what now covers each AC:
- "AC1 + AC2: generated settings need no Read(**/.env*) …": AC2 is covered by the existing AC9 test (every config shape is clean, now that `makeRepo` writes the sync files); the "no `Read(**/.env*)`" part by AC7, which asserts the exact deny list.
- AC10: the real-repo snapshot and the extra `runDoctor` call are gone; the temp-repo snapshot around the CLI runs remains, and the P1a-2 AC12 test proves the doctor imports no child-process or write API.
- `syncCases` rows removed: "a rule missing after the line break", the clean single-quote row, "a later line with no owners", "a * owner that covers every path …". The remaining rows cover the same behaviour (see 21-reviewer).
- `ownerCases` rows removed: `'/.claude/settings.jso? @a'`, `'/.github/ @a'`.

Mutation check re-run on the trimmed tests (one mutation at a time, file restored after): word boundary 1 fail, `.env` Read rule 4, `grantsEdit` always true 68, first-match-wins 2, dir-only patterns 1, symlink fix reverted 1, single-quote support removed 1. The whitespace collapse in `readAllowedTools` failed 0 tests: `trim()` already absorbs the line breaks of a list folded at its commas, so the collapse was removed as unneeded (DoD 6).

Totals now: `node --test .claude/agent-kit/*.test.mjs` 133 pass, 0 fail; `pnpm lint`, `pnpm typecheck` and `pnpm test` exit 0.

### Addendum by the orchestrator: after the third fix (22, Owner-approved)
Four `ownerCases` rows that used exactly the CODEOWNERS lines `makeRepo` writes were removed (the AC9 clean-config test covers them), and AC10 was renamed. The AC table above was rewritten to the current test titles after 24-reviewer found stale citations; every quoted title was checked with grep against `doctor.test.mjs`. Totals now: `node --test .claude/agent-kit/*.test.mjs` 129 pass, 0 fail (17 `ownerCases` rows); `pnpm lint`, `pnpm typecheck`, `pnpm test` exit 0.
