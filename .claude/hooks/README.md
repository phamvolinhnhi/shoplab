# Claude Code hooks · ShopLab

Rules in `AGENTS.md` are *advice*: an agent can forget them. Hooks are *enforced*: Claude Code runs
them on every matching event, and exit code 2 blocks the action and sends the reason to the agent.

| Hook | Event | Does | Level evidence |
|---|---|---|---|
| `lint-file.mjs` | PostToolUse `Edit\|Write\|MultiEdit` | ESLint on the edited file (same scope as the app's `lint` script); errors go back to the agent | L2: rule → enforced |
| `typecheck-on-stop.mjs` | Stop | `pnpm --filter <app> typecheck` for each app with changed TS; agent cannot finish while it fails (max 3 blocks, then it may stop and escalate) | L3: code → test → fix loop |
| `guard-protected-paths.mjs` | PreToolUse `Bash` | Blocks shell writes (`sed -i`, `>`, `rm`, `mv`, `cp`, `tee`, `git checkout --`...) to human-only paths. `settings.json` `deny` only covers the Edit/Write tools, not Bash | L5: permission enforced, "agent bị từ chối" log |

Logic lives in `lib.mjs` and is tested by `hooks.test.mjs` (runs in `pnpm test`).
The guard splits the command into simple commands (quote-aware) and checks each one on its own, so
quoted text such as `gh pr comment --body "... governance/ ..."` and read-only commands are never blocked.
It is best-effort, not a sandbox (`python -c`, `node -e`, `git apply` are not caught): branch
protection and CODEOWNERS remain the real gate.

## Install

Already installed: `.claude/settings.json` has the `hooks` key below, next to `permissions`.
Only a human may change it (agents may not edit `.claude/settings.json`). For reference:

```json
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/guard-protected-paths.mjs\"" }]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write|MultiEdit",
        "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/lint-file.mjs\"", "timeout": 90 }]
      }
    ],
    "Stop": [
      {
        "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/typecheck-on-stop.mjs\"", "timeout": 300 }]
      }
    ]
  }
```

Then in Claude Code run `/hooks` to confirm they are loaded.
The same settings file is used by `claude-code-action` in GitHub Actions, so the hooks also apply to the L5 agent.

## Try it
```bash
echo '{"tool_input":{"command":"sed -i s/a/b/ governance/scope-charter.md"}}' | node .claude/hooks/guard-protected-paths.mjs; echo "exit=$?"   # exit=2
echo '{"tool_input":{"file_path":"apps/api/src/main.ts"}}' | node .claude/hooks/lint-file.mjs; echo "exit=$?"                                 # exit=0
```
