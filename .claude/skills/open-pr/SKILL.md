---
name: open-pr
description: Commit, push and open a ShopLab pull request with every template section filled (Closes #N, AI usage, KPI, commands run). Use when a task is done and verified, after the reviewer gave VERDICT PASS.
---

# Open PR

1. Preconditions (use `verification-before-completion`): in this session `pnpm lint`, `pnpm typecheck`
   and `pnpm test` passed; API e2e passed if `apps/api` changed; UI e2e passed if a user journey
   changed; reviewer said `VERDICT: PASS` (and `SECURITY: PASS` when flagged). If not, do not open the PR.
   For an issue worked by subagents: `.ai/runs/<N>/` holds the required handoffs (planner, tester,
   reviewer; coders as planned; security-reviewer when flagged; see `.ai/runs/README.md`). If one is
   missing, run that role first; do not write the file yourself.
2. Never work on `master`. Branch `<type>/B-xx-<slug>` (`feat`, `fix`, `test`, `docs`, `chore`),
   or keep the branch the calling workflow already created.
3. Check `git status` and `git diff`: only files for this task, no `console.log`, secrets or unrelated
   changes. Over the diff-size limit in `AGENTS.md` on a PR it binds (changes `apps/`, or a
   `claude/issue-*` branch) → `escalate`.
4. Stage files by name (not `git add -A`). Conventional Commits, one logical change per commit:
   `fix(api): reject cart quantity below 1`.
5. `git push -u origin <branch>`.
6. Fill `.github/pull_request_template.md`, every section:
   - `Closes #N` and one paragraph on what and why.
   - Level, tools, how AI was used, human edits.
   - KPI: fill what you know (agent time, CI attempts, escalations, cost from `total_cost_usd` or `n/a`).
     Leave "Human time" for the Owner.
   - Checklist: tick only what you ran. Leave "Row added to `evidence/kpi/kpi-log.csv`" unticked:
     only the Owner edits `evidence/kpi/`.
   - Add **Commands run** (command → result) and **Not verified**.
   - For an issue worked by subagents, also add **Acceptance criteria** (the AC list from
     `01-planner.md`) and **Test evidence** (the tester's `criterion | test | PASS/FAIL/NOT RUN` table),
     and link the `.ai/runs/<N>/` folder.
7. Open it:

   ```bash
   gh pr create --base master --title "<title>" --body "$(cat <<'EOF'
   <filled template>
   EOF
   )"
   ```

   Title: Conventional Commits style, or what the calling workflow asks for (CI agent: `AI: <issue title>`).
   Add `--label level:Lx` matching the issue's level label (`scripts/collect-evidence.sh` reads it) and
   `--label needs-human-review` when the diff has a migration.
8. Never merge and never push to `master`. Report the PR URL.
