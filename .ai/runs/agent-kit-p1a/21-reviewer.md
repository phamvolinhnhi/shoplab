## 21-reviewer: agent-kit P1a-3, re-review after the trim pass

The reviewer role has no write access, so the orchestrator saved this handoff from the reviewer's returned text.

Scope: the uncommitted working tree of `chore/agent-kit-doctor-sync` against `master`: `.claude/agent-kit/doctor.mjs`, `.claude/agent-kit/doctor.test.mjs`, `docs/agent-kit-adoption-plan.md`, `AGENTS.md` (DoD item 6), `.claude/agents/reviewer.md` (new bullet), `evidence/L2/rules-changelog.md` (entry 3) and handoffs 17–19. `CLAUDE.md` and `docs/l5-setup-explained.md` were ignored as instructed; neither belongs in this PR.

### Commands run (repo root)
- `node --test .claude/agent-kit/*.test.mjs`: 139 pass, 0 fail.
- `pnpm lint`, `pnpm typecheck` and `pnpm test`: all exit 0; `pnpm test` ends with `agent-kit doctor: 0 errors, 0 warnings`.
- `node .claude/agent-kit/doctor.mjs`: `0 errors, 0 warnings`, exit 0.
- `node .claude/agent-kit/doctor.mjs --project /nonexistent-xyz --print settings`: prints the "is not a directory" error and `1 errors, 0 warnings`, exit 1.
- Not run by hand: `--print` on an invalid config (the guard hook blocks writing any `.claude/project.config.json`, even in the scratchpad); the AC7 invalid-config test covers it.

### Did the trim drop behaviour or coverage? No.
- Removed `isDir` guard in `main`: a missing dir with `--print` falls through to `runDoctor`, which reports it and exits 1 (checked by hand above).
- Removed `|| print`: `loadConfig` returns `config: null` only with at least one error, so an invalid config with `--print` always exits 1 with no snippet; the AC7 test asserts this.
- `protectedKinds` helper: output unchanged; AC7 asserts the exact deny list and the AC1 rows pass.
- Removed "AC1 + AC2" test: the existing AC9 test proves every shape is clean, and AC7 asserts the exact deny list without `Read(**/.env*)`.
- Removed real-repo half of AC10: the doctor has no write, mkdir or child-process calls (P1a-2 AC12), so the temp-repo snapshot is enough.

### Findings
- [major] `19-tester.md`: cites tests the trim deleted ("AC1 + AC2 …", the real-repo AC10 snapshot) and says 140 tests. Fix: post-trim addendum.
- [major] `doctor.test.mjs`, row "a rule missing after the line break": repeats the row before it (both rules sit on the second line of the folded list). Delete.
- [major] `doctor.test.mjs`, row "--allowed-tools in single quotes" (clean): the next row (single quotes, one missing rule) already proves the list is parsed. Delete.
- [major] `doctor.test.mjs`, row "a later line with no owners": covered by "docs/CODEOWNERS alone" and the `ownerCases` row `'* @a\n/.env'`. Delete.
- [major] `doctor.test.mjs`, row "a * owner that covers every path and is the hint owner": same text and hint-owner proof as "docs/CODEOWNERS alone". Delete.
- [major] `doctor.test.mjs`, duplicate `ownerCases` rows `'/.claude/settings.jso? @a'` (same `?` rule as `'/serv?ces/api/ @a'`) and `'/.github/ @a'` (same nested-folder rule as `'/services/ @a'`). Delete.
- [major] `doctor.test.mjs`, AC10: `runDoctor(dir, { pathEnv })` repeats the CLI run on the same repo. Delete.
- [nit] AC7 spawns `--print settings` twice; reuse the loop's stdout.
- [nit] AC8 broken half follows the same path as the AC2 CLI test; planner AC8 asks for both halves, so it needs a planner change, not a coder trim.
- [nit] `doctor.mjs`: `checkCommands` and `ownersOf` are exported but nothing imports them. Drop `export`.
- [nit] `doctor.mjs`: `USAGE` repeats the `PRINT_KINDS` list; build it with `PRINT_KINDS.join('|')`.
- [nit] `doctor.mjs`: the same `rel` closure is defined in `checkSync` and `runDoctor`; cosmetic.
- [nit] `doctor.test.mjs`: title "a settings.json without permissions" is wrong for `{"permissions":{"deny":"x"}}`; rename.
- [nit] `AGENTS.md` DoD 6: the last sentence repeats what the list already says; drop it.
- [nit] `.claude/agents/reviewer.md`: the "purely cosmetic one-liner → [nit]" boundary is vague; suggested: "[nit] only when deleting it changes nothing a test or reader relies on (naming, an unused export)".

### Other checks
- Rule set: DoD 6, the reviewer bullet and changelog entry 3 agree; entry 3 follows the format of entries 1–2 and names a check for P1b.
- Comments in `doctor.mjs`: every remaining comment explains why; none restates the code.
- Size: 2 counted files, about 375 lines; not bound (nothing under `apps/`, not `claude/issue-*`), and under 15 files / 500 lines anyway.
- DoD: no `console.log`, no secrets, no unrelated changes in scope; no security-reviewer needed.

VERDICT: FAIL
