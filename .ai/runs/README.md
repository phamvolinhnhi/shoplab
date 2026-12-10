# Agent handoff files

Audit trail for multi-agent work on an issue: one folder per issue, `.ai/runs/<issue-number>/`.
The orchestrating agent (the L5 agent in `ai-agent.yml`, or a multi-agent session working an issue)
saves each subagent's final output **verbatim**, numbered in call order: `NN-<role>.md`.

| Role | Required | When |
|---|---|---|
| `planner` | always | first (`01-planner.md`): goal, AC1..n, plans, risk flags, size |
| `be-coder` | if the plan has an API plan | after planner |
| `fe-coder` | if the plan has a Web plan | after be-coder when the API changed; in parallel with be-coder when the plan fixes the full API contract (method, path, DTO, response, status codes) |
| `tester` | always | after the coders; for a test-only task it writes the tests itself (no coder) |
| `security-reviewer` | if the planner flags `security-review: required` | before reviewer |
| `reviewer` | always | last; each fix round adds new numbered files: the coder's fix, a fresh tester run (so the Test evidence is current), then the reviewer again |

Rules:
- Copy the output as returned. Do not edit, summarize or merge files.
- Brief each subagent with the paths it needs (`.ai/runs/<N>/01-planner.md`, the latest tester file),
  not pasted copies of earlier handoffs: the subagent reads only the sections it needs.
- Models are set per role in `.claude/agents/*.md`. When the issue looks like Size M or L, call the
  planner with the Agent tool's `model: "opus"`; keep the frontmatter model for Size S.
- Measure a run with `node scripts/agent-usage.mjs <session-dir>` (tokens and wall time per role).
- Commit the folder with the PR: it is what the AI Review job and the Owner check.
  `open-pr` refuses to open a PR when a required file is missing.
- Handoff files do not count toward the 15-file / 500-line limit.
- Never write secrets, tokens or env values into a handoff.
- Escalation: commit and push nothing (`escalate` skill). Put the output that caused it in the escalation
  comment instead: the planner output for `ESCALATE`, the security-reviewer output for `SECURITY: FAIL`,
  the latest reviewer or tester output for a stop limit (VERDICT FAIL twice, CI red 3 times, budget).

Example (test-only task): `01-planner.md`, `02-tester.md`, `03-reviewer.md`.
