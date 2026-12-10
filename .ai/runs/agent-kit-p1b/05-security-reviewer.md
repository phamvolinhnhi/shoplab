## Security review: agent-kit P1b (branch chore/agent-kit-hooks-config)

Scope: I read `git diff master` and the untracked files `.claude/agent-kit/lib.mjs`, `.claude/agent-kit/guard-protected-paths.mjs` and `.claude/hooks/check-on-stop.mjs`, plus the doctor D7 diff. I compared them with `master:.claude/hooks/{guard-protected-paths,lib,typecheck-on-stop,lint-file}.mjs`. I probed the live guard by piping JSON into it. I modified no repo files. Scratch files are in /tmp/claude-1000/s/696647725224/scratchpad/sec.

### Regression check against the old guard
- **Protected list.** With the current config, `protectedList` = CORE_PROTECTED ∪ config.protectedPaths. That is the old `PROTECTED` list plus `.claude/agent-kit/`, so it is a strict superset.
- **Blocking logic.** The `blockedPath` logic with a list is the same as before. `verb` find vs `some` has the same truthiness, and the redirect and word checks are unchanged.
- **Result.** I found no case where a write that used to be blocked is now allowed.
- **Project dir.** The guard ignores `input.cwd`. It uses `CLAUDE_PROJECT_DIR`, which is the hook process env and not settable from the agent's Bash. If that is unset, it falls back to a path relative to the script. This is an improvement.
- **Fail-closed paths, checked live.** A missing or invalid config blocks every write and lets reads run: `rm governance/x` gives exit 2, `cat a` gives exit 0. Invalid stdin JSON gives exit 2. Any runtime throw inside `try` gives exit 2.
- **Self-protection.** `.claude/agent-kit/` in CORE now blocks Bash `>`/`sed -i`/`rm` on files inside it, which the old `.claude/hooks/` never had. The python3 heredoc incident in 03 is the documented interpreter gap. P1b did not make it worse.

### Findings

**[high] `.claude/settings.json` permissions.deny: no `Edit`/`Write` deny for `.claude/agent-kit/**` (Owner step 3 is still pending, per 03/04)**
- The guard only sees Bash. Right now the agent can use the Edit tool to rewrite `guard-protected-paths.mjs` so it exits 0, or break `lib.mjs`/`config.mjs` so the import crashes with exit 1 (see the next finding). Either way the permission boundary is gone, and no human is involved.
- This class of hole existed before: old `.claude/hooks/` was also editable. But this PR moves the boundary into `.claude/agent-kit/` and relies on it being protected, so the PR must not merge half done.
- Fix (Owner edit, in this PR before merge):
  - add `"Edit(.claude/agent-kit/**)"` and `"Write(.claude/agent-kit/**)"` to `permissions.deny`, plus `MultiEdit` if your deny style lists it;
  - add `".claude/agent-kit/"` to `protectedPaths`;
  - rerun `pnpm test` and the doctor.

**[medium] `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/guard-protected-paths.mjs:8-9`: static imports sit outside the `try`, so a load failure exits 1 and the guard stops blocking**
- The header says "Every failure path also exits 2". That is not true for module-load errors. A syntax error or missing file in `config.mjs` or `lib.mjs`, or a missing guard script, makes `node` exit 1, which Claude Code treats as non-blocking.
- I checked this: a static import of a missing module exits 1, and a missing script exits 1.
- This combines with the high finding and the next one: deleting or corrupting the kit turns the guard off for the rest of the session.
- Fix, either of:
  - load both modules with `await import()` inside the `try`; or, more robust because it also covers a missing script,
  - make the hook command in settings `node "$CLAUDE_PROJECT_DIR/.claude/agent-kit/guard-protected-paths.mjs" || exit 2`. The guard only ever means 0 or 2, so any other non-zero should block. Update `GUARD_HOOK` in `doctor.mjs` and the D7 check to match.

**[medium] `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.mjs:10` + `:104`: the directory entry `.claude/agent-kit/` is matched as a substring including the trailing slash, so the directory itself can be removed or replaced**
- Results from the live guard:

  | Command | Exit | Meaning |
  |---|---|---|
  | `rm -rf .claude/agent-kit` | 0 | allowed |
  | `mv .claude/agent-kit /x` | 0 | allowed |
  | `git checkout -- .claude/agent-kit` | 0 | allowed |
  | `rm -rf .claude` | 0 | allowed |
  | `rm -rf .claude/agent-kit/` | 2 | blocked |

- Once the folder is gone, the hook script is missing, so it exits 1, the guard is off and the agent is no longer stopped.
- The same pattern already existed for `governance/`, `evidence/kpi/` and `migrations/` (`rm -rf governance` gives 0). It matters more here because this entry protects the guard itself.
- Fix: in `blockedPath`, treat a write-verb word or redirect target as a hit when, after stripping `./`, duplicate slashes and a trailing `/`, it equals a protected path, lies inside one, or is an ancestor of one. Examples: `.claude` is an ancestor of `.claude/settings.json`; `.claude/agent-kit` is the directory itself. Add test cases for the commands above. The `|| exit 2` fix above also limits the damage.

**[medium] (existed before; recommend, not a regression) `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.mjs:7-13`: `.claude/settings.local.json` is not in CORE_PROTECTED and has no Edit deny**
- That file can set `disableAllHooks: true` or widen `permissions.allow`, and it "controls the agent itself", which is exactly the CORE rationale. `tee .claude/settings.local.json` gives exit 0.
- It takes effect in the next session, or wherever settings are reloaded.
- Fix: add `.claude/settings.local.json` to CORE_PROTECTED and to deny.

**[low] `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.mjs` `hasGuardHook`/`matchesBash`: D7 is a loose check**
- `h.command.includes(GUARD_REL)` also accepts commands that do not run the guard, such as `true # .claude/agent-kit/guard-protected-paths.mjs` or `echo …`.
- `h.type` is not checked.
- `disableAllHooks` is not checked.
- Claude Code matchers are regex. The doctor's `split('|')` misreads `.*` or `Ba.*` as "not Bash", which fails safe because the doctor raises an error. It also reads `"Bash |Edit"` as Bash when Claude Code would not.
- Advisory only, because settings.json is human-owned.
- Fix: require `type === 'command'` and the exact `GUARD_HOOK.command` (or that string followed by `|| exit 2`), and flag `disableAllHooks`.

**[low] (existed before, same pattern as old typecheck-on-stop) `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/check-on-stop.mjs:33-36`, `:63`, `:89`, `:104`: predictable names in shared `os.tmpdir()`**
- The names are `agent-kit-check-<sha256(projectDir)[:12]>-pass` and `-<session_id>`, and `writeFileSync` follows symlinks.
- Another local user could pre-plant a symlink. On Ubuntu this is mitigated by `fs.protected_symlinks` in sticky `/tmp`.
- Another local user, or the agent itself, could also write a matching `pass` file so the typecheck is skipped. That is cache poisoning of a quality gate, not a security boundary.
- `session_id` comes from Claude Code, not the agent, so path traversal is not a concern.
- Fix: keep the state under `git rev-parse --git-path agent-kit/` (per repo, not shared), or write with `{ flag: 'w', mode: 0o600 }` after an `lstat`/`O_NOFOLLOW` check.

**[low] (existed before) `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/lib.mjs:174-177` and `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/lint-file.mjs:24-26`: hooks run binaries the agent can write, outside any Bash sandbox**
- Examples are `apps/*/node_modules/.bin/eslint` and `pnpm` scripts from `package.json`. The old lint-file did the same.
- There is no shell injection: `execFileSync` is used with no shell, and PATH lookup does not use cwd.
- `{file}` cannot start with `-` because `appOf` requires it to start with a `sources.dirs` entry and to be inside the project.
- Hardening: put `--` before `{file}` in the config template so an odd `dirs` value can never inject a flag.

### Notes
- **Owner approval.** This PR changes the guard, which is in escalation scope. The Owner's involvement is recorded in 03: the Owner edited settings.json and approved the Edit-tool use. The PR body must state that approval explicitly and carry `needs-human-review`.
- **lint-file and check-on-stop fallback.** Both use `CLAUDE_PROJECT_DIR ?? input.cwd`, but both say "not a security control" and fail open. That is acceptable, since the guard is the only control.
- **Interpreter writes.** These (`python3`, `node -e`, `git apply`, `find -delete`, `rsync`) remain the documented best-effort gap. They are unchanged by P1b.

SECURITY: FAIL
