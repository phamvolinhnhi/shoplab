#!/usr/bin/env bash
# Run one GitHub issue end-to-end with a single command (L3 workflow, see evidence/L3/workflow.md).
#   1. Plan: the agent reads the issue and answers with a plan or ESCALATE. No file is edited.
#   2. Checkpoint: you approve the plan here (skip with --yes, only for size S tasks).
#      Without a terminal (piped/cron) the answer is read from stdin; empty means "not approved".
#   3. Implement: the same session codes, loops lint/typecheck/test/e2e until green, gets
#      VERDICT: PASS from the reviewer subagent (+ security-reviewer when needed), opens the PR.
# Transcripts (JSON, incl. total_cost_usd) are saved to evidence/<level>/logs/<task>/.
#
# Usage: scripts/agent-run.sh <issue-number> [--yes]
# Env:   E2E_DATABASE_URL  test DB for API e2e (default: docker-compose Postgres, db shoplab_test)
#        MAX_TURNS         turn budget of the implement step (default 40)
set -euo pipefail

usage="usage: scripts/agent-run.sh <issue-number> [--yes]"
issue=${1:?$usage}
[[ "$issue" =~ ^[0-9]+$ ]] || { echo "$usage" >&2; exit 1; }
auto_approve=no
[[ "${2:-}" == "--yes" ]] && auto_approve=yes
max_turns=${MAX_TURNS:-40}

# Exported so it wins over apps/api/.env: e2e must never touch the dev database.
export DATABASE_URL=${E2E_DATABASE_URL:-postgresql://shoplab:shoplab@localhost:5432/shoplab_test}
[[ "$DATABASE_URL" == *test* ]] || { echo "E2E_DATABASE_URL must name a test database (contains 'test')" >&2; exit 1; }

cd "$(git rev-parse --show-toplevel)"
[[ "$(git branch --show-current)" == master ]] || { echo "switch to master first" >&2; exit 1; }
# Transcripts of earlier runs stay untracked until the Owner commits them with the evidence.
[[ -z "$(git status --porcelain -- . ':(exclude,glob)evidence/*/logs/**')" ]] || { echo "working tree not clean: commit or stash first" >&2; exit 1; }
git pull --ff-only --quiet

# Task id from the "[B-xx] title" format of create-issues.sh, level from the level:Lx label.
meta=$(gh issue view "$issue" --json title,labels,state) # separate so set -e stops on a gh error
read -r task level state < <(node -e '
  const i = JSON.parse(require("fs").readFileSync(0, "utf8"));
  const task = (i.title.match(/^\[(B-\d+)\]/) || [])[1] || `issue-${process.argv[1]}`;
  const level = (i.labels.map((l) => l.name).find((n) => /^level:L\d$/.test(n)) || "level:none").slice(6);
  console.log(task, level, i.state);
' "$issue" <<<"$meta")
[[ "$state" == OPEN ]] || { echo "issue #$issue is $state" >&2; exit 1; }
# The PR reuses this label and KPI evidence is grouped by it, so never guess it.
[[ "$level" == L[0-5] ]] || { echo "issue #$issue has no level:Lx label" >&2; exit 1; }

# Logs live outside the repo while the agent works, so it never stages them; moved in on exit.
log_dir="evidence/$level/logs/$task"
tmp=$(mktemp -d)
trap 'mkdir -p "$log_dir" && cp "$tmp"/*.json "$log_dir"/ 2>/dev/null; rm -rf "$tmp"' EXIT

# Prints one field of a claude --output-format json result.
field() { node -e 'const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); console.log(r[process.argv[2]] ?? "")' "$1" "$2"; }

echo "== $task ($level) · issue #$issue · step 1/2: plan"
# Edit/Write are disallowed below, but allow-listed Bash could still write: checked after the step.
snapshot() { git rev-parse HEAD; git status --porcelain -- . ':(exclude,glob)evidence/*/logs/**'; }
before=$(snapshot)
claude -p "Plan GitHub issue #$issue (read it with \`gh issue view $issue\`). Follow CLAUDE.md and AGENTS.md. Do not edit any file in this step.
If the issue is out of scope per governance/scope-charter.md, ambiguous, or hits an \"Ask first / escalate\" rule in AGENTS.md: use the escalate skill, make the first line of your answer \`ESCALATE: <reason>\` and stop.
Otherwise answer with the plan only: acceptance criteria as testable bullets, size (S/M/L), files to change, API contract changes (incl. client.ts), migration yes/no, tests to add, skills you will use, branch name, risks and open questions." \
  --output-format json --max-turns 15 --disallowedTools "Edit,Write,NotebookEdit,Agent" > "$tmp/01-plan.json"
[[ "$(snapshot)" == "$before" ]] || { echo "plan step changed the repo (commit or files): stopping, inspect git status/log" >&2; exit 1; }

session=$(field "$tmp/01-plan.json" session_id)
plan=$(field "$tmp/01-plan.json" result)
printf '\n%s\n\n' "$plan"
[[ "$(field "$tmp/01-plan.json" subtype)" == success ]] || { echo "plan step did not finish (see $log_dir/01-plan.json)" >&2; exit 1; }
# Only the first non-empty line counts, as the prompt asks: a plan may mention ESCALATE as a risk.
if grep -m1 . <<<"$plan" | grep -q '^ESCALATE'; then echo "Escalated: check the issue for the needs-human comment."; exit 0; fi

if [[ "$auto_approve" == no ]]; then
  read -rp "Approve this plan? [y/N] " answer
  [[ "$answer" == [yY] ]] || { echo "Not approved. Continue by hand: claude --resume $session"; exit 0; }
fi

echo "== step 2/2: implement, test, open PR (max $max_turns turns)"
claude -p "Plan approved by the Owner. Implement it now, following CLAUDE.md, AGENTS.md and the skills named in the plan.
- DATABASE_URL already points to a test database: run \`pnpm db:migrate\` before API e2e, and run it with \`pnpm test:e2e\`.
- Loop until green: pnpm lint, pnpm typecheck, pnpm test, plus pnpm test:e2e if apps/api changed. UI e2e needs a running API: do not start servers, list it under \"Not verified\" (CI runs it).
- Same error after 3 fix attempts, or the plan turns out wrong or out of scope: use the escalate skill and stop.
- When green, commit on the branch, then run the security-reviewer subagent if the diff touches auth, guards, admin, payment, migrations or user data, then the reviewer subagent on \`git diff master...HEAD\`. On FAIL fix and re-run them; a second VERDICT: FAIL or any SECURITY: FAIL means escalate and stop.
- Only after VERDICT: PASS, use the open-pr skill with \`--label level:$level\` (+ \`needs-human-review\` if there is a migration).
- End with the report required by CLAUDE.md, including the PR URL." \
  --resume "$session" --output-format json --max-turns "$max_turns" --permission-mode acceptEdits > "$tmp/02-run.json"

printf '\n%s\n\n' "$(field "$tmp/02-run.json" result)"
node -e '
  const fs = require("fs");
  const runs = process.argv.slice(1).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  const sum = (k) => runs.reduce((s, r) => s + (r[k] || 0), 0);
  console.log(`status=${runs.at(-1).subtype} turns=${sum("num_turns")} agent_min=${Math.round(sum("duration_ms") / 60000)} cost_usd=${sum("total_cost_usd").toFixed(2)}`);
' "$tmp/01-plan.json" "$tmp/02-run.json"
echo "PR: $(gh pr list --head "$(git branch --show-current)" --json url --jq '.[0].url // "none"')"
echo "Transcripts: $log_dir/ · KPI row: copy agent_min and cost_usd into evidence/kpi/kpi-log.csv"
