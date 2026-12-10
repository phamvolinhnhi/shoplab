## Reviewer: agent-kit P1b (branch `chore/agent-kit-hooks-config`)

**Findings**

- [nit] `/home/nhi/Documents/Projects/shoplab/shoplab/docs/l5-setup-explained.md` (new, 584 lines, untracked): the plan's Files table does not list it. It is a separate Owner doc (dated 07/12) about the L5 setup; the coder only renamed `typecheck-on-stop` in it. Commit it in its own docs PR, or as a separate commit, so it stays out of the P1b change.
- [nit] `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.mjs:120,129`: `hit(target)` and `hit(w)` each run twice. Store the result once, for example `const h = hit(w); if (h) return h;`.
- [nit] `/home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md` status line still says "P1b đang làm" (P1b in progress). Change it to "xong" (done) when this PR merges.

**Notes**
- Size: 13 tracked files (+290/−421) plus about 584 untracked lines of code and tests (lib, guard, lib.test, check-on-stop). Nothing under `apps/` changes and this is not a `claude/issue-*` branch, so the diff-size limit does not bind. Noted only.
- Commands run, all passing:
  - `node --test .claude/agent-kit/*.test.mjs .claude/hooks/*.test.mjs`: 181/181 pass.
  - `node .claude/agent-kit/doctor.mjs`: 0 errors, 0 warnings.
  - `pnpm test`: api 9/9, web 6 files, hooks and kit 194/194.
  - README "Try it" commands: each exit code matches the README (2, 2, 0, 2, 0).
- Every AC (AC1–AC11) has a test or a tester row. The handoff files exist (01 planner; 02, 03 and 06 coder; 04 and 07 tester; 05 and 08 security). 08 says `SECURITY: PASS`, and the Owner accepted deferring its low items to a follow-up issue. No stale references to the deleted hooks remain under `.claude/`, apart from the intentional `OLD_GUARD` test fixture.
- The PR needs label `needs-human-review`, and its body must record the Owner's approval of the `settings.json` and `project.config.json` edits and of the coder editing `.claude/agent-kit/` files with the Edit tool. CODEOWNERS review is still required.

VERDICT: PASS
