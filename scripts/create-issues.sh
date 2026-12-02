#!/usr/bin/env bash
# Create labels + GitHub issues from backlog/backlog.md. Requires: gh auth login.
set -euo pipefail

for lv in L0 L1 L2 L3 L4 L5; do
  gh label create "level:$lv" --color 1f6feb --force >/dev/null
done
for a in api web fullstack; do gh label create "area:$a" --color 8250df --force >/dev/null; done
gh label create ai-ready --color 2da44e --description "Agent may pick this up" --force >/dev/null
gh label create needs-human --color d73a4a --description "Agent escalated" --force >/dev/null
gh label create needs-human-review --color fbca04 --description "Migration or risky change" --force >/dev/null

grep '^| B-' backlog/backlog.md | while IFS='|' read -r _ id level area type title dod _; do
  id=$(echo "$id" | xargs); level=$(echo "$level" | xargs); area=$(echo "$area" | xargs)
  type=$(echo "$type" | xargs); title=$(echo "$title" | xargs); dod=$(echo "$dod" | xargs)
  labels="level:$level"
  case "$area" in api|web|fullstack) labels="$labels,area:$area" ;; esac
  body=$(printf '## Goal\n%s\n\n## Acceptance criteria\n- [ ] %s\n- [ ] Lint, typecheck, tests green\n\n## Task type\n%s\n\nBacklog ID: %s' \
    "$title" "$dod" "$type" "$id")
  gh issue create --title "[$id] $title" --body "$body" --label "$labels"
  echo "created $id"
done
