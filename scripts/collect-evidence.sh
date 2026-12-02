#!/usr/bin/env bash
# Export PRs per level into evidence/<level>/delivery-log.md (audit trail). Requires: gh auth login.
# Usage: scripts/collect_evidence.sh [L0..L5]   (default: all levels)
set -euo pipefail
levels=${1:-"L0 L1 L2 L3 L4 L5"}

for lv in $levels; do
  out="evidence/$lv/delivery-log.md"
  {
    echo "# Delivery log $lv (generated $(date -u +%F))"
    echo
    echo "| PR | Title | Author | State | Created | Merged | Approved by | Closes |"
    echo "|---|---|---|---|---|---|---|---|"
    gh pr list --state all --label "level:$lv" --limit 200 \
      --json number,title,author,state,createdAt,mergedAt,url,reviews,closingIssuesReferences \
      --jq '.[] | "| [#\(.number)](\(.url)) | \(.title) | \(.author.login) | \(.state) | \(.createdAt[:10]) | \((.mergedAt // "")[:10]) | \([.reviews[] | select(.state=="APPROVED") | .author.login] | unique | join(", ")) | \([.closingIssuesReferences[]?.number | "#\(.)"] | join(", ")) |"'
  } > "$out"
  echo "wrote $out ($(($(wc -l < "$out") - 4)) PRs)"
done
