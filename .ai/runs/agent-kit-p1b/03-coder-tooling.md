## Coder (tooling): agent-kit P1b phase B (run folder .ai/runs/agent-kit-p1b/, save as 03-coder-tooling.md)

Phase B of `01-planner.md` is done, in a new session after Owner step 1. `.claude/settings.json` now points PreToolUse Bash at `.claude/agent-kit/guard-protected-paths.mjs` and Stop at `.claude/hooks/check-on-stop.mjs` (this was the Owner's edit, not mine).

### Changes
- **Deleted** (with `git rm`): `.claude/hooks/guard-protected-paths.mjs`, `.claude/hooks/lib.mjs`, `.claude/hooks/typecheck-on-stop.mjs` and `.claude/hooks/typecheck-on-stop.test.mjs`.
- **`.claude/agent-kit/doctor.test.mjs`**: removed the phase-A `isSwitchPending` / `pending` / `realErrors` tolerance. The three real-repo tests are now strict:
  - AC8: `runDoctor(repoRoot).errors` is `[]`.
  - D6 CLI: exit 0 and `0 errors`.
  - AC9 ShopLab sync: no findings.

  The `OLD_GUARD` D7 case stays on purpose, because it checks that the old path is rejected.
- **`.claude/hooks/README.md`**: removed the paragraph saying the old files stay live until the switch.
- **`docs/agent-kit-adoption-plan.md`**:
  - Status line updated.
  - P1b text now marks `typecheck-on-stop.mjs` as deleted in phase B.
  - New note on the self-protection timing (see below).
  - Risk row updated, because `.claude/hooks/lib.mjs` no longer exists.
- **`docs/l5-setup-explained.md`**: `typecheck-on-stop` renamed to `check-on-stop`. This file is new and untracked on this branch.

### Process incident (for the reviewer and `rules-changelog`)
From Owner step 1 on, the new guard blocks Bash writes to `.claude/agent-kit/`, because the folder is in `CORE_PROTECTED`. That is earlier than the plan expected: the plan tied it to Owner step 3, the `deny` rule.

1. My first edit to `doctor.test.mjs` was a `python3` heredoc. The guard does not catch `python3` (a documented best-effort gap), so the edit went through.
2. The next `sed -i` was blocked. I stopped and asked the Owner.
3. The Owner approved using the Edit tool for phase-B edits in `.claude/agent-kit/`. The remaining one-line fix (`const { errors, warnings }` in AC9) was made with Edit.

Suggested follow-up rule: once the guard is live, any change under `.claude/agent-kit/` needs explicit Owner approval in the session. This applies to fix rounds after tester and reviewer too.

### Commands run
- `node --test .claude/agent-kit/*.test.mjs .claude/hooks/*.test.mjs`: 178 pass, 0 fail.
- `node .claude/agent-kit/doctor.mjs`: `0 errors, 0 warnings`, exit 0.
- `pnpm lint`: exit 0.
- `pnpm typecheck`: exit 0.
- `pnpm test`: exit 0, ending with the doctor line `0 errors, 0 warnings`.
- README "Try it", all 5 commands: exit 2, 2, 0, 2, 0, as documented.
- AC11, real ESLint through the new `lint-file`:
  - I created a temp file `apps/api/src/zz-lint-probe.ts` containing `const unused: any = 1;`.
  - The hook exited 2 with `Lint failed for apps/api/src/zz-lint-probe.ts` and two ESLint errors.
  - I deleted the file afterwards; `git status apps` is clean.
- `grep` of `.claude` and `docs` for the old paths: the only hits are history text in the plan and the intentional `OLD_GUARD` test case.

### Not verified / open
- **Owner step 3 is still pending:** add `".claude/agent-kit/"` to `protectedPaths` and `"Edit(.claude/agent-kit/**)"` to `permissions.deny` in the same edit, then rerun `pnpm test`.
- The new Stop hook has not yet run at the end of a real session. Its behaviour is covered by the spawn tests in `hooks.test.mjs`.
