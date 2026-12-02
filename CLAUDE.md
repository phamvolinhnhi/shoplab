@AGENTS.md

## Claude Code specifics
- Read `apps/api/AGENTS.md` or `apps/web/AGENTS.md` before touching that app.
- Skills: `/add-api-endpoint`, `/add-page`, `/db-migration`, `/write-tests`.
- Multi-agent flow (L4+): planner → be-coder / fe-coder → tester → security-reviewer (auth, admin
  or payment changes only) → reviewer. Hand to a human only after `VERDICT: PASS`.
- Finish every task with a report: files changed, tests added, commands run with results, open questions.
