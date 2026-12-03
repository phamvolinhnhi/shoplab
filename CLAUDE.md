@AGENTS.md

## Claude Code specifics
- Before touching an app, read `apps/api/AGENTS.md` or `apps/web/AGENTS.md`.
- Use the matching skill instead of improvising: `/add-api-endpoint`, `/add-page`, `/db-migration`, `/write-tests`.
- Hooks run automatically: ESLint after each edit, typecheck on stop, and a guard on protected paths.
  A hook block is a rule, not a bug: fix the cause, never work around it.
- Multi-agent flow (L4+): planner → be-coder / fe-coder → tester → security-reviewer (auth, admin,
  payment, user data or migration changes) → reviewer. Hand to a human only after `VERDICT: PASS`.
- Finish every task with a report: files changed, tests added, commands run with results,
  what was not verified, open questions.
