## Planner: agent-kit P1a-2, doctor content checks, schema and VERSION (run folder `.ai/runs/agent-kit-p1a/`, save as `10-planner.md`)

**Scope check.** This PR changes only `.claude/agent-kit/`, the root `package.json` `test` script and Markdown under `docs/`. It is kit tooling, which the Owner approved interactively in `docs/agent-kit-decision.md` and plan v3.1 §7. Nothing changes under `apps/`, so the diff-size limit does not bind. The estimated size is in §7 below. No escalation is needed.

**Goal.** Add a dependency-free `node .claude/agent-kit/doctor.mjs` that checks the repo content against `.claude/project.config.json`, plus `project.config.schema.json` and `VERSION`, all tested. The doctor runs in `pnpm test` and reports no errors on ShopLab.

---

### 1. Decisions

**D1. Which §6 rows P1a-2 implements**

| §6 row | P1a-2 | Level |
|---|---|---|
| Config matches the schema; `schemaVersion` is supported (includes placeholders in the config) | yes: `loadConfig` output becomes doctor findings | error |
| `apps[].path`, `docs`, `apps[].docs`, `securityPaths` exist | yes | error. `securityPaths` is an error because §6 v3.1 puts it in this row, which closes open question 2 of `06` |
| `checks` executables can be found | yes | warning |
| `reviews[].skill` exists; no clash with a core skill name | yes, with the rule in D4 | error |
| `VERSION` is readable (`version` and `coreSkills`) | yes. This is a prerequisite of the row above, so the clash check never runs silently against an empty list | error |
| `deny` covers `protectedPaths`; `Bash(claude plugin:*)` | P1a-3 (`claude plugin` deny: P5) | – |
| Guard hook registered and pointing at `.claude/agent-kit/` | P1b (the guard moves there in P1b) | – |
| `allow` / `--allowedTools`; CODEOWNERS; `--print` | P1a-3 | – |
| Placeholders in `AGENTS.md`, governance, workflows | P4 | – |
| `AGENTS.md` has `## Core rules (agent-kit vX.Y)` / `## Project` | **Deferred to P4.** Today the file has neither heading, so the check would warn on every run until P4 writes them. P4 also fixes the version that X.Y must match | – |
| Checksums in `VERSION` | deferred to P5 (see D2) | – |

**Message format.** Every finding is `<where>: <problem>. Fix: <hint>`, the same as `config.mjs`:
- **Config findings:** `<where>` is `.claude/project.config.json <jsonPath>`. Example: `.claude/project.config.json apps[0].path: "services/api" is not a directory. Fix: ...`.
  - `loadConfig` errors that already begin with `.claude/project.config.json: ` (missing file, bad JSON) pass through unchanged.
  - Every other validator error gets the prefix `.claude/project.config.json ` + error. The root error stays `$`.
- **VERSION findings:** `.claude/agent-kit/VERSION` or `.claude/agent-kit/VERSION <key>`.

**Exact messages** (the tests assert these strings, with `<…>` replaced by the actual value):
- docs / apps docs: `<where> docs[i]: "<p>" is not a file. Fix: create it or remove it from the list`
- app path: `<where> apps[i].path: "<p>" is not a directory. Fix: point path at the app folder, relative to the repo root`
- securityPaths: `<where> securityPaths[i]: "<p>" matches no file or folder. Fix: correct the prefix or remove it`
- exe, bare name: `<where> apps[i].checks.<k>[0]: "<cmd>" was not found on PATH. Fix: install it (this is expected before dependencies are installed)`
- exe, path: `<where> apps[i].checks.<k>[0]: "<cmd>" is not an executable file in "<app.path>". Fix: install dependencies or correct the path (it is relative to the app path)`. For `fullCheck[i][0]`, use "in the repo root".
- skill missing: `<where> reviews[i].skill: ".claude/skills/<s>/SKILL.md" does not exist. Fix: create the skill or correct the name`
- core clash: `<where> reviews[i].skill: "<s>" is a core agent-kit skill. Fix: point reviews at a project review skill with its own name`
- VERSION missing: `.claude/agent-kit/VERSION: file not found. Fix: copy VERSION from the agent-kit release you use; do not edit it`
- VERSION field problems: missing key, unknown key, or a `version` that is not `X.Y.Z`. Example: `.claude/agent-kit/VERSION version: "1.0" is not a version like 1.2.3. Fix: copy VERSION again from the kit release; do not edit it`

**Short-circuit rules.**
- If the config is invalid (`config === null`), report only the config errors and the VERSION findings. All config-dependent checks are skipped.
- If an app's `path` is missing, skip the path-style executable checks for that app, so one root cause does not produce many findings. Bare-name checks still run.

**Output, exit codes and CLI.**
- Each finding is one stdout line, `error: <msg>` or `warning: <msg>`. Errors come first, then warnings, each group in check order.
- The last line is always `agent-kit doctor: <E> errors, <W> warnings`.
- Exit codes: 1 if there is at least one error; 0 if there are only warnings or nothing; 2 for bad usage (an unknown argument, with usage printed to stderr).
- P1a-2 accepts only `--project <dir>`. P1a-3 adds `--print`.
- If the doctor itself hits an unexpected exception, the top-level catch prints `error: doctor: internal error (<message>). Fix: report this to the agent-kit maintainers` and exits 1. It never prints a stack trace.

**D2. VERSION format, and why checksums wait**

`/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/VERSION`:
```
# agent-kit files in this folder are copied from a kit release. Do not edit; copy again to upgrade.
version: 0.1.0
coreSkills: escalate, open-pr, fix-bug, write-tests, systematic-debugging, verification-before-completion
```

Parse rules:
- `key: value` lines; `#` comments and blank lines are ignored.
- Required keys are `version` (`^\d+\.\d+\.\d+$`) and `coreSkills` (comma list, non-empty, each name matching the skill-name rule).
- Unknown keys are an error. The kit ships `VERSION` and `doctor` together, so a newer `VERSION` always comes with a doctor that knows its keys.
- `0.1.0` means "not released". P5 sets `1.0.0`.

Checksums are **deferred to P5**:
1. P1a-3, P1b and P2–P3 all still change files in `.claude/agent-kit/`, so every PR would have to update them.
2. A checksum written inside the repo being protected seals itself. Any `--write-checksums` that an agent can run here would also re-bless a file it had edited. A checksum only means something when the kit repo generates it at release time from `project-files/` (P5), and the project copies it unchanged.
3. Until then, protection against in-place edits comes from CODEOWNERS `*`, and from O4 (deny on `.claude/agent-kit/**`) at the end of P1b.

When P5 adds the checksums, they will be new keys, e.g. a `sha256: <file> <hash>` line per file, read by the doctor of that release.

**D3. How the doctor decides an executable was "found"**

For each `apps[i].checks.<k>` (all four keys, including `lintFile`) and each `fullCheck[i]`, it takes `cmd = command[0]` and never runs anything.
- **`cmd` contains `/`:** resolve it against `path.join(projectDir, app.path)`. For `fullCheck`, resolve it against `projectDir`. It is found when `fs.statSync` says it is a file and `fs.accessSync(p, X_OK)` passes (on win32, only the isFile test).
- **Bare name:** split `pathEnv` on `path.delimiter`, dropping empty entries so the cwd is never searched implicitly. It is found if any `dir/cmd` passes the same test. On win32 it also tries each `PATHEXT` extension. That branch is untested and documented as best-effort.
- `pathEnv` defaults to `process.env.PATH`, and `runDoctor` takes it as an option so the tests do not depend on the machine.
- A command that is not found is **always a warning**, one per location.

**D4. Skill rules: one that holds today and stays useful after P5**

- **Error 1:** each `reviews[i].skill` must have `.claude/skills/<skill>/SKILL.md`.
- **Error 2:** each `reviews[i].skill` must not be in `VERSION` `coreSkills`. A review skill is project-owned: it carries the project's verdict. A `reviews` entry that names a core skill is always a mistake, before and after P5.
- **Not checked in P1a-2:** the full scan, "no directory in `.claude/skills/` is named like a core skill".
  - Before P5, the project copies are the core skills, so a clash cannot happen yet.
  - After P5, P0-Q5 shows the project copy silently shadows the plugin's skill.
  - So **P5** adds the full scan as an error, gated on the plugin being enabled (`enabledPlugins` in `settings.json`). P5 confirms the exact key format, which §10 lists as not yet known.
  - The test pins down today's behaviour: an unreferenced `.claude/skills/escalate/` produces no finding.
- **ShopLab today:** `checkout-review` and `web-design-guidelines` both exist and are not core skills, so there is no error.

**D5. `project.config.schema.json`**

- **Location:** `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/project.config.schema.json`. The config's `"$schema": "./agent-kit/project.config.schema.json"` is resolved relative to `.claude/project.config.json`, so it points at this file. A test asserts this.
- **Draft:** **draft-07** (`"$schema": "http://json-schema.org/draft-07/schema#"`). It has the widest editor support, and everything needed is in draft-07: `if`/`then`, `contains`, `additionalProperties`, `pattern`, `enum`, `definitions`.
- **Unknown keys:** `additionalProperties: false` at the same 6 levels where `config.mjs` rejects unknown keys: top, `limits`, `apps[]`, `sources`, `checks`, `reviews[]`.
- **Required keys:**
  - top: `schemaVersion`, `baseBranch`, `docs`, `limits`, `apps`, `fullCheck`, `protectedPaths`;
  - `limits`: `maxFiles`, `maxLines`;
  - `apps[]`: `name`, `path`;
  - `sources`: `dirs`, `exts`;
  - `reviews[]`: `skill`, `paths`.
- **Values:**
  - `schemaVersion`: `enum: [1]`;
  - `limits.*`: integer, `minimum: 1`;
  - `apps`, `fullCheck`, `docs`, `protectedPaths`, `securityPaths`, `reviews[].paths`: `minItems: 1`;
  - command: array, `minItems: 1`, items are strings with `minLength: 1`;
  - `checks.lintFile`: a command that also has `contains: { "const": "{file}" }`;
  - `sources.exts`: `minItems: 1`, items match `^\..+`;
  - app `name`: the same pattern as `NAME`;
  - `verdict`: the same pattern as `VERDICT`.
- **Paths:**
  - A `definitions.repoPath` pattern rejects a leading `/`, `X:`, `\`, a `..` segment and `* ? [`, plus `not: { const: "." }`.
  - `definitions.appPath` is the same pattern but allows `"."`.
- **The `sources` rule:** `apps.items.allOf` has two `if`/`then` blocks:
  - `{ if: { required: ["checks"], properties: { checks: { required: ["lintFile"] } } }, then: { required: ["sources"] } }`
  - the same block for `typecheck`.
- **Placeholders:** not expressed in the schema (editor hints only; `config.mjs` remains the authority). The schema's top-level `description` says so.
- **Neutral wording:** descriptions and examples use neutral names (`services/api`, `src/`), never `apps/` or `pnpm`.

**Drift guard without a validator dependency.** This is a small refactor of `config.mjs`:
- Export `KEYS`: `{ top: { required: TOP_REQUIRED, optional: TOP_OPTIONAL }, limits, app, sources, checks, review }`, each `{ required, optional }`. Also export `PATTERNS = { name: NAME, verdict: VERDICT }`.
- `validateConfig` uses `KEYS` instead of its inline arrays. Behaviour is unchanged, and the existing `config.test.mjs` must still pass as it is.
- New schema tests (in `config.test.mjs`, which owns the config contract) compare, at each of the 6 levels:
  - `Object.keys(node.properties)` against `required ∪ optional`;
  - `node.required` against `required`. The one documented exception: the schema's top level also requires `schemaVersion`, which `config.mjs` checks on its own for its custom message.
  - `additionalProperties === false`.
- They also check:
  - `schemaVersion.enum` deep-equals `SUPPORTED_SCHEMA_VERSIONS`;
  - the name and verdict patterns equal `PATTERNS.*.source`;
  - both AC9 `if`/`then` blocks are present;
  - every `$ref` resolves to a key in `definitions`.

**D6. Portability rules for the doctor**

- **Imports:** only `node:*` built-ins and `./config.mjs`.
- **Project directory:** taken from `--project <dir>` if given. Otherwise `path.resolve(here, '../..')`, derived from the doctor's own location, which §3 fixes as `<repo>/.claude/agent-kit/doctor.mjs`. The cwd is not used: running it from a subfolder would give false "missing" errors. `CLAUDE_PROJECT_DIR` is not used either: the doctor runs outside Claude (in `pnpm test` and CI).
- **Export:** `runDoctor(projectDir, { pathEnv } = {}) → { errors: string[], warnings: string[] }` and `readVersion(projectDir) → { version, coreSkills, errors }`. The CLI wrapper only formats and sets the exit code.
- **Never throws:** every filesystem probe goes through small helpers that return `null` or `false` on any error. A missing or non-directory `projectDir`, a config that is a directory, or a missing `.claude/` all become findings.
- **Neutral text:** no `shoplab`, `pnpm` or `apps/` anywhere in `doctor.mjs`, `project.config.schema.json` or `VERSION`. The case-insensitive scan is the same one as `config.test.mjs` AC13.

**D7. Tests: temp-dir handling.** See the tester brief.

**D8. Root `test` script and warnings on ShopLab**

- **The change:** `"test": "pnpm -r test && node --test 'scripts/*.test.mjs' '.claude/hooks/*.test.mjs' '.claude/agent-kit/*.test.mjs' && node .claude/agent-kit/doctor.mjs"`. `doctor.test.mjs` is already covered by the existing `*.test.mjs` glob.
- **Warnings on ShopLab today:**
  - I checked that `apps/api/node_modules/.bin/eslint` and `apps/web/node_modules/.bin/eslint` both exist, and `pnpm` is on PATH wherever `pnpm test` runs. So the expected output is `0 errors, 0 warnings`.
  - Before `pnpm install`, the doctor would warn about the two eslint paths. `pnpm test` cannot run at that point anyway.
  - In CI, `ci.yml` runs `pnpm install --frozen-lockfile` before `pnpm test`, so CI prints no warnings. Even if it did, warnings exit 0, which is acceptable.

**D9. Protected paths: no Owner edit is needed**

- Every file this PR writes is unprotected: `.claude/agent-kit/*` (D3: not protected until the end of P1b), `package.json` and `docs/*.md`.
- `.claude/project.config.json` is read, never written. The tests write their own `.claude/project.config.json` only inside temp dirs, using Node `fs`. The guard only checks Bash commands, so this is allowed.
- **Coder caution:** do not use a Bash `cp`/`tee`/`>` whose target contains `.claude/project.config.json` (even under a temp dir), because the guard's substring match will block it. Write such files from Node.
- No `needs-human-review` label is needed, since no protected path changes. CODEOWNERS `*` still applies.

---

### 2. Acceptance criteria

- **AC1. Rows and messages.** Running the doctor on a temp repo produces exactly the implemented D1 rows, with the levels and exact messages in D1:
  - config validity, including placeholders and `schemaVersion`;
  - path existence for `apps[].path`, `docs`, `apps[].docs` and `securityPaths`;
  - executables (warning);
  - review-skill existence and the core-name clash;
  - `VERSION` validity.
- **AC2. Output and exit codes.** Each finding is one line of the form `^(error|warning): \S+( [\w.$[\]]+)?: .+\. Fix: .+$`. The last line is `agent-kit doctor: <E> errors, <W> warnings`. The CLI exits 1 when there is any error, 0 when there are only warnings or nothing, and 2 for an unknown argument.
- **AC3. Short-circuit.** An invalid config produces only config errors, plus VERSION findings if there are any. A missing `apps[i].path` produces one path error and no path-style executable warnings for that app.
- **AC4. Never throws.** `runDoctor` does not throw for: a nonexistent dir, an empty dir, a config path that is a directory, bad JSON, or a missing `VERSION`. Each case returns at least one error.
- **AC5. Executable lookup.** Nothing is executed.
  - A bare name is found only via the given `pathEnv`.
  - A `/` path is resolved against `app.path`: the same file at the repo root does not count. For `fullCheck`, it is resolved against the repo root.
  - A file without the execute bit gives a warning.
- **AC6. Skills.** A missing `reviews[].skill` and a `reviews[].skill` named like a core skill are both errors. A project skill directory named like a core skill that `reviews` does not reference gives no finding (the full scan is deferred to P5, gated on the plugin).
- **AC7. VERSION.** The file exists with `version: 0.1.0` and `coreSkills` exactly equal to the 6 names in §3, in that order. `readVersion` returns an error when the file is missing, when `version` is not `X.Y.Z`, when `coreSkills` is missing or empty, and for an unknown key.
- **AC8. Real repo.** `runDoctor(repoRoot).errors` equals `[]`, and `pnpm test` runs the doctor CLI as its last step.
- **AC9. Fixtures.** The ShopLab config (read from the real file), python-single and three-apps each go into a temp repo generated from the config, and each gives `{ errors: [], warnings: [] }`. This is AC2 of the plan.
- **AC10. Schema.**
  - The file exists at the path the `$schema` value resolves to. It is draft-07.
  - Its keys, required lists and `additionalProperties: false` match `KEYS` at all 6 levels.
  - `schemaVersion.enum` equals `SUPPORTED_SCHEMA_VERSIONS`; the name and verdict patterns equal `PATTERNS`.
  - Both `sources` `if`/`then` rules are present, and every `$ref` resolves.
- **AC11. No behaviour change in `config.mjs`.** It now exports `KEYS` and `PATTERNS`, and all existing `config.test.mjs` tests pass unchanged.
- **AC12. Neutral and dependency-free.** `doctor.mjs` imports only `node:*` and `./config.mjs`, with no `import(` or `require(`. Neither `doctor.mjs`, the schema nor `VERSION` matches `/shoplab|pnpm|apps\//i`. `package.json` has no new dependency.
- **AC13. Full suite.** `pnpm lint`, `pnpm typecheck` and `pnpm test` pass.

### 3. Files and estimated lines

| File | Change | Est. lines |
|---|---|---|
| `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.mjs` | new | 150–180 |
| `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/project.config.schema.json` | new | 90–120 |
| `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/VERSION` | new | 3 |
| `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/doctor.test.mjs` | new (tester) | 200–240 |
| `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.mjs` | export `KEYS`/`PATTERNS`, use them | +10 / −5 |
| `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs` | schema drift tests (tester) | +30–40 |
| `/home/nhi/Documents/Projects/shoplab/shoplab/package.json` | `test` script | +1 / −1 |
| `/home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md` | mark P1a-2 done; record the deferrals (checksum and full skill scan → P5, heading check → P4); not counted | ~6 |

**Total: about 490–600 lines in 7 counted files.** It is not bound by the limit (no `apps/`); the reviewer only notes the size. New lines should stay at or under 120 characters, which addresses the long-line nit from `09`.

### 4. Coder (tooling) brief

The implementer is the orchestrator or a general-purpose agent (be-coder and fe-coder only cover the apps). Handoff: `11-coder-tooling.md`.

**Write scope:** `doctor.mjs`, `project.config.schema.json`, `VERSION`, `config.mjs` (the export refactor only) and `package.json` (the `test` script only). Do not touch the hooks, `lib.mjs`, `settings.json` or `.claude/project.config.json`.

Steps:
1. **`config.mjs`:** add `export const KEYS` and `export const PATTERNS`. Replace the inline key arrays in `checkKeys` calls with `KEYS.*`. Keep messages and order as they are. Run `node --test .claude/agent-kit/config.test.mjs`; it must pass unchanged.
2. **`VERSION`:** exactly the 3 lines in D2.
3. **`doctor.mjs`:** a short header comment saying why it exists (no stack assumptions; P1a-3 adds the sync checks).
   - Exports: `runDoctor` and `readVersion`.
   - Helpers: `isFile`, `isDir`, `prefixExists` and `isExecutable`, each wrapped in try/catch.
   - `prefixExists(prefix)`: a prefix ending in `/` must be a directory. Otherwise the exact path exists, or some entry in its parent directory starts with its basename. This is how `apps/web/src/pages/CartPage` matches `CartPage.tsx`.
   - The CLI block runs only when the file is executed directly (`process.argv[1]` resolves to this file). It parses `--project`, prints as in D1 and sets `process.exitCode`.
4. **Schema:** as in D5.
5. **`package.json`:** append `&& node .claude/agent-kit/doctor.mjs` to `test`.

To verify:
- `node .claude/agent-kit/doctor.mjs` → `agent-kit doctor: 0 errors, 0 warnings`, exit 0;
- `node .claude/agent-kit/doctor.mjs --project /nonexistent` → exit 1;
- `node .claude/agent-kit/doctor.mjs --bogus` → exit 2;
- `node --test .claude/agent-kit/config.test.mjs`.

Paste these outputs and `wc -l` for each file into the handoff. Do not write `doctor.test.mjs`; the tester owns it.

### 5. Tester brief (handoff `12-tester.md`)

**Owns:** `doctor.test.mjs` and the schema tests appended to `config.test.mjs`.

**Helpers:**
- **`makeRepo(config, { skip } = {})`.** It creates `fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-doctor-'))` and records the dir for cleanup. It writes the following, all with Node `fs`, never shell:
  - `.claude/project.config.json`;
  - a copy of the real `VERSION`;
  - every `docs`/`apps[].docs` file;
  - every `apps[].path` dir;
  - each `securityPaths` entry: a dir if it ends in `/`, otherwise the parent dir plus a file `<basename>.md`;
  - `.claude/skills/<s>/SKILL.md` for each `reviews` skill;
  - each `/`-style command as a `0o755` file under the app path (or the root, for `fullCheck`);
  - each bare command as a `0o755` file in `<tmp>/bin`.

  It returns `{ dir, pathEnv: <tmp>/bin }`. `skip` leaves out one item, which is how the "wrong" repos are built.
- **Cleanup:** one `after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })))`.

**Cases:**
- **AC9:** the three configs through `makeRepo` → both lists empty. ShopLab uses the real config, read via `loadConfig(repoRoot).config`.
- **AC1, one wrong repo per check, asserting the exact string from D1:**
  - an unknown key → `.claude/project.config.json bogus: is not a known key…`;
  - missing config → `.claude/project.config.json: file not found…`;
  - bad JSON;
  - `schemaVersion: 2`;
  - a placeholder;
  - each of `apps[0].path` (missing, and present as a file), `docs[0]`, `apps[0].docs[0]` and `securityPaths[0]` missing;
  - a non-slash `securityPaths` prefix that matches a file name → no finding;
  - the review skill missing;
  - a review skill set to `escalate`, with its SKILL.md present;
  - `VERSION` missing, with a bad `version`, without `coreSkills`, and with an unknown key.
- **AC5:**
  - a bare command not in `pathEnv` → warning, no error;
  - a path command present only at the repo root and not under `app.path` → warning;
  - a path command without the execute bit → warning;
  - a `fullCheck` path command resolved from the root → no finding.
- **AC6:** an unreferenced `.claude/skills/escalate/SKILL.md` → no finding.
- **AC3:** an invalid config → every finding starts with `.claude/project.config.json`; a missing app path → exactly 1 finding for that app.
- **AC4:** `runDoctor` on `/nonexistent…`, an empty temp dir, and a temp dir where `.claude/project.config.json` is a directory → it does not throw and returns at least one error.
- **AC2:** `spawnSync(process.execPath, [doctorPath, '--project', dir])` on:
  - an error repo → status 1;
  - a warnings-only repo → status 0;
  - a clean repo → status 0;
  - `--bogus` → status 2.

  Each output line must match the AC2 regex, and the last line must match the summary.
- **AC7:** `readVersion(repoRoot)` gives `0.1.0` and the 6 names in order.
- **AC8:** `runDoctor(repoRoot).errors` deep-equals `[]`.
- **AC10:** see D5. **AC12:** the same import and name scan as `config.test.mjs` AC13, applied to `doctor.mjs` (allowing `./config.mjs`), the schema and `VERSION`.

**Commands:**
- `node --test .claude/agent-kit/doctor.test.mjs .claude/agent-kit/config.test.mjs`
- then `pnpm lint`, `pnpm typecheck` and `pnpm test`, then `git diff --numstat master` for the size.

API e2e and Playwright: NOT RUN, because no app or user journey changed.

### 6. Risk flags

- **security-review: not required.** There is no auth, admin, payment, user-data or migration change. The doctor only reads files and never runs the configured commands.
- **The reviewer should confirm that:**
  - the doctor never runs a command: no `child_process` in `doctor.mjs`;
  - no new file is protected or needs to be;
  - the `config.mjs` refactor does not change behaviour.
- **needs-human-review:** no; no protected path changes and there is no migration.
- **checkout-review:** no.

### 7. Size

**M.** About 490–600 lines in 7 counted files (plus a few lines in `docs/`). It is not bound by the 15-file / 500-line limit because nothing under `apps/` changes. If `doctor.test.mjs` grows past about 240 lines, combine the cases into tables rather than drop any. The fallback is to move the schema drift tests into this PR's follow-up (P1a-3).

### 8. Open questions for the Owner

1. **"Plan approved"** for this P1a-2 plan (size M), if the earlier interactive approval does not already cover it.
2. **Rules to confirm:**
   - D4: the full `.claude/skills/` core-name scan moves to P5, gated on the plugin being enabled. P1a-2 checks only `reviews[].skill`.
   - D2: checksums move to P5 and are generated at kit release time, with no `--write-checksums` in the repo.
3. **Heading check:** confirm that the `AGENTS.md` `## Core rules (agent-kit vX.Y)` / `## Project` check is deferred to P4, as in D1.
4. **Draft-07** for the schema rather than 2020-12, chosen for editor support.

### Relevant files
- /home/nhi/Documents/Projects/shoplab/shoplab/docs/agent-kit-adoption-plan.md
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.test.mjs
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/python-single.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/three-apps.config.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json (read only)
- /home/nhi/Documents/Projects/shoplab/shoplab/.claude/hooks/lib.mjs (PROTECTED list, unchanged)
- /home/nhi/Documents/Projects/shoplab/shoplab/package.json
- /home/nhi/Documents/Projects/shoplab/shoplab/.ai/runs/agent-kit-p1a/01-planner.md, 06-planner.md, 09-reviewer.md
