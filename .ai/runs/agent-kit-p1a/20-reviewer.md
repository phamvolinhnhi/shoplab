## Reviewer: agent-kit P1a-3, doctor syncs with settings, workflows and CODEOWNERS (run folder `.ai/runs/agent-kit-p1a/`, `20-reviewer.md`)

Scope reviewed: the uncommitted working tree of `chore/agent-kit-doctor-sync` against `master` for `.claude/agent-kit/doctor.mjs`, `.claude/agent-kit/doctor.test.mjs`, `docs/agent-kit-adoption-plan.md` and the handoffs `17-planner.md`, `18-coder-tooling.md` and `19-tester.md`. The modified `CLAUDE.md` and the untracked `docs/l5-setup-explained.md` belong to separate Owner work and were ignored, as instructed. They must stay out of this PR's commits.

### Commands run (repo root)
- `node --test .claude/agent-kit/*.test.mjs`: 140 tests, 140 pass, 0 fail.
- `node .claude/agent-kit/doctor.mjs`: `agent-kit doctor: 0 errors, 0 warnings`, exit 0.
- `--print settings` (exit 0, 25 lines, valid JSON with exactly `permissions.allow` and `permissions.deny`, and every derived deny rule is already in `.claude/settings.json`), `--print allowed-tools` (exit 0, one line), `--print codeowners` (exit 0, 7 lines). Bare `--print` and `--print x` exit 2 with the usage on stderr and nothing on stdout.
- The doctor run through a symlink in the scratchpad printed the summary and exited 0.
- `pnpm lint`: exit 0. `pnpm typecheck`: exit 0. `pnpm test`: exit 0, ending with the doctor's `0 errors, 0 warnings`.
- I did not run `--print` against an invalid config by hand: the guard hook blocks any command that writes a file named `.claude/project.config.json`, even in the scratchpad, and I did not work around it. The AC7 test covers that case (exit 1, findings only, no snippet).
- I used small read-only probe scripts in the scratchpad for `covers` and the CODEOWNERS matcher (see the findings).

### Checks against the plan and AGENTS.md
- **Deny mapping (D1, AC1).** Coverage is exact string membership in `permissions.deny`, so a broader or different rule never counts as covered (the "`Edit(**)` alone" row gives all 8 errors). `.env` requires `Edit(**/.env*)` and `Read(**/.env)`; folders require `Edit(<dir>/**)`; files require `Edit(<file>)`. A missing or non-array `deny` is treated as `[]`, which reports every rule as missing. I found no path where a missing required rule is reported as covered.
- **`covers` (D2, AC3).** Word boundary is correct: `Bash(pnpm:*)` covers `pnpm lint`; `Bash(pnp:*)` does not; `Bash(pnpm lint:*)` does not cover `pnpm lintx`; the exact `Bash(pnpm lint)` does not cover `pnpm lint --fix`; bare `Bash` does not count (as D2 decides).
- **Workflow parsing (D3, AC4).** Double and single quotes, `=` or whitespace separator, `--allowed-tools` spelling, whitespace collapse for folded blocks, and an unquoted value gives one "cannot read" warning. Only lists that grant Edit/Write are checked. The real `ai-agent.yml` and `ci.yml` give no findings.
- **CODEOWNERS (D4, AC5).** GitHub lookup order, last match wins, a line with no owners un-owns, folder-only patterns do not match files, `*` owner reused in the hint. See the nit below about two pattern shapes.
- **`--print` (D5, AC7).** Valid config → snippet only, exit 0; invalid config → normal findings, exit 1, no snippet (`errors.length || print ? 1 : 0`); bare or unknown kind → exit 2.
- **Symlink (D7, AC8).** `realpathSync(argv[1])` with a `path.resolve` fallback; the test spawns the doctor through a real symlink and checks both exit codes.
- **Read-only and no commands.** `doctor.mjs` imports only `node:fs`, `node:path`, `node:url` and `./config.mjs`; it has no write, mkdir, unlink or child-process call. The AC10 test snapshots files before and after `runDoctor`, each `--print` and the CLI, in a temp repo and in the real repo.
- **Neutrality.** No `shoplab`, `pnpm` or `apps/` text in `doctor.mjs`; the only fixed name is `.env`, as D1 allows. The P1a-2 neutrality test still passes.
- **Tests not weakened.** `git diff master -- .claude/agent-kit/doctor.test.mjs` removes one line only, the old import, which is replaced by a wider import. No assertion changed. The orchestrator's mutation addendum shows each key behaviour has at least one test that fails when it is broken.
- **Handoffs.** Planner (D1–D8, AC1–AC10, files, briefs), coder (changes, commands, what is left) and tester (AC table with a row per AC, all PASS, commands, NOT RUN items with reasons) are present. Every test the tester cites exists in `doctor.test.mjs`. Security-reviewer is not needed: no auth, payment, user data or migration code changes, and the doctor only reads protected files.
- **Size.** Counted: 2 files, +384 / -6 lines (`doctor.mjs` +178/-5, `doctor.test.mjs` +206/-1). `docs/` Markdown and handoffs are not counted. Nothing under `apps/` changes and this is not a `claude/issue-*` branch, so the diff-size limit does not bind; it would be within 15 files / 500 lines anyway.
- **Definition of Done.** No `console.log`, no secrets, no unrelated change inside the scoped files.

### Findings
- [nit] `.claude/agent-kit/doctor.mjs:128-132` The minimal CODEOWNERS matcher differs from GitHub in two shapes. (a) A pattern containing `/` is always anchored, so `**/governance/` and `/governance/**` do not own the protected path `governance/` and give a false "has no owner" warning (safe direction, but noisy for common patterns). (b) The rule "a pattern owns a path when it matches one of its parent folders" also applies to a trailing single `*`: a probe with only `/* @a` reports `governance/` as owned, while GitHub documents that `docs/*` owns only the files directly in `docs/`, not nested ones. That is the unsafe direction (a missing owner reported as covered), but it needs an unusual CODEOWNERS shape, the check is a warning, and the plan calls the matcher minimal. Suggest a follow-up issue (or P1a-4) that (1) treats a leading `**/` as "any depth, root included", (2) lets a trailing `/**` own the folder's contents, and (3) does not apply the ancestor rule through a final `*` segment. Not blocking.
- [nit] `.claude/agent-kit/doctor.mjs:83-86` A protected path without a trailing `/` that is not on disk is classed as a file, so `Edit(<p>)` is accepted; once the folder is created the doctor switches to requiring `Edit(<p>/**)`. This never reports a missing rule as covered at the time it runs, but the required rule depends on disk state. A one-line comment or a doc note ("write folders with a trailing slash") would make this explicit.
- [nit] `docs/agent-kit-adoption-plan.md:228` "P1a-3 · ✅ xong:" has no date, while P1a-1 and P1a-2 carry "09/12". Add the date when the PR merges.

No blocker or major findings.

VERDICT: PASS
