## Plan: faster, cheaper agent pipeline (agent tooling only, no `apps/`)

**Goal**: Cut tokens and wall time per issue run through per-role models, output budgets, converging re-reviews and a usage-measurement script, without lowering the review bar.

**Acceptance criteria**
- AC1: Frontmatter `model:` is `opus` in reviewer.md and security-reviewer.md, and `sonnet` in planner.md, be-coder.md, fe-coder.md and tester.md.
- AC2: CLAUDE.md (multi-agent flow line) and `.ai/runs/README.md` say the orchestrator may pass `model: "opus"` to the planner through the Agent tool when it expects Size M/L. That is the only place this override is documented.
- AC3: The output section of planner, tester, reviewer, be-coder and fe-coder has an S/M/L output budget (max lines). Size S is the light flow and adds no new roles: planner, tester and reviewer stay the minimum.
- AC4: The tester's output is the table, then bugs, then commands, with no narrative. Test names are copied word for word from the runner output and never retyped.
- AC5: The reviewer's output has only findings and the verdict, at most 3 `[nit]`, and no list of checks that passed. The last line is still `VERDICT: PASS|FAIL`.
- AC6: Converging review in reviewer.md. The first review lists ALL findings. A re-review checks only the earlier findings plus the diff since the last review. A new finding on code that has not changed since the last review is `[nit]` unless it is a `[blocker]`.
- AC7: reviewer.md line 39 changes to: run `pnpm test`. It no longer runs lint or typecheck, because hooks, CI and the tester already run them. The CI fallback ("cannot run → rely on CI") stays.
- AC8: be-coder.md, fe-coder.md and README show both orders. When the plan fixes the full API contract (method, path, DTO, response, status codes), the two coders may run in parallel. Otherwise they run one after the other, as today.
- AC9: be-coder, fe-coder and tester self-check DoD item 6 (duplicate tests, dead checks, helpers that add nothing) before they hand off, and their handoff states that the check was done.
- AC10: CLAUDE.md and README tell the orchestrator to pass subagents file paths (`.ai/runs/<N>/NN-*.md`) and not to paste earlier handoffs into the prompt.
- AC11: `node scripts/agent-usage.mjs <session-dir>` reads `subagents/agent-*.jsonl` plus the matching `*.meta.json`. It prints one row per `agentType`: runs, model, input, cache_creation, cache_read, output tokens, wall seconds. It also prints a total row.
- AC12: The lib dedupes usage by `message.id` (content blocks repeat it). Wall time is last timestamp minus first timestamp per file. A missing meta file gives role `unknown`. Malformed JSON lines are skipped and do not crash the script.
- AC13: `scripts/agent-usage-lib.test.mjs` (node:test) covers AC12: dedupe, wall time, grouping, unknown role, bad line. Root `pnpm test` picks it up through the existing `scripts/*.test.mjs` glob. `pnpm test` passes, and so does the doctor run at the end of it.
- AC14: `evidence/L2/rules-changelog.md` gets one entry. Context: run agent-kit-p1a had 26 handoffs (~200 KB), the planner ran 4× and the reviewer 7×. Rules added: changes 1–8 and New-A to New-C.

**API plan**: none. **Web plan**: none.

**Files** (agent tooling)
- `.claude/agents/{planner,be-coder,fe-coder,tester,reviewer,security-reviewer}.md` (security-reviewer gets only the `model:` line)
- `.ai/runs/README.md`: the fe-coder row allows parallel coders when the contract is fixed; add the model override and the file-path handoff rule
- `CLAUDE.md`: the multi-agent flow line (model override, paths not pastes, parallel coders)
- `evidence/L2/rules-changelog.md`
- New: `scripts/agent-usage-lib.mjs` (pure functions: `parseTranscript`, `summarizeByRole`, `formatTable`), `scripts/agent-usage.mjs` (CLI, same pattern as kpi-report.mjs), `scripts/agent-usage-lib.test.mjs`
- No dependency. Use only node built-ins (`fs`, `path`, `node:test`).

**Checks done**
- `.claude/agent-kit/doctor.mjs` does not mention agents, frontmatter or model, so the new `model:` keys will not break the doctor.
- `.claude/project.config.json` `protectedPaths` does not include `.claude/agents/`, `CLAUDE.md`, `scripts/` or `evidence/L2/`, so every target file can be edited.

**Test plan**
- node:test for AC11–AC13 with small inline JSONL fixtures, built in a temp dir in the test. Do not commit real transcripts: they may hold private content.
- AC1–AC10 and AC14 are text rules. The tester proves them with `grep` evidence (e.g. `grep -n '^model:' .claude/agents/*.md`) in the table.
- Run `pnpm lint`, `pnpm typecheck` and `pnpm test`. No API or UI e2e, because `apps/` does not change.

**Risk flags**
- security-review: not required (no auth, payment, user data or migration).
- needs-human-review: no migration.
- checkout-review: no.
- Note 1: `.github/workflows/ci.yml:103-104` makes the CI AI Review job apply `reviewer.md` and `security-reviewer.md`. So AC5–AC7 also change CI review behaviour. Re-review there needs the earlier reviewer handoff from `.ai/runs/`; when it is missing, treat the review as a first review. The Owner should confirm this matches intent.
- Note 2: the review bar is unchanged. Blockers and majors still FAIL, and DoD item 6 stays `[major]`.
- Note 3: `.ai/runs/README.md:20` hard-codes "15-file / 500-line". Leave it alone (out of scope).

**Size**: M. About 11 files and ~350–450 lines: the script with its tests is ~200–250, the rule edits ~120. The PR does not touch `apps/`, so the diff-size limit does not bind it. Per the planner rules, Size M needs the Owner's "Plan approved" before the coders start. No split is needed.
