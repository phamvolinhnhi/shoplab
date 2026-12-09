## Planner amendment: P1a-1 slim config schema (run folder `.ai/runs/agent-kit-p1a/`)

This amends P1a-1 in `01-planner.md` and leaves the rest of that plan as it was. The scope check is unchanged: this is `.claude/` tooling, and the Owner approved it interactively. Two things need the Owner's attention:

- **Date.** The decision is dated 2026-12-09, but the environment date is 2026-12-08. This is the same open question 3 as in `01`. The Owner should confirm the date before it goes into the PR body.
- **Handoff names.** I suggest saving this amendment as `06-planner.md`. The handoffs that follow would then be `07-coder-tooling.md`, `08-tester.md` and `09-reviewer.md`.

**Order of work (the config file is denied to the agent):**
1. The coder changes `config.mjs` and the two fixtures. It then puts the new ShopLab config in a scratch file whose path does not contain `.claude/project.config.json`, so the guard's substring match does not block it. It runs `validateConfig` on that file, and pastes the exact content and the output (`[]`) into its handoff.
2. **Owner (by hand):** replace `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json` with that content, either by pasting it or with `cp <scratch file> .claude/project.config.json` in the Owner's own terminal.
3. The tester updates the tests and runs the full set.
4. The reviewer reviews.

Between steps 1 and 3, `pnpm test` is expected to fail: the old tests and the old real config both use removed fields. The coder should not run the full suite or "fix" those failures.

---

### 1. Revised acceptance criteria for P1a-1

Status is against `01`. Where a number changed, the old number is in brackets.

- **AC1 (changed).** `.claude/project.config.json` has exactly the content in §2 below: the kept fields with their current values, and still no `.claude/agent-kit/` in `protectedPaths` (D3). `loadConfig(repoRoot)` returns `errors: []`.
- **AC2 (changed).** `fixtures/python-single.config.json` and `fixtures/three-apps.config.json` use the new shape and validate with `[]`.
  - python-single has 1 app at `path: "."`.
  - three-apps has 3 apps with different stacks: Go, Python and npm, told apart by `sources.exts`. At least one app has no `docs` and at least one has no `checks.lint`.
  - Neither has ShopLab names, `@` handles or `#N` issue numbers.
  - The test asserts all of these. This was reviewer nit 1.
- **AC3 (unchanged).** `loadConfig` never throws. It returns `config: null` with one error for a missing file or bad JSON, `config: null` for any validation error, and the parsed object with `[]` when valid.
- **AC4 (unchanged).** A `schemaVersion` that is missing, `"1"` or `2` gives an error that names the supported versions. `SUPPORTED_SCHEMA_VERSIONS = [1]`, with no version bump.
- **AC5 (changed).** Required and optional keys:
  - Required top-level keys are `schemaVersion`, `baseBranch`, `docs`, `limits`, `apps`, `fullCheck` and `protectedPaths`. Each missing one gives its own error.
  - Optional top-level keys are `$schema`, `reviews` and `securityPaths`. Removing all three still validates.
  - An unknown key gives an error that lists the allowed keys. This applies at 6 levels: top, `limits`, `apps[]`, `sources`, `checks` and `reviews[]`.
  - Required sub-keys: `limits` needs `maxFiles` and `maxLines`; `apps[]` needs `name` and `path`; `sources` needs `dirs` and `exts`; `reviews[]` needs `skill` and `paths`. `checks` has no required keys.
- **AC6 (changed).** Type rules:
  - `limits.maxFiles` and `limits.maxLines` are positive integers.
  - `apps` is a non-empty array.
  - A command (each `checks.*` and each `fullCheck[]` entry) is a non-empty array of non-empty strings, and `fullCheck` itself is non-empty.
  - `apps[].name` matches `^[a-z0-9][a-z0-9-]*$` and is unique.
  - `reviews[].verdict`, when present, matches `^[A-Z][A-Z_]*$`. This rule moved here from the old AC10.
  - `securityPaths`, when present, is a non-empty array of strings. To declare no security paths, leave the key out.
- **AC7 (changed).** The repo-path rule itself is unchanged. It now applies to 7 fields: `docs`, `apps[].path` (which also accepts `"."`), `apps[].docs`, `sources.dirs`, `protectedPaths`, `reviews[].paths` and `securityPaths`.
- **AC8 (changed).** `checks` keys are limited to `lintFile`, `lint`, `typecheck` and `test`, and all are optional.
  - `lintFile` must contain `{file}` as one whole array element.
  - `{file}` anywhere else is an error. That includes `fullCheck`, the other checks, and inside a word such as `--path={file}`.
  - The `lintFile` hint now says `{file}` must be its own argument (reviewer nit 3).
  - Every `sources.exts` entry starts with `.`. `reviews[].exts` no longer exists.
- **AC9 (new).** An app whose `checks` has `lintFile` or `typecheck` must have `sources`.
  - Otherwise there is an error at `apps[i].sources`, for example: `apps[0].sources: is required when checks.lintFile or checks.typecheck is set. Fix: add "sources": { "dirs": [...], "exts": [...] } so the hooks know which files belong to this app`.
  - An app with no `checks`, or with only `lint`/`test`, is valid without `sources`.
- **AC10 (new).** Every removed field is rejected as an unknown key, so an old-shape config fails loudly instead of being half-read. That covers:
  - top level: `name`, `extraAllow`, `taskSkills`, `security`, `escalation`, `flow`;
  - `limits.maxFixAttempts` and `limits.maxStopBlocks`;
  - `apps[].tests` and `apps[].extraChecks`;
  - `reviews[].exts`.
- **AC11 (unchanged, was AC9).** Any string value that matches `/<[^<>\s][^<>]*>/` gives an error with its JSON path, at any depth.
- **AC12 (unchanged, was AC11).** Every `validateConfig` error has the form `<jsonPath>: <problem>. Fix: <hint>`, and the root path is `$`.
- **AC13 (changed, was AC12).** `config.mjs` imports only `node:` built-ins and has no `shoplab`, `pnpm` or `apps/` in it. The import scan now catches (reviewer nit 2):
  - single- and double-quoted `from '…'`/`from "…"`;
  - side-effect `import '…'`;
  - any `import(` or `require(`.
  `package.json` has no new dependencies.
- **AC14 (unchanged, was AC13).** The `PROTECTED` entry for `.claude/project.config.json` and its 3 hooks test cases are already done, and nothing about them changes.
- **AC15 (unchanged, was AC14).** The root `test` script runs `.claude/agent-kit/*.test.mjs`. `pnpm lint`, `pnpm typecheck` and `pnpm test` pass.

**Removed versus `01`:**
- All of the old **AC10**: the `extraAllow` permission pattern, `taskSkills[].flags` values, and the `extraChecks` keys. `reviews[].verdict` was kept and moved to AC6.
- From the old AC5, AC6 and AC7: top-level `name` and its pattern, `flow.required`/`flow.runsDir`, the `limits.maxFixAttempts`/`maxStopBlocks` rules, and the path rules for `tests.dirs`, `security.paths` and `flow.runsDir`.
- From the old AC8: the `reviews[].exts` dot rule.

**Reviewer-checked item, not a test.** `config.mjs` no longer uses `return err(...), false;` (reviewer nit 4). Each such place becomes `{ err(...); return false; }` written as plain statements.

---

### 2. Coder (tooling): files and edits

Write scope: `.claude/agent-kit/config.mjs` and the two fixtures only. Do not touch `lib.mjs`, `package.json`, `settings.json` or the hooks.

**`/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.mjs`**
- Delete these constants: `ALLOW_RULE` and `FLAGS`.
- Delete these validation blocks: the top-level `name` check, `tests`, `extraChecks`, `extraAllow`, `taskSkills`, `security`, `escalation` and `flow`.
- Change:
  - `TOP_REQUIRED` = `['baseBranch','docs','limits','apps','fullCheck','protectedPaths']` (`schemaVersion` is still checked on its own);
  - `TOP_OPTIONAL` = `['schemaVersion','$schema','reviews','securityPaths']`;
  - `limits` keys = `['maxFiles','maxLines']`;
  - `apps[]` optional keys = `['docs','sources','checks']`;
  - `reviews[]` optional keys = `['verdict']`.
- Add `if (has(c,'securityPaths')) paths(c.securityPaths, 'securityPaths', true);`.
- Add the AC9 rule after the checks block: if `checks` is an object with `lintFile` or `typecheck` and `!('sources' in app)`, report an error at `apps[i].sources`.
- Change the `lintFile` hint to say `{file}` must be its own array element.
- Replace the three `return err(...), false;` lines (current lines 41, 51 and 67) with plain statements.
- Keep the header comment, `repoPathProblem`, the placeholder walk, `loadConfig` and the error format as they are.
- Expected size: about 150–160 lines, down from 195.

**`/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/python-single.config.json`** (about 11 lines):
```json
{
  "schemaVersion": 1, "baseBranch": "main",
  "docs": ["AGENTS.md"], "limits": { "maxFiles": 10, "maxLines": 400 },
  "apps": [{ "name": "app", "path": ".",
    "sources": { "dirs": ["src/", "tests/"], "exts": [".py"] },
    "checks": { "lintFile": ["ruff", "check", "{file}"], "typecheck": ["mypy", "src"], "test": ["pytest", "-q"] } }],
  "fullCheck": [["ruff", "check", "."], ["mypy", "src"], ["pytest", "-q"]],
  "protectedPaths": [".github/workflows", "governance/", ".claude/settings.json", ".claude/project.config.json",
                     ".claude/agent-kit/", "migrations/", ".env"],
  "reviews": [{ "skill": "booking-review", "verdict": "BOOKING", "paths": ["src/booking/"] }],
  "securityPaths": ["src/auth/"]
}
```

**`/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/three-apps.config.json`** (about 22 lines). Take the current file and change it as follows:
- Remove `name`, both `tests`, `extraChecks`, `extraAllow`, `taskSkills`, `security`, `escalation`, `flow`, `limits.maxFixAttempts`/`maxStopBlocks`, and `exts` on the `ui-review` entry.
- Add `"securityPaths": ["services/api/internal/auth/"]`.
- Keep the 3 apps as they are:
  - Go `services/api`: with `docs`, `lintFile`, `lint` and `test`;
  - Python `services/worker`: no `docs`, no `lint`;
  - npm `web`: `typecheck` with `sources`.

  All three keep `sources`, as AC9 requires. The "valid without `sources`" case is a test mutation, so the fixture stays realistic.

**ShopLab config content.** Produce this for the Owner, validated. Do not write it to the protected path:
```json
{
  "$schema": "./agent-kit/project.config.schema.json",
  "schemaVersion": 1,
  "baseBranch": "master",
  "docs": ["AGENTS.md", "governance/scope-charter.md"],
  "limits": { "maxFiles": 15, "maxLines": 500 },

  "apps": [
    {
      "name": "api", "path": "apps/api", "docs": ["apps/api/AGENTS.md"],
      "sources": { "dirs": ["src/", "test/"], "exts": [".ts"] },
      "checks": {
        "lintFile":  ["node_modules/.bin/eslint", "--no-warn-ignored", "{file}"],
        "lint":      ["pnpm", "--filter", "api", "lint"],
        "typecheck": ["pnpm", "--filter", "api", "typecheck"],
        "test":      ["pnpm", "--filter", "api", "test"]
      }
    },
    {
      "name": "web", "path": "apps/web", "docs": ["apps/web/AGENTS.md"],
      "sources": { "dirs": ["src/", "e2e/"], "exts": [".ts", ".tsx"] },
      "checks": {
        "lintFile":  ["node_modules/.bin/eslint", "--no-warn-ignored", "{file}"],
        "lint":      ["pnpm", "--filter", "web", "lint"],
        "typecheck": ["pnpm", "--filter", "web", "typecheck"],
        "test":      ["pnpm", "--filter", "web", "test"]
      }
    }
  ],
  "fullCheck": [["pnpm", "lint"], ["pnpm", "typecheck"], ["pnpm", "test"]],

  "protectedPaths": [".github/workflows", "governance/", ".claude/settings.json",
                     ".claude/project.config.json", "evidence/kpi/",
                     "apps/api/src/database/migrations/", ".env"],

  "reviews": [
    { "skill": "checkout-review", "verdict": "CHECKOUT",
      "paths": ["apps/api/src/cart/", "apps/api/src/orders/", "apps/web/src/pages/CartPage", "apps/web/src/pages/OrdersPage"] },
    { "skill": "web-design-guidelines", "paths": ["apps/web/src/"] }
  ],
  "securityPaths": ["apps/api/src/auth/", "apps/api/src/database/migrations/"]
}
```

**Handoff `07-coder-tooling.md`.** It should contain:
- the exact JSON above;
- the `validateConfig` output for it, for both fixtures, and for the current old-shape config, which should show AC10 unknown-key errors;
- `wc -l` for each changed file.

---

### 3. Tester changes

All in `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs`. `hooks.test.mjs` is unchanged.

- **Test 1 (AC1).** Unchanged: it still asserts `protectedPaths`. Leave the reviewer's P5 note as it is.
- **Test 2 (AC2).** Add these asserts:
  - `threeApps.apps.some((a) => !('docs' in a))`;
  - `threeApps.apps.some((a) => !a.checks || !('lint' in a.checks))`;
  - 3 distinct `sources.exts[0]` values across the apps;
  - `python.apps.length === 1 && python.apps[0].path === '.'`.
- **Test 5 (AC5).** Use the new required list and the new optional list (`$schema`, `reviews`, `securityPaths`).
- **Unknown-key test (AC5).** Cut it down to the 6 levels and drop the `withAll` setup. The top-level error must list `schemaVersion`, `$schema`, `securityPaths` and `protectedPaths`. The `limits` error must list `maxFiles, maxLines`.
- **New test (AC10).** A table of the 10 removed fields:
  - `name`, `extraAllow`, `taskSkills`, `security`, `escalation`, `flow`;
  - `limits.maxFixAttempts`, `limits.maxStopBlocks`;
  - `apps[0].tests`, `apps[0].extraChecks`;
  - `reviews[0].exts`.

  Each row adds the field to `structuredClone(python)` and asserts an error at `<path>: is not a known key`.
- **`rejected` table.**
  - Remove these rows: `maxFixAttempts`, `maxStopBlocks`, `name upper case`, both `flow.required` rows, `review ext without dot`, `extraAllow`, `taskSkills flag`, both `extraCheck` rows, and the `escalation` placeholder row.
  - Add these rows:
    - `limits.maxLines` missing;
    - `securityPaths` set to `[]`, error at `securityPaths`;
    - `securityPaths` set to `[1]`, error at `securityPaths[0]`;
    - AC9: delete `sources` while `lintFile` is present, error at `apps[0].sources`;
    - AC9: delete `sources` and `lintFile` so only `typecheck` remains, error at `apps[0].sources`;
    - AC8: `lintFile` = `["ruff", "--path={file}"]`, error at `apps[0].checks.lintFile` with a hint matching `/own argument/`;
    - AC11: placeholder `x-<skill>` in `reviews[0].skill`.
- **Accepts test.** Each of these must validate with `[]`:
  - `checks: {}` with `sources` deleted;
  - `checks: { lint, test }` with no `sources`;
  - an app with neither `checks` nor `sources`;
  - a command word `'a < b > c'`.
- **Repo-path test (AC7).** Use the 7 fields: drop `tests.dirs` and `flow.runsDir`, and use `securityPaths[0]` instead of `security.paths[0]`.
- **Format test (AC12).** Replace the `taskSkills[0].flags` mutation with `delete c.apps[1].sources`. Keep `errors.length >= 5`.
- **Import scan (AC13).**
  - Collect specifiers with `/\bfrom\s*['"]([^'"]+)['"]/g` and `/^\s*import\s*['"]([^'"]+)['"]/gm`, and assert that each one starts with `node:`.
  - Also assert `doesNotMatch(src, /\b(?:import|require)\s*\(/)`. This does not match the word "required".
- **Commands:**
  - `node --test .claude/agent-kit/config.test.mjs .claude/hooks/hooks.test.mjs`
  - then `pnpm lint`, `pnpm typecheck` and `pnpm test`
  - then `git diff --numstat master` and `wc -l` on the new files, to report the size.
- API e2e and Playwright: NOT RUN, because no app or user journey changed.
- **Precondition.** The Owner must have replaced the config (step 2) before this run. Otherwise test 1 fails with AC10 errors, which is the correct result, but it blocks the run.

---

### 4. Size

The P1a-1 files are still uncommitted against `master`, so final file sizes are the diff. Estimates:

| File | Lines |
|---|---|
| `config.mjs` | 150–160 |
| `config.test.mjs` | 170–185 |
| `project.config.json` | about 45 |
| `python-single.config.json` | about 11 |
| `three-apps.config.json` | about 22 |
| `lib.mjs`, `hooks.test.mjs`, `package.json` (already done) | +5 |

- **Total: about 400–430 lines in 9 files**, under the 500 / 15 limit. The approved 514-line overage is no longer needed.
- The test file is the risky part. If it goes past about 190 lines, group table rows rather than drop cases.
- **Size: M.** It is the same PR, so it needs Owner "Plan approved" for this amendment.

---

### 5. Risk flags

- **security-review: not required** by the project rule (no auth, admin, payment, user data or migration). The guard will fail closed on this validator in P1b, so the reviewer should confirm that AC10 makes an old-shape config fail, not pass silently.
- **needs-human-review / `needs-human`.** Use the label because a protected path (`.claude/project.config.json`) changes, and the Owner edits it by hand. The PR body records:
  - the Owner's hand edit;
  - this Owner decision (date to confirm);
  - the D3 deviation;
  - the O1 deny and the O3 `Edit(**/.env*)` deny that are already in `settings.json`.
- **checkout-review:** no.
- **Behaviour note, not a defect.** Without `reviews[].exts`, `web-design-guidelines` now matches every file under `apps/web/src/`, including `.ts` files such as `api/client.ts`. That means more review triggers. The Owner kept the value; narrowing it to `pages/` and `components/` later is an option.
- **Open point.** `sources.dirs` and `sources.exts` may still be empty, which is unchanged. Now that `sources` decides which files belong to an app, an empty `exts` would make `lintFile` never fire. Revisit this in P1b.

---

### 6. What changes in `/home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md`

**§2 principle 3.** Remove `taskSkills`. Projects now extend the kit through `reviews` (path prefix → skill + verdict) and `.claude/local/<role>.md`. Skill choice comes from skill `description`s.

**§4:**
- Replace both JSON blocks with the slim shape: ShopLab as in §2 above, but with `.claude/agent-kit/` in `protectedPaths` (the P1b end state), and python-single as above.
- Schema rules: delete the `extraChecks[].run` and `extraAllow` bullets. Add "an app with `checks.lintFile` or `checks.typecheck` needs `sources`".
- Add one line on the field criterion the Owner set: each field is read by a hook, doctor or an agent, and does not duplicate `AGENTS.md`, governance or a skill `description`.
- Note that v1 is the slim shape, with no bump because it is unreleased.

**§5.** The `settings.json` row becomes: `deny` and the derived `allow` are pasted from `doctor --print settings`; any extra `allow` entries are maintained by the Owner. `<app>/AGENTS.md` `## Tests` and Commands become **required, not "nên có"**, because they now replace `apps[].tests` and `extraChecks`.

**§6 doctor (P1a-2/P1a-3):**
- The skill-exists check covers only `reviews[].skill`.
- The allow check derives commands from `checks` (minus `lintFile`) and `fullCheck` only. It warns only about missing entries and never about extra ones, since the Owner's extras live in `settings.json`.
- `--print settings` prints only the derived part.
- Drop the D2 note about `security.checklist` anchors.
- Add `securityPaths` to the repo-path existence check, as a warning or an error (Owner to choose; error matches `docs`).
- The P1a-2 `project.config.schema.json` must mirror the slim shape, including AC9: an `if`/`then` on `apps.items` for `checks.lintFile` and for `checks.typecheck`, each requiring `sources`.

**§7 P1b:**
- `MAX_BLOCKS` becomes a fixed kit constant of 3, not `limits.maxStopBlocks`.
- The temp-file prefix becomes a kit-neutral constant plus the existing project-dir hash. Today `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/typecheck-on-stop.mjs:20` hard-codes `shoplab-typecheck-`, and line 37 diffs `apps/`. Both must come from config or kit constants.
- `lintTarget`/`changedApps` use `apps[].path` + `sources`, which are guaranteed when `lintFile` or `typecheck` is set.
- O4 adds `.claude/agent-kit/` to `protectedPaths`; that is still an Owner hand edit.

**§7 P2:**
- planner: risk flags come from `securityPaths` and `reviews` path matches, plus the areas in `AGENTS.md`/governance (instead of `security.areas` and `taskSkills[].flags`). Skills are chosen by their `description`.
- tester: only edit test files as defined in the app `AGENTS.md` `## Tests`, and run the extra checks listed in the app or root `AGENTS.md` Commands (instead of `apps[].tests` and `extraChecks`).
- security-reviewer: baseline plus the app `AGENTS.md` `## Security`, found through `apps[].docs` (instead of `security.checklist`). P2 still creates `## Security` in `apps/api/AGENTS.md`.
- reviewer: uses `baseBranch`, `limits` (only `maxFiles`/`maxLines`) and `reviews` by path prefix.
- The flow (`planner`/`tester`/`reviewer`, `.ai/runs/`) and the 3-attempt fix limit are fixed kit text in the agents and core rules.

**§7 P3.** `escalate` takes its labels from governance and `AGENTS.md` (`needs-human`, `needs-human-review`), not from `escalation.labels`. The trigger IDs still go in governance (Owner step). `open-pr` still uses `baseBranch`.

**§7 P4 and §9.** The template `project.config.json` and the `ADOPTING.md` example use the slim shape. Checklist step 4 says to paste `doctor --print settings` and then add any project-specific allows by hand. Step 5 makes `## Tests` and Commands in the app `AGENTS.md` mandatory.

**§11.** Add a "v3 → v3.1 (Owner, slim schema)" row that lists the removed fields and where each one lives now, using the Owner's table.

---

### Relevant files
- /home/nhi/Documents/Projects/shoplab/shoplab/.ai/runs/agent-kit-p1a/01-planner.md
- /home/nhi/Documents/Projects/shoplab/shoplab/.ai/runs/agent-kit-p1a/05-reviewer.md
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/python-single.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/three-apps.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json (Owner edits by hand)
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/typecheck-on-stop.mjs (lines 17, 20, 37: P1b follow-up)
- /home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md (§2, §4–§7, §9, §11)

### Open questions for the Owner
1. Confirm the decision date: 2026-12-09 in the decision versus 2026-12-08 in the environment.
2. Should `securityPaths` that do not exist be a doctor error or a warning (P1a-2)?
3. Should `docs` also list `governance/escalation-and-approval.md`, now that `escalation.labels` is gone? The labels currently live in `AGENTS.md` and `scope-charter.md`, which are already in `docs`, so I kept the current values as you instructed.
4. "Plan approved" for this amendment (size M).
