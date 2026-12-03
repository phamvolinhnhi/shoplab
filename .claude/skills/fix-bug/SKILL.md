---
name: fix-bug
description: Fix a bug in apps/api or apps/web test-first (reproduce with a failing test, fix the root cause, prove red then green). Use when an issue is a bug, including the seeded bugs B-20 and B-21.
---

# Fix bug

1. Restate the bug as two testable sentences: expected behaviour and actual behaviour.
   If the issue does not say what the expected behaviour is, use the `escalate` skill.
2. Find the cause with `systematic-debugging` (phases 1 and 2). Seeded bugs are marked in the code:
   `grep -rn "SEEDED BUG (backlog B-xx)" apps`.
3. Write the failing test first, at the lowest level that shows the bug:
   - wrong status code or missing validation → `apps/api/test/*.e2e-spec.ts`
   - business rule in a service → `*.service.spec.ts`
   - UI state → `*.test.tsx`
   Follow `write-tests/writing-good-tests.md` (hand-written expected values, no mock-only assertions).
   Run it and confirm it fails **for the expected reason** (not a typo or setup error).
   Keep the failure line for the PR.
4. Fix the root cause with the smallest change that follows the app rules (range validators in the
   DTO; transaction plus atomic decrement for stock). No refactors outside the fix.
5. Remove the `SEEDED BUG` marker only when this issue is that backlog item.
6. Re-run the new test (green), then `pnpm --filter <app> lint && pnpm --filter <app> typecheck && pnpm --filter <app> test`,
   plus API e2e for api changes. Stop after 3 failed attempts on the same error and report.
7. Escalate instead of fixing when the fix touches auth, roles/JWT, payments or needs a destructive
   migration. If it needs an additive schema change, run `db-migration` first.
   Cart, checkout or order bugs: self-check with `checkout-review` before handing off.
8. In the PR: "Red: `<test name>` failed with `<message>` before the fix. Green after."
