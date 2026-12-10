@AGENTS.md

## Claude Code specifics
- Before touching an app, read `apps/api/AGENTS.md` or `apps/web/AGENTS.md`.
- Use the matching skill instead of improvising:
  - build: `/add-api-endpoint`, `/add-page`, `/db-migration`, `/write-tests`, `/fix-bug`, `/bump-deps`
  - review and hand-off: `/checkout-review` (cart, checkout, orders, payment), `/web-design-guidelines`
    (UI/a11y), `/open-pr` (after `VERDICT: PASS`), `/escalate` (out of scope, ambiguous or a stop limit)
  - process: `systematic-debugging` before fixing any failure, `verification-before-completion`
    before saying "done"
  - design: `/frontend-design` for setting the visual direction (Owner-led)
  Third-party skills are listed in `.claude/skills/THIRD_PARTY_NOTICES.md`; project rules win where they differ.
- Hooks run automatically: ESLint after each edit, typecheck on stop, and a guard on protected paths.
  A hook block is a rule, not a bug: fix the cause, never work around it.
- Multi-agent flow (L4+): planner → be-coder / fe-coder → tester → security-reviewer (auth, admin,
  payment, user data or migration changes) → reviewer. Hand to a human only after `VERDICT: PASS`.
  Minimum for every issue: **planner, tester and reviewer**; coders as the plan says (a test-only task
  has no coder), security-reviewer when flagged. Save each output to `.ai/runs/<issue>/NN-<role>.md`
  (see `.ai/runs/README.md`); `open-pr` checks these files, and the AI Review job also checks them on
  `claude/issue-*` PRs. Brief subagents with handoff paths, not pasted handoffs; run be-coder and
  fe-coder in parallel only when the plan fixes the full API contract; for Size M/L call the planner
  with `model: "opus"` (other models are set in each agent's frontmatter).
- Finish every task with a report: files changed, tests added, commands run with results,
  what was not verified, open questions.
- Chat replies and code comments use the `caveman` skill (terse style) to save tokens; this
  overrides the skill's own exemption for comments. Comments still explain *why*, and
  identifiers keep the naming rules in `AGENTS.md`. Commit messages, PR bodies,
  GitHub issue/PR comments, `.ai/runs/` handoffs and docs keep normal full prose.
  The end-of-task report may be terse but must keep every section. Warnings and
  confirmations before destructive actions are always written in full.
  
