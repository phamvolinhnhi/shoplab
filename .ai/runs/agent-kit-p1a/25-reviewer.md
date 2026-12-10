## 25-reviewer: agent-kit P1a-3, check of the rewritten AC table in 19-tester.md

The reviewer role cannot write files, so the orchestrator saved this handoff from the reviewer's returned text.

Narrow check: every title quoted in the 19 AC table exists, row counts and claims match the test file, totals, no code change since 24, and the rest of 19 read with its addenda.

### Commands run
- `node --test .claude/agent-kit/*.test.mjs`: 129 pass, 0 fail.
- `git diff master --stat -- .claude/agent-kit`: same two files as 23/24; file times show no code edit since 24, only `19-tester.md` changed.
- `git diff master -- .claude/agent-kit/doctor.test.mjs | grep '^-[^-]'`: one removed line, the old import.
- Not run: lint, typecheck, `pnpm test` (no code change since 23, which ran them with exit 0).

### Checks that pass
Every quoted title exists (syncCases via `${ac}: ${title} gives exactly the expected findings`, ownerCases "AC5: CODEOWNERS …", the standalone titles); both stale citations from 24 are gone. Row counts: 8 deny rows, 13 coverCases, 17 ownerCases. The row claims match the tests. Totals add up: 49 P1a-3 tests + 80 earlier = 129; 140 → 133 → 129 as the addenda say.

### Findings
- [major] `19-tester.md` "What changed": says "`syncCases` (25 rows)" for hand-off time, when it was 29 then (25 after the trims). Text-only fix.

No other statement contradicts the current files.

VERDICT: FAIL
