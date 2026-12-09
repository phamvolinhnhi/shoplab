## Final review: agent-kit P1a-1 fix round (slim schema). In-run review of the uncommitted working tree on `chore/agent-kit-config-doctor`

**Result: pass, with nits only.** `pnpm lint && pnpm typecheck && pnpm test` exits 0. All 15 ACs in `06-planner.md` have a real test that runs the real validator. The round-1 nits are fixed. Nothing is out of scope and there is no new dependency.

### What I reviewed
- **Diff:** `git diff HEAD` (`hooks.test.mjs`, `lib.mjs`, `settings.json`, `package.json`) and the new working-tree files: `.claude/agent-kit/config.mjs`, `config.test.mjs`, the two fixtures and `.claude/project.config.json`.
- **Round-1 versions:** I compared the test file and the fixtures against the versions still staged in the index from round 1, using `git diff` between index and working tree.
- **Handoffs:** `01`–`08`. All planner, coder and tester files are present. No security-reviewer was needed: there is no auth, admin, payment, user-data or migration change.
- **Plan:** `docs/agent-kit-adoption-plan.md` §7.
- **Not reviewed:** commit 744c40b and `docs/l5-setup-explained.md`, as you asked.

### Commands run
- `pnpm lint && pnpm typecheck && pnpm test`: **exit 0**. The root `node --test` ran 58 tests: 58 pass, 0 fail.
- lint and typecheck do not cover the `.claude/**/*.mjs` files. That coverage was moved to P1b by Owner decision, so it is not a defect here.
- **Size:** 458 added lines in 8 files (the tester's numstat) plus 2 lines in `settings.json`. That is **460 lines in 9 files**, under 500 lines and 15 files. Handoffs are not counted.
- No `console.log` and no secrets. The `package.json` diff changes only the `test` script, so there is no new dependency.

### Owner decisions to record in the PR body
- **Slim schema approved.** The Owner said "đồng ý, bỏ hết các field đó", then "tiếp tục". This is the "Plan approved" for amendment `06`.
- **Decision date is 2026-12-09.** The Owner confirmed it, which closes open question 1 in `06` and open question 3 in `01`.
- **Config replaced by hand.** The Owner replaced `.claude/project.config.json` by hand because it is protected by `deny`. `08` confirms with `cmp` that it is byte-identical to the coder's validated scratch file. I also checked that its content matches `06` §2 exactly.
- **`deny` entries belong to this PR.** `Edit(.claude/project.config.json)` (O1) and `Edit(**/.env*)` (O3) in `.claude/settings.json` are the Owner's changes.
- **Earlier decisions still stand:**
  - the P1a-1/2/3 split;
  - D3: `.claude/agent-kit/` is not in `protectedPaths` until the end of P1b, and test 1 asserts this;
  - the general-purpose coder (tooling) role.
- **Overage approval no longer needed.** The 514-line overage approval is moot, since the PR is now 460 lines.
- **Lint and typecheck of `.claude/**/*.mjs` moves to P1b.**
- **Label needed.** Use `needs-human-review` or `needs-human`, because a protected path changes.

### Check by check
- **AC9** (`config.mjs:127-131`):
  - The rule applies only when `checks` is an object that has `lintFile` or `typecheck` and the app has no `sources`. The error is at `apps[i].sources` with the text from the spec.
  - An app with only `lint` and `test`, with empty `checks`, or with no `checks` at all is accepted. The accepts test covers all three.
  - The format test checks it again on three-apps (`apps[1].sources`).
- **AC10:**
  - Every removed field falls through to the "is not a known key" rule at its level. The new test covers all 11 removed fields; the plan says "10" but lists 11.
  - On the old-shape config, `07` shows `loadConfig` returning `config: null` with 13 errors. That is a loud failure, so the P1b guard can fail closed.
- **AC5–AC8, AC11, AC12:**
  - Unknown keys are rejected at all 6 levels.
  - `securityPaths` must be non-empty and goes through the repo-path rule.
  - The `{file}` rule rejects `{file}` inside a word, and the hint now says "own argument".
  - The placeholder walk covers string values at every depth.
  - Every error goes through `err()`, so the `path: problem. Fix: hint` format holds and the root path is `$`.
- **Fixtures:**
  - python-single has 1 app at `"."`.
  - three-apps has Go, Python and npm, told apart by `exts[0]`. The worker app has no `docs` and no `lint`, and all 3 apps have `sources`.
  - Neither has `shoplab`, `@` or `#N`. Test 2 now asserts all of this, which fixes round-1 nit 1.
- **Round-1 nits:**
  - nit 1 (fixture shape not asserted): fixed.
  - nit 2 (import scan too narrow): fixed. The scan now covers both quote styles, side-effect `import '…'`, `import(` and `require(`.
  - nit 3 (`lintFile` hint): fixed.
  - nit 4 (`return err(...), false;`): fixed at lines 39-42, 50-54 and 69-72.
- **No weakened tests.** I compared the round-1 tests line by line with this round. Every removed assertion or row is for a removed field: `name`, `flow`, `maxFixAttempts`/`maxStopBlocks`, `reviews[].exts`, `extraAllow`, `taskSkills`, `extraChecks`, `escalation`, `tests.dirs`, `security.paths`. The remaining rows still assert an error at an exact JSON path. Several were added (sub-keys, `securityPaths`, AC9, the glued `{file}`).
- **No ShopLab names in `config.mjs`.** It imports only `node:fs` and `node:path`, and has no `shoplab`, `pnpm` or `apps/`. `config.test.mjs:193-200` asserts this.
- **Is any kept field still unnecessary?** No. Each one has a reader:
  - `$schema`: editor hints;
  - `baseBranch`: reviewer and open-pr;
  - `docs` and `apps[].docs`: agents, and the doctor existence check;
  - `limits`: reviewer;
  - `apps[].path` and `sources`: the P1b hooks;
  - `checks.*` and `fullCheck`: hooks, the doctor allow derivation and the tester;
  - `protectedPaths`: guard and doctor;
  - `reviews`: reviewer and planner;
  - `securityPaths`: planner risk flags.
- **Is any removed field needed by P1b–P3?** The current §7 text still uses some of them. Each one has a replacement in `06` §6, so none is needed once §6 is applied:
  - P1b `MAX_BLOCKS = limits.maxStopBlocks` → a kit constant;
  - P1b temp-file prefix `name` → a kit constant plus the project-dir hash;
  - P2 tester `apps[].tests` and `extraChecks` → the app `AGENTS.md` `## Tests` and Commands;
  - P2 planner `taskSkills[].flags` and `security` → `securityPaths` and `reviews`;
  - P2 security-reviewer `security.checklist` → `## Security` in the app `AGENTS.md`;
  - P3 `escalation.labels` → governance and `AGENTS.md`.
- **Repo paths exist.** `governance/scope-charter.md`, `apps/web/src/pages/CartPage*` and `OrdersPage*`, `apps/api/src/auth/`, `apps/api/test/`, `apps/web/e2e/`, and the `checkout-review` and `web-design-guidelines` skills all exist.

### Findings
- [nit] `docs/agent-kit-adoption-plan.md` §2 (line 34), §4 (lines 77-174), §6 (line 203), §7 (lines 243, 257-262, 276): the plan still describes the old shape, for example `MAX_BLOCKS = limits.maxStopBlocks`, prefix = `name`, `apps[].tests`, `taskSkills[].flags`, `security.checklist` and `escalation.labels`. The `06` §6 edits were not assigned to any role in this run. They are not a code defect, because the code matches `06`. But they must land before P1a-2 starts, in the `docs/agent-kit-plan` PR or in this one. Otherwise `project.config.schema.json` and doctor will be built from the stale spec, and the removed fields could come back.
- [nit] `.claude/agent-kit/config.test.mjs:20-25`: AC1 asks for "exactly the content in §2", but test 1 asserts only `errors: []` and `protectedPaths`. Exact content was proven only by the tester's manual `cmp`. This is acceptable now; P5 replaces it with a copied fixture, as noted in round 1.
- [nit] `.claude/agent-kit/config.mjs:66`: an `exts` entry of `"."` alone passes the dot rule. `sources.dirs` and `sources.exts` may also still be empty, so an app with `lintFile` and `exts: []` would never lint. `06` §5 already defers this to P1b. Consider requiring `exts` to be non-empty when AC9 applies.
- [nit] `.claude/agent-kit/config.mjs:130` (about 200 characters) and `config.test.mjs:118-128` (rows of 151-159 characters): these lines are long in a file other projects will copy. Readability only; nothing lints these files until P1b.

### Not verified
- **Mutation check.** I did not run it: the tester's attempt was denied by the permission system, and my role is read-only. Instead I traced the key rules by hand. Removing the AC9 rule fails both AC9 `rejected` rows and the format test. Adding a removed key back to an allowed list fails its AC10 row. Removing the "own argument" branch fails the `--path={file}` row.
- **Validator inside doctor and the guard.** Not tested yet: that is P1a-2 and P1b. The `$schema` target `./agent-kit/project.config.schema.json` does not exist until P1a-2.
- **API e2e and Playwright.** NOT RUN, with a valid reason: no app or user-journey change. checkout-review, the web-design guidelines and the migration rules do not apply.

### Before commit
- Run `git add` again on the 5 partly staged files. The index still holds the round-1 versions.
- Keep `docs/l5-setup-explained.md` out of the commit.
- The PR body needs the planner's ACs (`06`), the tester's evidence table (`08`) and the Owner decisions above.

Relevant files:
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/python-single.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/three-apps.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/settings.json
- /home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md
- /home/nhi/Documents/Projects/shoplab/shoplab/.ai/runs/agent-kit-p1a/06-planner.md
- /home/nhi/Documents/Projects/shoplab/shoplab/.ai/runs/agent-kit-p1a/08-tester.md

VERDICT: PASS
