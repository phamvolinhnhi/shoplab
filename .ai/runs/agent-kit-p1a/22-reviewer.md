## 22-reviewer: agent-kit P1a-3, third review after the second trim pass

The reviewer role has no write access, so the orchestrator saved this handoff from the reviewer's returned text.

Scope: the uncommitted working tree of `chore/agent-kit-doctor-sync` against `master`: `doctor.mjs`, `doctor.test.mjs`, `AGENTS.md` (DoD 6), `.claude/agents/reviewer.md`, `evidence/L2/rules-changelog.md` (entry 3), `docs/agent-kit-adoption-plan.md`, and handoffs 18, 19 and 21. `CLAUDE.md` and `docs/l5-setup-explained.md` were ignored as instructed.

### Commands run (repo root)
- `node --test .claude/agent-kit/*.test.mjs`: 133 pass, 0 fail.
- `node .claude/agent-kit/doctor.mjs`: `0 errors, 0 warnings`, exit 0.
- `pnpm lint`, `pnpm typecheck`: exit 0. `pnpm test`: exit 0 (web Vitest, api Jest 9/9, node --test 153 pass, doctor 0/0).
- Not verified by the reviewer: the mutation re-run (this role cannot edit `doctor.mjs`); the figures in the 19 addendum are the orchestrator's and are plausible against the remaining tests.

### The 7 majors from 21
All fixed: the 19-tester addendum; the rows "a rule missing after the line break", the clean single-quote row, "a later line with no owners", "a * owner that covers every path …"; the `ownerCases` rows `'/.claude/settings.jso? @a'` and `'/.github/ @a'`; the extra `runDoctor` call in AC10. The 21 nits are applied except the duplicate `rel` closure and the AC8 broken half, which 21 accepted.

### Behaviour and coverage
Every mutation in the 19 re-run still fails at least one test. Removing the whitespace collapse in `readAllowedTools` is acceptable: a rule split inside its parentheses would now give a false warning, which is warning-level, in no fixture, and the real repo still gives 0 warnings. CLI output, exit codes (0, 1, 2) and the `--print` fall-through are unchanged and tested.

### DoD item 6 on the whole diff
`doctor.mjs` has no dead branches, duplicate checks, pass-through helpers or comments that restate the code. The rule texts in `AGENTS.md`, `reviewer.md` and changelog entry 3 agree. Size: 6 files, +379/−14; not bound (nothing under `apps/`), and within limits anyway.

### Findings
- [major] `doctor.test.mjs` `ownerCases`: four positive rows repeat the AC9 test, because `makeRepo` writes CODEOWNERS from `renderPrint('codeowners')` with exactly these lines and AC9 asserts zero findings: `['governance/', '/governance/ @a', true]`, ``[SETTINGS, `/${SETTINGS} @a`, true]``, `['.env', '.env* @a', true]`, `['.github/workflows', '/.github/workflows/ @a', true]`. Fix: delete them; keep the variant and negative rows. New reason, not raised in 21.
- [nit] AC10 title "runDoctor and --print leave every file byte-identical": `runDoctor` is now reached only through the CLI; suggest "the CLI, with and without --print, leaves every file byte-identical".

### Process note
This is the second reviewer `VERDICT: FAIL` in this run (21 and 22). Under `AGENTS.md` Boundaries this escalates to the Owner instead of another automatic loop. The remaining fix is mechanical (delete 4 rows, expect 129 pass); the Owner may approve it directly.

VERDICT: FAIL
