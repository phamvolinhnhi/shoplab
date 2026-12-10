## Security re-review: agent-kit P1b after fix round 1 (branch chore/agent-kit-hooks-config)

The high finding and findings 2, 3 and 4 are resolved. I found no regression against master's guard. The three low findings from 05 are accepted as a follow-up, and I add three new low items below. Nothing here blocks the merge.

### Status of the findings from 05
- **[high] No Edit deny on `.claude/agent-kit/**`: resolved.**
  - `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/settings.json` now has `Edit(.claude/agent-kit/**)` and `Edit(.claude/settings.local.json)` in `permissions.deny`.
  - Both paths are also in `protectedPaths` in `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json`.
  - Running `node .claude/agent-kit/doctor.mjs` gives 0 errors and 0 warnings.
  - **Do you also need a `Write` rule?** No. Claude Code applies `Edit(...)` permission rules to every built-in file-editing tool (Edit, Write, NotebookEdit). That matches my understanding of the current docs, so the setup is consistent and I do not flag it.
- **[medium] Guard exited 1 on a load failure: resolved.**
  - The kit modules are now loaded with `await import()` inside the `try`.
  - The hook command ends in `|| exit 2`.
  - Live check: with `CLAUDE_PROJECT_DIR=/nonexistent`, so the guard script is missing, node fails with MODULE_NOT_FOUND and the hook exits 2.
  - So deleting or corrupting the kit now blocks all Bash instead of switching the guard off. This also limits the damage from any path the guard misses.
- **[medium] A folder named without its slash, or a parent folder: resolved.**
  - Live guard, piping JSON through the same `sh -c '… || exit 2'` command. All of these exit 2:
    - `rm -rf .claude/agent-kit`, `rm -rf .claude`, `rm -rf ./.claude/`, `rm -rf .claude//agent-kit`
    - `rm -rf .claude/agent-kit/../agent-kit`, `rm -rf -- .claude`
    - `mv .claude/agent-kit /tmp/x`, `git checkout -- .claude/agent-kit`, `git restore .claude`
    - `ln -s /tmp/x .claude/agent-kit`, `chmod -R 000 .claude`, `sed -i … .claude/agent-kit/lib.mjs`
    - `rm -rf governance`, `rm -rf evidence`, `rm -rf apps`, `rm -rf apps/api/src/database`, `rm -rf .github`, `mv x .github`
- **[medium] `.claude/settings.local.json` was not protected: resolved.**
  - It is now in CORE_PROTECTED (`/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.mjs:10`), in deny, and in `protectedPaths`.
  - `tee .claude/settings.local.json` and `echo x > .claude/settings.local.json` both exit 2.
  - The current file sets no hooks or `disableAllHooks`.

### Regression check against master
- I loaded `master:.claude/hooks/lib.mjs` and compared its `blockedPath` with the new one on the live protected list.
- The test set was 3,584 generated commands: 16 write verbs × the protected paths in several spellings (plain, suffixed, `./`, absolute, trailing slash, quoted), each as a plain command, as `>` and `>>` redirects, and after `&&`.
- **Result: 0 regressions.** No command that master blocks is allowed now.
- The list also includes hand-picked cases (`>|`, `perl -pi`, `truncate`, `.envrc`, migrations, workflows), and none regress.
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/guard-protected-paths.mjs` takes its project dir from `CLAUDE_PROJECT_DIR`, not from `input.cwd`.
- Reads and comments still pass with exit 0: `cat .claude/agent-kit/lib.mjs`, `gh pr comment 1 --body "rm -rf .claude"`, `echo hi 2>&1 | tee out.log`, `git checkout master`, `git checkout -b feat/x`, `rm apps/api/src/cart/x.ts`.
- `node --test .claude/agent-kit/*.test.mjs .claude/hooks/*.test.mjs`: 181 pass, 0 fail.

### The isDirOf logic (`/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.mjs:102-107`)
**Cases it still misses (all live exit 0).** Each one is also allowed on master, so none is a regression.
- **Absolute or `..` parent folders:** `rm -rf /abs/…/shoplab/.claude`, `rm -rf ../shoplab/.claude`. `isDirOf` only matches a parent folder written as a repo-relative path, and it skips words that start with `..`.
- **Folder given in a flag:** `mv --target-directory=.claude /tmp/settings.json` and `cp -t.claude/agent-kit /tmp/lib.mjs`. Words that start with `-` are skipped, and these words do not contain the protected path with its trailing slash. The `--target-directory` case overwrites `.claude/settings.json`.
- **Paths relative to a `cd`:** `cd .claude && rm -rf agent-kit`.
- **Shell variables and globs:** `rm -rf "$PWD/.claude"`, `rm -rf .c*`.

Deleting the kit this way now fails closed because of `|| exit 2`. Overwriting a kit file with a working replacement does not. That is the same best-effort class as the interpreter gap documented in 05 (`python3`, `node -e`, `git apply`, `rsync`). Also, none of `mv`/`cp`/`cd` are in `permissions.allow`, so outside bypass mode they still need a human prompt.

**Extra blocks it adds (all live exit 2).** I judge them acceptable, not harmful:
- `rm -rf docs/governance`, because of the `endsWith('/governance')` match.
- `cp -r src apps/api/src`, and any write whose target is a parent folder such as `apps` or `apps/api/src`.

These are rare. The agent gets a clear escalation message, and it can still write single files: `rm apps/api/src/cart/x.ts` exits 0. `cp x .`, `cp a.txt docs/` and `git checkout .` are correctly allowed.

### Findings
None at critical, high or medium.

### Follow-up issue (accepted by the Owner, does not fail this review)
**From 05:**
1. **[low]** `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.mjs` `hasGuardHook`/`matchesBash`: the D7 check is loose. It does not check `type`, does not require the exact command, does not flag `disableAllHooks`, and splits the regex matcher naively.
2. **[low]** `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/check-on-stop.mjs`: it writes state files with predictable names in the shared `os.tmpdir()`, and the write follows symlinks.
3. **[low]** `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.mjs` `resolveCommand` and `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/lint-file.mjs`: hooks run binaries the agent can write. Put `--` before `{file}` in the config template.

**New in this round (not regressions, same follow-up):**

4. **[low]** `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.mjs:102-107`: also catch the missed cases listed above.
   - Resolve each word against `CLAUDE_PROJECT_DIR`, so absolute paths and `../shoplab/...` are checked as repo-relative paths.
   - Check the value inside `--target-directory=X` and `-tX`.
   - Treat a `cd` into a protected folder, or into a parent of one, followed by a write in the same command as a hit.
   - Add the commands above as test cases.
5. **[low]** `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/settings.json` deny rules (an older pattern that applies to every Edit rule):
   - The rules are written without a leading `/`. I believe Claude Code reads such paths relative to the current directory, not the project root.
   - If so, an Edit made while the session cwd is, say, `apps/api` might not match `.claude/agent-kit/**`.
   - Please verify against the current permission docs. If it holds, anchor the rules to the project root (`Edit(/.claude/agent-kit/**)` and so on, where `/` means relative to the settings file), and make doctor's deny check accept that form.
6. **[low]** `git checkout .` and `git restore .` are still allowed (exit 0). They reset protected files to HEAD, which is the same as master. Decide whether a whole-tree reset should count as a protected write.

### Notes
- This PR changes the guard and `settings.json`, which are escalation scope. The PR body must record the Owner's approval and carry `needs-human-review`.
- The 3,584-case regression comparison used a temporary copy of master's lib at `/tmp/claude-1000/s/696647725224/scratchpad/master-hooks/lib.mjs`. I edited no repo files.

SECURITY: PASS
