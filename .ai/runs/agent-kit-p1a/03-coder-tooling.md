## Addendum to the P1a-1 coder (tooling) handoff: config file created

The blocker from my first handoff is resolved. With this file in place, everything in the P1a-1 coder scope is done.

**File:** `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json`, 73 lines, created with the Write tool. The content is the first JSON block of plan §4, with `".claude/agent-kit/", ` taken out of `protectedPaths` as agreed in D3. The `$schema` line is kept.

**Commands run:**
- **Config check (`node -e`):** `loadConfig(process.cwd())` returns `errors: []` and the parsed config. Parsed, the file is identical to the plan §4 block minus that one entry.
- **Hooks tests:** `node --test .claude/hooks/hooks.test.mjs` passes 7 of 7.

That brings P1a-1 to about 320 lines of diff, before the tester's roughly 150 lines. I touched no other files.

**Still open:**
- **Owner:** put the `Edit(.claude/project.config.json)` deny back in `.claude/settings.json` before merge. Bash writes to the file are already blocked by the guard.
- **Tester:**
  - Write `config.test.mjs` and add the new cases to `hooks.test.mjs`.
  - Run the full `pnpm test`, which I have not run.
  - The AC11 format regex should apply only to `validateConfig` errors, or allow `/`. `loadConfig` file errors start with the file path, which contains `/`.
