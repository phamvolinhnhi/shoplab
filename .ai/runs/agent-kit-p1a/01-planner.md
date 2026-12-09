## Planner: agent-kit P1a (run folder `.ai/runs/agent-kit-p1a/`)

Scope check: changes under `.claude/` and to the root `package.json` count as "CI/governance" tooling in `governance/scope-charter.md`. The Owner approved this interactively in `docs/agent-kit-decision.md`, so I am not escalating.

One thing to confirm: the decision file and plan v3 say the approval was given on 09/12/2026, but today's environment date is 2026-12-08. The Owner should confirm the date is right, because the audit trail relies on it.

**P1a does not fit in one PR.** Honest estimate for the whole phase: about 13 files and 1,000–1,100 lines. The breakdown is config.mjs about 180, doctor.mjs about 250, schema about 140, ShopLab config about 65, fixtures about 65–130, config tests about 130, doctor tests about 250. The limit is 15 files / 500 lines, so I propose three sub-PRs on the same branch line. Only P1a-1 is planned in detail below.

| Sub-PR | Content | Est. files / lines |
|---|---|---|
| **P1a-1** | `config.mjs` validator, `.claude/project.config.json`, fixtures python-single and three-apps, `config.test.mjs`, PROTECTED + hook test, root `test` script | 8 / about 390–470 |
| P1a-2 | `doctor.mjs` with the repo-content checks (see D2), `VERSION`, `project.config.schema.json`, `doctor.test.mjs`, `node .claude/agent-kit/doctor.mjs` added to the root `test` script | 5 / about 430 |
| P1a-3 | doctor sync checks (deny, allow/`--allowedTools`, CODEOWNERS) plus `--print settings\|allowed-tools\|codeowners`, more doctor tests | 2 / about 250 |

---

### Decisions requested

**D1 Size.** Split as above. In P1a-1, the ShopLab-shape fixture is the real `.claude/project.config.json`, so there is no 65-line duplicate. The two other shapes go in `.claude/agent-kit/fixtures/`. P5 copies the ShopLab config into the kit's `fixtures/` (after the public-repo scrub). The schema JSON moves to P1a-2. It only gives editor hints, so a `$schema` pointer to a file that is missing for one PR does no harm.

**D2 Doctor checks: now vs deferred.** "Now" means it must give no error on ShopLab when it lands.

| Plan §6 check | When | Notes |
|---|---|---|
| Config valid, `schemaVersion` supported | P1a-1 (validator), wired into doctor in P1a-2 | |
| Placeholder `<...>` in **config** | P1a-1 (validator) | |
| Placeholder in `AGENTS.md`, governance, workflows | **Deferred to P4** | Would give false errors today on legitimate text: `AGENTS.md` `<script>`, `<url>`, `<feature>.<role>.ts`; scope-charter `.ai/runs/<issue>/`; ai-agent.yml `"AI: <issue title>"`. P4 must define a distinct placeholder token for templates (e.g. `<TODO: ...>`). |
| `apps[].path`, `docs`, `apps[].docs` exist | P1a-2 | `security.checklist` anchors are not checked (`## Security` only arrives in P2). |
| Executables of `checks` found (warning) | P1a-2 | A cmd with `/` is resolved against `app.path`; otherwise it is looked up on `PATH`. `{file}` is ignored. |
| Skills in `taskSkills`/`reviews` exist in `.claude/skills/<name>/SKILL.md`; no clash with core names from `VERSION` | P1a-2 | Only skills **referenced in config** are checked. Scanning all of `.claude/skills/` would error today, because escalate, open-pr and the other core skills still live in the project until P5. ShopLab's referenced skills (add-api-endpoint, db-migration, add-page, bump-deps, checkout-review, web-design-guidelines) pass. |
| `deny` covers `protectedPaths` | P1a-3 | Needs Owner steps O1 and O3 first. |
| `deny` has `Bash(claude plugin:*)` | **Deferred to P5** | No plugin yet; P5 edits settings.json anyway. |
| Guard hook registered and points to `.claude/agent-kit/` | **Deferred to P1b** | The guard moves there in P1b. |
| `allow` and workflow `--allowedTools` contain the config commands (warning) | P1a-3 | Only `--allowedTools` strings that contain `Edit` are checked, so the read-only review job in ci.yml is skipped. `checks.lintFile` is excluded because hooks run it, not the agent. Each command maps to `Bash(<words joined>:*)`; `extraAllow` is used verbatim. The current ShopLab settings and ai-agent.yml already pass. |
| CODEOWNERS covers `protectedPaths` (warning) | P1a-3 | A `*` line covers everything, so ShopLab passes. |
| `AGENTS.md` has `## Core rules (agent-kit vX.Y)` / `## Project` | **Deferred to P4** | |
| Checksums in `VERSION` | **Deferred to P5** | Files in `.claude/agent-kit/` still change in P1a-2/3 and P1b; checksums would churn every PR. P1a-2 `VERSION` holds only `version: 0.1.0` and `coreSkills: escalate, open-pr, fix-bug, write-tests, systematic-debugging, verification-before-completion` as `key: value` lines; P5 adds checksum lines. |

The Done line in plan P1a ("each check has a failing fixture") applies only to the "now" rows. The deferred rows are not implemented at all, so they produce no output.

**D3 Protecting `.claude/agent-kit/`.** I found a sequencing conflict in plan v3. P1a says the Owner adds `Edit(.claude/agent-kit/**)` to deny before merge. But Claude Code `Edit(...)` deny also blocks the Write tool, so that deny would stop the agent from creating files there in P1a-2, P1a-3 and P1b. P1b explicitly moves guard and lib.mjs into that folder.

Decision: `.claude/agent-kit/` goes into PROTECTED, `deny` and ShopLab's `protectedPaths` at the end of **P1b** (Owner step of P1b), not in P1a. So in P1a-1 the ShopLab config's `protectedPaths` **leaves out `.claude/agent-kit/`**. Otherwise doctor's deny check (P1a-3) would error on ShopLab. Everything else in the config is as in plan §4. The python-single and three-apps fixtures keep `.claude/agent-kit/` as in the spec.

Until P1b, the interim protection is CODEOWNERS `*` on PRs. Risk: during P1a an agent could weaken `config.mjs`/`doctor.mjs` locally. That is acceptable because they only check things; they enforce nothing until P1b. **The Owner must confirm this deviation from plan §4/§7**, or else choose to reorder: P1b before P1a-3, then add the deny for both paths at P1a-3.

**D4 Implementer.** be-coder and fe-coder do not fit: their scope is `apps/api` and `apps/web`.
- **Implementer:** a general-purpose subagent called as "coder (tooling)". Handoff `02-coder-tooling.md`, which matches P2's future `NN-coder-<app>.md` naming. Its write scope is limited to `.claude/agent-kit/config.mjs`, `.claude/agent-kit/fixtures/*.json`, `.claude/project.config.json`, `.claude/hooks/lib.mjs` (PROTECTED line only) and `package.json` (`test` script only).
- **Tester:** owns `.claude/agent-kit/config.test.mjs` and the new cases in `.claude/hooks/hooks.test.mjs`. Negative cases are mutations inside the test file (`structuredClone` + change), not new fixture files. The tester also runs the full command set.
- **Reviewer** must be told the coder role is "tooling", not be-coder/fe-coder. `.ai/runs/README.md` does not list this role yet; P2 adds `coder`.

**D5 Owner (human-only) steps.**
- O1 (P1a-1, after the coder finishes and before merge): add `"Edit(.claude/project.config.json)"` to `deny` in `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/settings.json`. It must not be added before the coder runs, or it blocks creating the file.
- O2 (optional, any time): add `/.claude/project.config.json @<owner>` to `/home/nhi/Documents/Projects/shoplab/shoplab/.github/CODEOWNERS`. The `*` line already covers it.
- O3 (before P1a-3 merge): add `"Edit(**/.env*)"` to `deny`. I found a real gap: `.env` is only covered by `Read(...)` today. The Edit/Write tools can write `.env` (the guard only checks Bash), and plan §6 requires `Edit(...)` for every protected path.
- O4 (P1b): `Edit(.claude/agent-kit/**)` deny, add `.claude/agent-kit/` to config `protectedPaths` (the config is protected by then, so this is an Owner edit), plus the hook-path changes already planned for P1b.
- O5: "Plan approved" for this split and for the D3 deviation (size M).

---

## P1a-1 in detail

### 1. Goal
Add a dependency-free, tested validator for `.claude/project.config.json`, plus the ShopLab config and two more fixture shapes, and protect the config from shell writes right away.

### 2. Acceptance criteria
- **AC1** `.claude/project.config.json` exists and matches plan §4, except that `.claude/agent-kit/` is left out of `protectedPaths` (D3). `validateConfig` returns `[]` for it.
- **AC2** `.claude/agent-kit/fixtures/python-single.config.json` (plan §4 second block, verbatim, app `path: "."`) and `.claude/agent-kit/fixtures/three-apps.config.json` both validate with `[]`. The three-apps fixture uses three apps with different stacks and paths (for example `services/api` in Go, `services/worker` in Python, `web` with npm), a `reviews` entry with `exts`, and at least one app without `docs` and one without `checks.lint`. It contains no ShopLab names, handles, emails or issue numbers.
- **AC3** `loadConfig(projectDir, rel = '.claude/project.config.json')` never throws and returns `{ config, errors }`:
  - missing file: `config: null` and one error naming the file and how to fix it;
  - invalid JSON: `config: null` and one error;
  - any validation error: `config: null`, so P1b can fail closed;
  - valid: the parsed object and `[]`.
- **AC4** `schemaVersion` that is missing, not an integer (`"1"`) or unsupported (`2`) gives an error that names the supported versions (`SUPPORTED_SCHEMA_VERSIONS = [1]`).
- **AC5** Each missing required key gives its own error. Required top-level keys: `schemaVersion`, `name`, `baseBranch`, `docs`, `limits`, `apps`, `fullCheck`, `protectedPaths`, `flow`.
  - Optional top-level keys: `$schema`, `extraAllow`, `taskSkills`, `reviews`, `security`, `escalation`.
  - An unknown key gives an error listing the allowed keys. This applies at top level, in `limits`, `apps[]`, `sources`, `tests`, `checks`, `extraChecks[]`, `taskSkills[]`, `reviews[]`, `security`, `escalation`, `escalation.labels` and `flow`.
- **AC6** Type rules:
  - `limits.{maxFiles,maxLines,maxFixAttempts,maxStopBlocks}` are all required positive integers.
  - `apps` is a non-empty array.
  - A command (each `checks.*` and each `fullCheck[]` entry) is a non-empty array of non-empty strings.
  - `name` and `apps[].name` match `^[a-z0-9][a-z0-9-]*$`; `apps[].name` values are unique.
  - `flow.required` is a non-empty string array and `flow.runsDir` is a repo path.
- **AC7** Repo-path rule, applied to `docs`, `apps[].path`, `apps[].docs`, `sources.dirs`, `tests.dirs`, `protectedPaths`, `reviews[].paths`, `security.paths` and `flow.runsDir`: reject an empty string, an absolute path, a `..` segment, a backslash or glob characters `* ? [`. Accept `"."` for `apps[].path`.
- **AC8** `checks` keys are limited to `lintFile`, `lint`, `typecheck` and `test`, and each is optional. `lintFile` must contain the word `{file}`; `{file}` anywhere else gives an error. `exts` entries start with `.`.
- **AC9** Any string value that contains a placeholder `/<[^<>\s][^<>]*>/` gives an error with its JSON path.
- **AC10** Value rules:
  - `extraAllow[]` must match `^[A-Za-z]+\(.+\)$`.
  - `taskSkills[].flags[]` must be `security-review` or `needs-review-label`.
  - `reviews[].verdict`, when present, matches `^[A-Z][A-Z_]*$`.
  - `extraChecks[]` needs `name`, `run` and `when` (strings); `note` is optional.
- **AC11** Every error is a string of the form `<jsonPath>: <problem>. Fix: <hint>`, with paths such as `apps[1].checks.lintFile` or `limits.maxLines`.
- **AC12** `config.mjs` imports only `node:` built-ins, and its source has no `shoplab`, `pnpm` or `apps/`. `package.json` has no new dependencies.
- **AC13** `PROTECTED` in `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/lib.mjs` gains `'.claude/project.config.json'`; no other entry changes.
  - `blockedPath` blocks `cat a > .claude/project.config.json` and `sed -i s/a/b/ .claude/project.config.json`.
  - It allows `cat .claude/project.config.json`.
  - All existing hooks tests pass unchanged.
- **AC14** The root `test` script also runs `.claude/agent-kit/*.test.mjs` through the existing `node --test` call. `pnpm lint`, `pnpm typecheck` and `pnpm test` pass.

### 3. API plan: none
### 4. Web plan: none

### Tooling plan (coder, tooling)
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.mjs` (new, about 150–190 lines). Exports:
  - `SUPPORTED_SCHEMA_VERSIONS`
  - `validateConfig(value): string[]`
  - `loadConfig(projectDir, rel?): { config: object | null, errors: string[] }`
  - Small internal helpers: `isRepoPath`, `checkCommand`, `checkKeys(obj, path, required, optional)`, and a recursive placeholder walk.
  - Hand-written with no dependencies. Collect all errors; never stop at the first one. Add a short header comment saying why it exists (principle 5: no deps; the schema is only for editors).
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json` (new, about 60–65 lines). Plan §4 content minus `.claude/agent-kit/`. Keep `$schema: "./agent-kit/project.config.schema.json"`; the file lands in P1a-2.
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/python-single.config.json` (about 20 lines) and `.../fixtures/three-apps.config.json` (about 40–45 lines). Format them compactly, like plan §4.
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/lib.mjs`: add one line to `PROTECTED`, nothing else.
- `/home/nhi/Documents/Projects/shoplab/shoplab/package.json`: the `test` script becomes `... node --test 'scripts/*.test.mjs' '.claude/hooks/*.test.mjs' '.claude/agent-kit/*.test.mjs'`. Doctor is not run yet; that comes in P1a-2.
- Do not touch the hooks' runtime behaviour, settings.json, CODEOWNERS or the hooks README.

### 5. Test plan (tester)
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs` (`node:test`, about 110–150 lines). One test or table-driven case per AC:
  - AC1–2: the real config and the 2 fixtures are valid.
  - AC3: `loadConfig` on temp dirs from `fs.mkdtempSync(os.tmpdir())` for the missing, bad JSON, invalid and valid cases.
  - AC4–10: a table of mutations on `structuredClone(pythonFixture)`. Each mutation asserts at least one error containing the expected JSON path.
  - AC11: every error matches `/^[\w.$\[\]]+: .+\. Fix: .+/`.
  - AC12: read the `config.mjs` source and assert its imports are `node:` only and it has none of the forbidden words.
- `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/hooks.test.mjs`: add the AC13 blocked case to the `blocked` list and the allowed case to the "allows reads" list.
- Commands:
  - `node --test .claude/agent-kit/config.test.mjs .claude/hooks/hooks.test.mjs`
  - then `pnpm lint`, `pnpm typecheck`, `pnpm test`
- No API e2e or Playwright (no app or user-journey change). Vitest is unchanged but runs inside `pnpm test`.

### 6. Risk flags
- `security-review`: not required under the project rule (no auth, admin, payment, user data or migration). The reviewer must still check that the `PROTECTED` change only adds an entry and that the guard tests are not weakened.
- `needs-human-review`: no migration, so not by that rule. The PR needs Owner step O1 anyway.
- `checkout-review`: no.
- The D3 deviation from plan §4 (the ShopLab config leaves out `.claude/agent-kit/` until P1b) needs Owner confirmation.

### 7. Size
- **P1a-1: M**, 8 files, about 390–470 lines (handoffs excluded). The margin to 500 is small; if `config.mjs` grows past about 200 lines, the coder should trim comments or helpers rather than drop rules.
- P1a-2: M, about 430 lines. P1a-3: S/M, about 250 lines.
- Each needs Owner "Plan approved" (O5).

## Outline for P1a-2 and P1a-3 (planned in detail later)
- **Doctor CLI:** `node .claude/agent-kit/doctor.mjs [--print settings|allowed-tools|codeowners] [--root <dir>]`. `--root` lets tests point doctor at temp repos built from the fixtures.
  - Output is one line per finding: `ERROR|WARN <file>: <problem>. Fix: <hint>`.
  - Exit code is 1 if there is any error, otherwise 0. Warnings never fail.
- **Deny matching (P1a-3):** a protected path `p` (trailing `/` stripped) is covered by `Edit(X)` when X, with any leading `**/` removed, is `p`, `p*` or `p/**`. For paths whose basename starts with `.env`, a `Read(...)` match of the same form is also required.
  - With today's `settings.json`, ShopLab passes for all entries except `.env` Edit (O3) and the config (O1).
  - `--print settings` emits the canonical form: `/**` for paths ending in `/` or existing directories, the exact path for existing files, `**/<p>*` otherwise.

## Files referenced
- /home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md (§4, §6, §7 P1a/P1b, §8)
- /home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-decision.md
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/lib.mjs (PROTECTED at lines 34–41)
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/hooks.test.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/settings.json (deny at lines 37–60; no `Edit` for `.env`)
- /home/nhi/Documents/Projects/shoplab/shoplab/.github/CODEOWNERS
- /home/nhi/Documents/Projects/shoplab/shoplab/.github/workflows/ai-agent.yml (line 77 `--allowedTools`; line 70 `<issue title>`)
- /home/nhi/Documents/Projects/shoplab/shoplab/.github/workflows/ci.yml (line 115, read-only `--allowedTools`)
- /home/nhi/Documents/Projects/shoplab/shoplab/package.json (line 10 `test` script)
- /home/nhi/Documents/Projects/shoplab/shoplab/.ai/runs/README.md (no tooling-coder role yet)

## Open questions for the Owner
1. Confirm the D3 deviation (`.claude/agent-kit/` protected only from P1b), or choose the alternative: reorder P1b before P1a-3 and add the deny for both paths at P1a-3.
2. Confirm the handoff name `02-coder-tooling.md` for a general-purpose implementer.
3. Confirm the approval date (09/12/2026 in the docs vs today 2026-12-08).
4. Accept that `fixtures/` and `*.test.mjs` live in `.claude/agent-kit/` for now. P5 must keep them out of `project-files/` when copying.
