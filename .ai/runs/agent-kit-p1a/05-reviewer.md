## Final review: agent-kit P1a-1 (in-run, uncommitted working tree on `chore/agent-kit-config-doctor`)

P1a-1 passes, with nits only. `pnpm lint && pnpm typecheck && pnpm test` exits 0, all 14 ACs have a matching test, and nothing is out of scope. The only checks I could not run are listed under "Not verified": the mutation check was denied, and doctor-related claims wait for P1a-2.

**Scope reviewed:** the tracked diff (`.claude/hooks/hooks.test.mjs`, `.claude/hooks/lib.mjs`, `.claude/settings.json`, `package.json`) and the new files under `.claude/agent-kit/` (`config.mjs`, `config.test.mjs`, two fixtures) plus `.claude/project.config.json`. I read the handoffs `01-planner.md`, `02-coder-tooling.md`, `03-coder-tooling.md` and `04-tester.md`, and `docs/agent-kit-adoption-plan.md` §2–4 and §6–7 (P1a). I did not review commit 744c40b or `docs/l5-setup-explained.md`.

### Commands run
- `pnpm lint && pnpm typecheck && pnpm test`: **exit 0**.
  - api Jest: 9/9 pass.
  - web Vitest: 16/16 pass.
  - root `node --test`: 60/60 pass, including the 40 tests in `config.test.mjs` and the 7 hooks tests.
- `git diff --numstat` and `wc -l`:
  - tracked changes excluding `settings.json`: +5/−1;
  - new files: 509 lines;
  - **P1a-1 total: 514 added lines.** This confirms the number the Owner approved. Handoffs are not counted.
  - 9 files, so under the 15-file limit.
- No `console.log` in the new `.mjs` files, no secrets, no new dependency (the `package.json` diff is only the `test` script).

### Owner decisions recorded (from the session; the PR body will carry them)
- "Plan approved" for the P1a-1/2/3 split.
- D3: `.claude/agent-kit/` is protected only from the end of P1b. The ShopLab config leaves it out of `protectedPaths`, and test 1 asserts that.
- Implementer is a general-purpose "coder (tooling)" with handoff `02-coder-tooling.md`.
- The 514-line overage (+14 over 500) is approved.

### Check by check
- **`config.mjs` against AC1–AC14:** all met.
  - Every error goes through `err()`, so all have the form `path: problem. Fix: hint`. The root path is `$`.
  - `schemaVersion` gets its own check that names the supported versions, and it is still accepted as an allowed key.
  - Unknown keys are rejected at all 13 object levels.
  - The repo-path rule covers all 9 fields and accepts `"."` only for `apps[].path`.
  - `lintFile` must contain the `{file}` word; `{file}` is rejected elsewhere.
  - The placeholder check walks every string value.
  - `loadConfig` cannot throw: `path.join(undefined)` is inside the `try`, and a file containing `null` gives an error. Any problem returns `config: null`, so the guard can fail closed in P1b.
  - I found no `in`-operator collisions with `Object.prototype` names for the keys the validator checks.
- **`.claude/project.config.json`:** matches plan §4 exactly, minus `".claude/agent-kit/"` (D3). `python-single.config.json` matches the plan §4 second block.
- **Key rules the coder chose (02 table), for reuse on other projects:** sensible.
  - Required sub-keys are only the ones the hooks and doctor will need.
  - Arrays that can legitimately be empty (`sources.dirs/exts`, `tests.suffixes`, `taskSkills`) are allowed to be empty. So a project that finds tests by folder only can use `suffixes: []`.
  - The non-empty rules (`docs`, `apps`, `fullCheck`, `protectedPaths`, `reviews[].paths`, `flow.required`) are all fail-safe choices.
  - The three-apps fixture (Go, Python, npm; one app without `docs`, one without `checks.lint`) shows the rules do not assume ShopLab's shape.
- **Test quality:**
  - Every test runs the real validator on real fixtures or `structuredClone` mutations. There are no mocks.
  - Each negative test asserts an error at its exact JSON path.
  - I traced the mutation cases by hand. Each one can only be triggered by its own rule: `a/../b` hits only the `..` rule, the duplicate app uses a different `path`, and `<base branch>` is otherwise a valid string. So each test does fail if its rule is removed.
  - The tester's key-order change (config.test.mjs:93) checks that the key names are present instead of their order. The spec does not fix the order, so this is not a weakening. `flow` still checks `required, runsDir`.
- **`lib.mjs`:** exactly one added `PROTECTED` entry. The only other consumer is `blockedPath` (line 128, substring match).
  - `hooks.test.mjs` only adds 2 blocked cases and 1 allowed case; no existing case changed.
  - The existing "allowed" cases still pass with the new entry.
- **No project-specific names:** `config.mjs` imports only `node:fs` and `node:path`, and contains no `shoplab`, `pnpm` or `apps/`. config.test.mjs:185 asserts this.
- **Scope:** nothing outside the plan's file list. Hook runtime behaviour, CODEOWNERS and the hooks README are untouched.
- **Handoffs:** planner, coder and tester files are present. Every AC has a PASS row in the tester table, and every test it cites exists. API e2e and Playwright are NOT RUN with a reason (no app or user-journey change), which is valid. No security-reviewer was needed under the project rule, and I checked the PROTECTED and guard-test points myself. checkout-review, web-design and migration rules do not apply.

### Findings
- [nit] `.claude/agent-kit/config.test.mjs:27-32`: AC2 requires one app without `docs` and one without `checks.lint`. The fixture meets this (worker has neither), but only a manual read checked it. Two `assert.ok(threeApps.apps.some(...))` lines would keep the fixture honest.
- [nit] `.claude/agent-kit/config.test.mjs:187`: the import scan only matches single-quoted static `import ... from '...';`. A double-quoted import, `import()` or `createRequire` would slip past the AC12 guard. Matching `from ['"]` and also rejecting `require(` / `import(` would close this.
- [nit] `.claude/agent-kit/config.mjs:122` vs `:73`: `lintFile` requires `{file}` as a whole argument (`includes` on the array), while the "not allowed elsewhere" rule matches it inside a word. So `["tool", "--path={file}"]` is rejected as a `lintFile`. This matches the plan's "the word `{file}`", but the hint could say "as its own argument".
- [nit] `.claude/agent-kit/config.mjs:41,51,67`: the `return err(...), false;` comma-operator idiom is terse for a file other projects will copy. This is readability only.
- [nit] `.claude/agent-kit/config.test.mjs:20-25`: the first test hard-codes ShopLab's `protectedPaths`. That is right for now, but P5 must swap it for the copied ShopLab fixture when the kit moves to its own repo (planner open question 4).
- Plan-level note, not a code defect: `tests.suffixes` cannot express prefix naming such as pytest's `test_*.py`. Worth a thought before P1b, where the hooks start using the field.

### Before merge (Owner steps, not code defects)
- O1 `"Edit(.claude/project.config.json)"` in `deny`: when I re-read the diff during the review, `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/settings.json` showed this line already added back. The Owner should confirm that is intended and keep it.
- O3 `"Edit(**/.env*)"` in `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/settings.json` is the Owner's change and belongs to this PR. The PR body should say so.
- The PR body needs the planner's Acceptance criteria, the tester's Test evidence table, the Owner decisions above (plan approved, D3, implementer role, 514-line overage), and label `needs-human` or `needs-human-review` because a protected path changed.
- Keep `/home/nhi/Documents/Projects/shoplab/shoplab/docs/l5-setup-explained.md` out of the commit.
- Planner open question 3 (approval date 09/12/2026 in the docs vs the environment date 2026-12-08) is still open. It is in the plan commit, not P1a-1.

### Not verified
- A mutation check on a scratch copy of `config.mjs`: the permission system denied the command (the tester hit the same denial). I made up for it partly by tracing by hand that each negative case can only be caught by its own rule.
- How the validator behaves inside doctor and the guard (P1a-2 and P1b), and that the `$schema` target file exists (it lands in P1a-2).

Relevant files:
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/python-single.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/three-apps.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/lib.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/hooks.test.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/settings.json
- /home/nhi/Documents/Projects/shoplab/shoplab/package.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.ai/runs/agent-kit-p1a/

VERDICT: PASS
