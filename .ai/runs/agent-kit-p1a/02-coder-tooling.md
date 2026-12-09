## Coder (tooling) handoff: P1a-1. One file is blocked and needs the Owner.

**Status:** everything in scope is done except `.claude/project.config.json`, which I could not create.

**Blocker (needs the Owner):** `.claude/settings.json` is already changed in the working tree (+2 lines, not by me). It includes `"Edit(.claude/project.config.json)"` in `deny` (line 47). That is Owner step O1, done before the coder ran, which the planner (D5) warned would block creating the file. So:
- the Write tool was refused ("denied by your permission settings");
- my attempt to put a staging copy in the scratchpad was then blocked by `guard-protected-paths` (it matches the path suffix anywhere).

I did not work around either block. The Owner can choose one of two ways:
- **(a)** Create the file by hand. The content is plan §4's first JSON block verbatim, with only the `".claude/agent-kit/", ` entry removed from `protectedPaths` (D3). The `$schema` line stays. I validated exactly that object in memory: `validateConfig` returns `[]`.
- **(b)** Remove the deny for a moment, let the coder create the file, then add the deny back.

Note that (b) still leaves the guard hook in the way of any Bash write, since my `PROTECTED` change is now live.

**Files changed**
- `git diff --stat` (tracked): `.claude/hooks/lib.mjs` +1, `package.json` +1/−1. `.claude/settings.json` +2 is the Owner's change, not mine.
- New files:
  - `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.mjs` (195 lines)
  - `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/python-single.config.json` (16 lines; byte-for-byte the same as the plan §4 second block once parsed)
  - `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/three-apps.config.json` (34 lines)
- About 70 lines are still to come for `.claude/project.config.json`. My total so far is about 247 lines, so P1a-1 stays well under 500 even with the tester's ~150.

**`config.mjs` exports**
- `SUPPORTED_SCHEMA_VERSIONS = [1]`
- `validateConfig(value): string[]` collects every error, in the form `<jsonPath>: <problem>. Fix: <hint>`. The root path is `$`.
- `loadConfig(projectDir, rel = '.claude/project.config.json'): { config: object|null, errors: string[] }` never throws. It returns `config: null` for a missing file, bad JSON or any validation error.

The helpers are internal: `repoPathProblem`, plus closures `checkKeys`, `checkCommand`, `str`/`strArray`/`paths`/`exts`, and a placeholder walk. Imports are only `node:fs` and `node:path`. A grep for `shoplab|pnpm|apps/` (case-insensitive) finds nothing.

**Key rules inside required objects (the spec did not say, so I chose):**

| Object | Required | Optional |
|---|---|---|
| `apps[]` | `name`, `path` | `docs`, `sources`, `tests`, `checks`, `extraChecks` |
| `sources` | `dirs`, `exts` | |
| `tests` | `dirs`, `suffixes` | |
| `checks` | | all four keys |
| `taskSkills[]` | `when`, `skill` | `flags` |
| `reviews[]` | `skill`, `paths` | `verdict`, `exts` |
| `security` | `paths`, `areas` | `checklist` |
| `escalation` | `outOfScope`, `labels` | |
| `labels` | `needsHuman`, `needsReview` | |
| `flow` | `required`, `runsDir` | |

These arrays must not be empty: `docs`, `apps`, `fullCheck`, `protectedPaths`, `reviews[].paths`, `flow.required`.

**Commands and results**
- `loadConfig` / `validateConfig` checked with `node -e`:
  - the plan §4 ShopLab object minus agent-kit, `fixtures/python-single`, `fixtures/three-apps`, and the plan's python block all give `[]`;
  - missing file, an undefined `projectDir` and bad JSON each give `config: null` and one error;
  - one combined mutation produced 21 errors, each with the right JSON path, and all of them match `/^[\w.$\[\]]+: .+\. Fix: .+/`;
  - `null` gives `$: must be an object…`;
  - `schemaVersion` set to 2, `"1"` or missing gives an error naming the supported versions;
  - `apps: []` gives an error.
- `blockedPath`:
  - `cat a > .claude/project.config.json` is blocked;
  - `sed -i s/a/b/ .claude/project.config.json` is blocked;
  - `cat .claude/project.config.json` is allowed (`null`).
- `node --test .claude/hooks/hooks.test.mjs`: 7/7 pass.
- `node --test 'scripts/*.test.mjs' '.claude/hooks/*.test.mjs' '.claude/agent-kit/*.test.mjs'`: 20/20 pass, exit 0. An empty agent-kit glob does not fail the run.
- `pnpm lint`: passes for api and web. `pnpm typecheck`: passes for api and web.

**Deviations from the spec**
- `config.mjs` is 195 lines, against the ≤190 target. Every rule is kept; it can be trimmed if the reviewer wants.
- `loadConfig` file errors use `rel` (for example `.claude/project.config.json`) as the path. That contains `/`, so the tester's AC11 regex should apply only to `validateConfig` errors, or allow `/`.
- `schemaVersion` is checked on its own, outside the required-key loop, so that its "missing" error names the supported versions (AC4).

**Not verified**
- The full `pnpm test` (Jest and Vitest), because I made no app changes. The tester runs it.
- The real `.claude/project.config.json`, because it does not exist yet (blocker above).
- There is no `config.test.mjs` yet; the tester owns it.

**Notes for the tester**
- Load fixtures through `loadConfig('.claude/agent-kit', 'fixtures/<name>.config.json')`.
- A `$schema` value that points to the not-yet-existing schema file is not checked, which is intended (D1).
