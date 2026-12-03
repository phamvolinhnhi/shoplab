---
name: escalate
description: Stop and hand an issue to a human with label needs-human. Use when a task is out of scope (auth, roles/JWT, rate limiting, payments, destructive migration, new dependency or major bump), ambiguous or without testable acceptance criteria (e.g. B-28, B-29), or a stop limit is hit (CI red 3 times, VERDICT FAIL twice, SECURITY FAIL, turn or time budget).
---

# Escalate

1. Name the trigger: which numbered rule in `governance/escalation-and-approval.md` applies
   (1 out of scope · 2 ambiguous · 3 CI red 3× · 4 VERDICT FAIL 2× · 5 sensitive area · 6 SECURITY FAIL · 7 budget).
2. Stop changing code. Do not open a PR and do not push half-done work.
   If a PR already exists (triggers 3, 4, 6), post the same comment on the PR as well.
3. Comment on the issue and add the label:

   ```bash
   gh issue comment <N> --body "$(cat <<'EOF'
   **Escalation: needs a human decision**
   - Trigger: <rule number and name>
   - Found: <1–3 facts with file:line>
   - Decision needed:
     1. <question>
   - Options: A) <option> B) <option>
   - State: <no code changed | branch `x` contains …, not pushed>
   EOF
   )"
   gh issue edit <N> --add-label needs-human
   ```

   For an ambiguous issue, write the options as testable acceptance criteria so the Owner can pick one.
4. Stop. Do not retry, and do not split the work so it looks in scope.
5. Report the escalation in your final message. The Owner records it in `evidence/L5/exceptions.md`.
