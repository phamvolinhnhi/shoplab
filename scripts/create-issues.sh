#!/usr/bin/env bash
# Create labels + GitHub issues from backlog/backlog.md. Requires: gh auth login.
# Safe to re-run: issues whose "[B-xx]" title already exists are skipped.
set -euo pipefail
cd "$(dirname "$0")/.."

for lv in L0 L1 L2 L3 L4 L5; do
  gh label create "level:$lv" --color 1f6feb --force >/dev/null
done
gh label create ai-ready --color 2da44e --description "Agent may pick this up" --force >/dev/null
gh label create needs-human --color d73a4a --description "Agent escalated" --force >/dev/null
gh label create needs-human-review --color fbca04 --description "Migration or risky change" --force >/dev/null

# Listed once, not via search: the search index lags, so a quick re-run could create duplicates.
existing=$(gh issue list --state all --limit 1000 --json title --jq '.[].title')

trim() { local s="${1#"${1%%[![:space:]]*}"}"; printf '%s' "${s%"${s##*[![:space:]]}"}"; }

# Escaped pipes (\|) belong to the cell text: swap them out before splitting on |.
grep '^| B-' backlog/backlog.md | sed 's/\\|/\x1f/g' | while IFS='|' read -r _ id level _ type title dod _; do
  id=$(trim "$id"); level=$(trim "$level"); type=$(trim "$type")
  title=$(trim "${title//$'\x1f'/|}"); dod=$(trim "${dod//$'\x1f'/|}")

  if grep -q "^\[$id\]" <<<"$existing"; then
    echo "skip $id (exists)"; continue
  fi
  body=$(printf '## Goal\n%s\n\n## Acceptance criteria\n- [ ] %s\n- [ ] Lint, typecheck, tests green\n\n## Task type\n%s\n\nBacklog ID: %s' \
    "$title" "$dod" "$type" "$id")
  gh issue create --title "[$id] $title" --body "$body" --label "level:$level" </dev/null
  echo "created $id"
done
