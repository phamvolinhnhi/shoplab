## 24-reviewer: agent-kit P1a-3, check of the 19-tester addendum after the third fix

The reviewer role cannot write files, so the orchestrator saved this handoff from the reviewer's returned text.

Scope: a narrow check, not a full re-review: every test title `19-tester.md` cites exists in `doctor.test.mjs`, the `ownerCases` count, the `node --test` totals, and no code change since 23.

### Commands run
- `node --test .claude/agent-kit/*.test.mjs`: 129 pass, 0 fail.
- `git diff master --stat -- .claude/agent-kit`: the same two files as 23; file times show no code edit since 23.
- Grepped the test titles and read the `syncCases`, `coverCases` and `ownerCases` tables. Not run: lint, typecheck, `pnpm test` (no code change since 23, which ran them with exit 0).

### Checks that pass
`ownerCases` has 17 rows; the new AC10 title exists; every other cited title exists; the removed rows are gone.

### Findings
- [major] `19-tester.md` AC5 row cites "AC5: ownersOf says …"; the real title is "AC5: CODEOWNERS "<line>" owns / does not own "<path>"". Text-only fix.
- [major] `19-tester.md` AC6 row cites "AC6: a settings.json without permissions"; the row is now "a settings.json whose deny and allow are not lists". Text-only fix.

Both are stale citations, not code defects; the behaviour is tested under the real titles.

VERDICT: FAIL
