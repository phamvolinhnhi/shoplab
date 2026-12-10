# Claude Code hooks · ShopLab

Rules in `AGENTS.md` are *advice*: an agent can forget them. Hooks are *enforced*: Claude Code runs
them on every matching event, and exit code 2 blocks the action and sends the reason to the agent.

| Hook | Event | Does | Level evidence |
|---|---|---|---|
| `lint-file.mjs` | PostToolUse `Edit\|Write\|MultiEdit` | Runs the owning app's `checks.lintFile` on the edited file when it is inside that app's `sources`; errors go back to the agent | L2: rule → enforced |
| `check-on-stop.mjs` | Stop | Runs `checks.typecheck` for each app whose `sources` changed; agent cannot finish while it fails (max 3 blocks, then it may stop and escalate). Caches the last passing state, so a stop with no new changes costs nothing | L3: code → test → fix loop |
| `../agent-kit/guard-protected-paths.mjs` | PreToolUse `Bash` | Blocks shell writes (`sed -i`, `>`, `rm`, `mv`, `cp`, `tee`, `git checkout --`...) to protected paths. `settings.json` `deny` only covers the Edit/Write tools, not Bash | L5: permission enforced, "agent bị từ chối" log |

All three read `.claude/project.config.json` (apps, `sources`, `checks`, `protectedPaths`); nothing in them names
this project. Shared logic lives in `../agent-kit/lib.mjs`, tested by `../agent-kit/lib.test.mjs` (pure logic and
the guard through spawn); `hooks.test.mjs` runs `lint-file` and `check-on-stop` end-to-end in temp repos built
from the ShopLab config and both fixtures. All run in `pnpm test`.

The guard protects `CORE_PROTECTED` (`.claude/settings.json`, `.claude/project.config.json`, `.claude/settings.local.json`, `.claude/agent-kit/`,
`.github/workflows`, `.env`) plus the config's `protectedPaths`. It **fails closed**: if the config is missing,
invalid or still has a `<placeholder>`, every write (write verb, git write, in-place `sed`/`perl`, redirect other
than `/dev/null`) is blocked, while reads still run so the agent can run `node .claude/agent-kit/doctor.mjs` and
escalate. Bad stdin, a crash or a kit module that fails to load also exits 2, because Claude Code treats exit 1
as non-blocking; the hook command ends in `|| exit 2` so a missing guard file blocks too. `lint-file` and
`check-on-stop` are not security controls: with a broken config they print one line and exit 0. `doctor` errors
when `settings.json` does not register the guard on Bash.

The guard splits the command into simple commands (quote-aware) and checks each one on its own, so
quoted text such as `gh pr comment --body "... governance/ ..."` and read-only commands are never blocked.
A write target also hits when it names a protected folder without its slash or a folder that holds a protected
path (`rm -rf .claude/agent-kit`, `rm -rf .claude`); absolute parent folders and `cd` first are not caught.
It is best-effort, not a sandbox (`python -c`, `node -e`, `git apply` are not caught): branch
protection and CODEOWNERS remain the real gate.

## Install

Already wired up in the `hooks` key of [`.claude/settings.json`](../settings.json) (only a human may change that file).
Run `/hooks` in Claude Code to confirm they are loaded. The same settings file is used by `claude-code-action`
in GitHub Actions, so the hooks also apply to the AI Review and L5 agents.

## Try it
```bash
echo '{"tool_input":{"command":"sed -i s/a/b/ governance/scope-charter.md"}}' | node .claude/agent-kit/guard-protected-paths.mjs; echo "exit=$?"   # exit=2
echo '{"tool_input":{"command":"rm .claude/agent-kit/lib.mjs"}}' | node .claude/agent-kit/guard-protected-paths.mjs; echo "exit=$?"             # exit=2
echo '{"tool_input":{"command":"cat governance/scope-charter.md"}}' | node .claude/agent-kit/guard-protected-paths.mjs; echo "exit=$?"         # exit=0
echo 'not json' | node .claude/agent-kit/guard-protected-paths.mjs; echo "exit=$?"                                                              # exit=2
echo '{"tool_input":{"file_path":"apps/api/src/main.ts"}}' | node .claude/hooks/lint-file.mjs; echo "exit=$?"                                     # exit=0
```
