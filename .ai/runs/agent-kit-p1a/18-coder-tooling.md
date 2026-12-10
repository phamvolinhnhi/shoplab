## Coder (tooling): agent-kit P1a-3 (run folder `.ai/runs/agent-kit-p1a/`, save as `18-coder-tooling.md`)

Implements `17-planner.md` D1–D7 in `.claude/agent-kit/doctor.mjs`. Docs (D8) follow after the tester.

### Changes in `doctor.mjs`
- Header comment: the doctor now also compares settings, workflows and CODEOWNERS, never writes them, and `--print` gives snippets.
- Helpers: `readText`, `protectedKind`, `denyRules`, `codeownersLine` (D1); exported `checkCommands` and `covers` (D2); `readAllowedTools` (regex over the quoted `--allowedTools`/`--allowed-tools` value, whitespace collapsed) and `grantsEdit` (D3); `parseCodeowners`, exported `ownersOf`, `findCodeowners`, `defaultOwner` (D4).
- Exported `renderPrint(kind, config, projectDir)` (D5).
- `checkSync(projectDir, config, errors, warnings)` runs after the existing checks when the config is valid, in the D6 order: settings missing / bad JSON → one error; deny (error, exact rules); settings allow (warning); workflows granting Edit/Write (warning); CODEOWNERS (warning).
- CLI: `--print settings|allowed-tools|codeowners`; a bare or unknown `--print` exits 2 with the usage; an invalid config with `--print` prints the normal findings and exits 1 with no snippet.
- Symlink fix (D7): `argv[1]` goes through `fs.realpathSync` (falls back to `path.resolve`) before it is compared with `import.meta.url`.

### Commands run
- `node .claude/agent-kit/doctor.mjs` → `agent-kit doctor: 0 errors, 0 warnings` (ShopLab; the new checks find nothing).
- `--print settings`: the deny list equals the 8 Edit/Read rules already in `.claude/settings.json`, and the allow list holds the 9 check commands as `Bash(C:*)`, all present there.
- `--print allowed-tools`: one line, 9 rules, all present in `ai-agent.yml` line 77.
- `--print codeowners`: 7 lines with the owner taken from the `*` line.
- Bare `--print` → usage, exit 2.
- Symlink in the scratchpad to `doctor.mjs` → prints the summary (before the fix it printed nothing).
- `node --test .claude/agent-kit/*.test.mjs` → 61 pass, 19 fail. Expected: `makeRepo` in `doctor.test.mjs` does not yet write `settings.json`, workflows or CODEOWNERS, so clean repos now get the new findings. The tester owns that file (17 brief).

### Not done here
- `doctor.test.mjs` (tester, 19).
- Plan doc update (D8), after the tester.
- An unrelated working-tree change to `CLAUDE.md` exists that this run did not make; it stays out of this PR.

### Trim pass after the Owner's review (after `20-reviewer.md`)
The Owner asked to remove code and comments the task does not need. Removed:
- `doctor.mjs`: the `isDir` guard before `loadConfig` in `main` (`loadConfig` already turns a missing dir into an error); `|| print` in the exit code (an invalid config always has errors); the protected-kinds mapping duplicated in `renderPrint` and `checkSync` (now `protectedKinds`); a header comment shortened from three lines to two.
- `doctor.test.mjs`: the "AC1 + AC2" test (the existing AC9 test already proves every shape is clean now that `makeRepo` writes the sync files, and AC7 asserts the exact deny list); the real-repo half of AC10 and its `isFileAt` helper.

Rule change so this applies every time: `AGENTS.md` Definition of Done item 6, `.claude/agents/reviewer.md` reports each unneeded item as `[major]`, logged as entry 3 in `evidence/L2/rules-changelog.md`.

Commands after the trim: `node --test .claude/agent-kit/*.test.mjs` 139 pass, 0 fail; `node .claude/agent-kit/doctor.mjs` 0 errors, 0 warnings; `pnpm lint`, `pnpm typecheck`, `pnpm test` exit 0.

### Second trim pass (findings of `21-reviewer.md`)
All seven majors fixed as listed in 21 (duplicate rows and calls deleted, tester addendum added). Nits applied: AC7 reuses the loop's stdout; `checkCommands` and `ownersOf` are no longer exported; `USAGE` is built from `PRINT_KINDS`; the "not lists" title renamed; the extra sentence in DoD 6 dropped; the reviewer `[nit]` boundary reworded. Also removed the whitespace collapse in `readAllowedTools`, which the mutation re-run showed no test needs. Not applied: the duplicate `rel` closure (cosmetic) and the AC8 broken half (the planner's AC8 asks for it).

### Escalation and third fix (after `22-reviewer.md`, second VERDICT: FAIL)
Per `AGENTS.md` Boundaries the run stopped after the second FAIL and asked the Owner. The Owner approved the mechanical fix interactively on 2026-12-09: deleted the four positive `ownerCases` rows that the AC9 clean-repo test already covers, and renamed the AC10 test to "the CLI, with and without --print, leaves every file byte-identical". Commands: `node --test .claude/agent-kit/*.test.mjs` 129 pass, 0 fail; `pnpm lint`, `pnpm typecheck`, `pnpm test` exit 0.
