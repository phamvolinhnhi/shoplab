## Coder (tooling): agent pipeline speed, per `01-planner.md` (Owner: "Plan approved")

**Files changed**
- `.claude/agents/{planner,be-coder,fe-coder,tester}.md`: `model: sonnet`; `{reviewer,security-reviewer}.md`: `model: opus` (AC1).
- `planner.md`: length 30/60/90 lines for S/M/L (AC3).
- `be-coder.md`, `fe-coder.md`: DoD 6 self-check + `DoD 6 self-check: done` in the handoff, 25/40-line budget (AC3, AC9); parallel mode, where fe-coder owns `client.ts` and uses the plan's API plan as the contract (AC8). fe-coder description updated.
- `tester.md`: DoD 6 self-check, names and counts copied from runner output, no narrative, 30/50 lines, full table again on a fix round (AC3, AC4, AC9).
- `reviewer.md`: runs `pnpm test` only (AC7); converging review (AC6); at most 3 nits, no passed checks, ≤3 lines per finding and ≤5 other lines (AC5).
- `.ai/runs/README.md`, `CLAUDE.md`: parallel coders, briefs by path, planner `model: "opus"` for Size M/L, pointer to the usage script (AC2, AC8, AC10).
- New `scripts/agent-usage-lib.mjs`, `scripts/agent-usage.mjs`, `scripts/agent-usage-lib.test.mjs` (AC11–AC13).
- `evidence/L2/rules-changelog.md`: entry 5 with baseline numbers from the P1a-3 session (AC14).

**Deviations from the plan**
- AC3/AC5: the reviewer budget does not depend on Size. Every finding must be listed (AC6), so only the text around the findings is capped.
- AC6 / Note 1: a re-review applies only in-run, when the latest `NN-reviewer.md` ends `VERDICT: FAIL`. A PR review (CI or `gh pr diff`) is always a full first review. On `claude/issue-*` PRs the run folder is committed with a PASS reviewer file, so the planner's rule would have shrunk the CI gate to a delta review.
- AC13: the lib is pure, so its tests need no temp dir; only the "unknown role" test runs the CLI against a temp session dir.

**Commands**
- `node --test scripts/agent-usage-lib.test.mjs`: 5 pass, 0 fail.
- `pnpm lint`: pass. `pnpm typecheck`: pass. `pnpm test`: api 9 pass, web 6 files pass, node tests 154 pass / 0 fail, `agent-kit doctor: 0 errors, 0 warnings`.
- Smoke: `node scripts/agent-usage.mjs <P1a-3 session>` printed planner 1, reviewer 7, tester 1 run(s), all `claude-opus-5-5`.

**Not verified**: that Claude Code honours `model:` for these agents in a real run (next issue run; check the `model` column of the usage script). The CI AI Review job was not run.

DoD 6 self-check: done.

**Addendum after 03-tester (before review)**: fixed tester nits 1 and 2. `reviewer.md:9` now says "run tests"; `scripts/agent-usage.mjs:17` filters `agent-*.jsonl`. Re-ran `node --test scripts/agent-usage-lib.test.mjs`: 5 pass, 0 fail. Nit 3 (malformed meta.json) is left out of scope. Nit 4: `docs/l5-setup-explained.md` is not part of this task and stays out of the commit.

**Addendum after 04-reviewer (PASS)**: applied both reviewer nits. `TOKEN_KEYS` is no longer exported; the CLI test resolves the script with `fileURLToPath(new URL('./agent-usage.mjs', import.meta.url))`. Ran the test file from outside the repo: 5 pass, 0 fail. `pnpm lint` pass; `pnpm test` pass (node 154/0, doctor 0 errors).
