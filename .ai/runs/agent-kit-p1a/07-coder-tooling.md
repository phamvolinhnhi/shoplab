## 07-coder-tooling (P1a-1 fix round, slim schema)

The validator and both fixtures now use the slim schema. The new ShopLab config validates with `[]`, and the old-shape config is rejected with every removed field reported as an unknown key. No `ESCALATE`. I did not touch any protected file.

### Files changed
| File | `wc -l` |
|---|---|
| `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/config.mjs` | 175 (was 195) |
| `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/python-single.config.json` | 12 |
| `/home/nhi/Documents/Projects/shoplab/shoplab/.claude/agent-kit/fixtures/three-apps.config.json` | 24 |

**`config.mjs`**
- **Removed:**
  - the `ALLOW_RULE` and `FLAGS` constants;
  - the checks for top-level `name`, `apps[].tests`, `apps[].extraChecks`, `extraAllow`, `taskSkills`, `security`, `escalation`, `flow` and `reviews[].exts`.
- **New key lists:**
  - `TOP_REQUIRED` = `['baseBranch','docs','limits','apps','fullCheck','protectedPaths']`.
  - `TOP_OPTIONAL` = `['schemaVersion','$schema','reviews','securityPaths']`.
  - `limits`: `maxFiles`, `maxLines`.
  - `apps[]` optional: `docs`, `sources`, `checks`.
  - `reviews[]` optional: `verdict`.
- **Added:**
  - `securityPaths` is checked with the repo-path rule and must not be empty.
  - **AC9:** an error at `apps[i].sources` when `checks` has `lintFile` or `typecheck` but the app has no `sources`. The text is the one from the spec.
- **`lintFile`:** the error is now `must contain {file} as its own argument. Fix: make "{file}" its own array element where the file path goes`.
- **No comma idiom:** the three `return err(...), false;` lines are now separate statements.
- **Unchanged:** the header comment, `repoPathProblem`, the placeholder walk, `loadConfig` and the error format.

**Fixtures:** both are written exactly as section 2 says. The `three-apps` apps are unchanged: Go, Python with no `docs` or `lint`, and npm. All three keep `sources`.

### Scratch config
Path: `/tmp/claude-1000/s/829366820205/scratchpad/shoplab-config-slim.json`

Exact content (byte-for-byte the JSON in `06-planner.md` §2):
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
**Owner step:** copy it into place in your own terminal:
`cp /tmp/claude-1000/s/829366820205/scratchpad/shoplab-config-slim.json /home/nhi/Documents/Projects/shoplab/shoplab/.claude/project.config.json`

### `validateConfig` results
These came from a `node --input-type=module -e` script that imports `./.claude/agent-kit/config.mjs`.
- Scratch ShopLab config: `[]`
- `fixtures/python-single.config.json`: `[]`
- `fixtures/three-apps.config.json`: `[]`
- Current old-shape `.claude/project.config.json`, read only with `loadConfig('.')`: `config: null`, 13 AC10 errors:
```
name: is not a known key. Fix: use only baseBranch, docs, limits, apps, fullCheck, protectedPaths, schemaVersion, $schema, reviews, securityPaths
extraAllow: is not a known key. Fix: use only baseBranch, docs, limits, apps, fullCheck, protectedPaths, schemaVersion, $schema, reviews, securityPaths
taskSkills: is not a known key. Fix: use only baseBranch, docs, limits, apps, fullCheck, protectedPaths, schemaVersion, $schema, reviews, securityPaths
security: is not a known key. Fix: use only baseBranch, docs, limits, apps, fullCheck, protectedPaths, schemaVersion, $schema, reviews, securityPaths
escalation: is not a known key. Fix: use only baseBranch, docs, limits, apps, fullCheck, protectedPaths, schemaVersion, $schema, reviews, securityPaths
flow: is not a known key. Fix: use only baseBranch, docs, limits, apps, fullCheck, protectedPaths, schemaVersion, $schema, reviews, securityPaths
limits.maxFixAttempts: is not a known key. Fix: use only maxFiles, maxLines
limits.maxStopBlocks: is not a known key. Fix: use only maxFiles, maxLines
apps[0].tests: is not a known key. Fix: use only name, path, docs, sources, checks
apps[0].extraChecks: is not a known key. Fix: use only name, path, docs, sources, checks
apps[1].tests: is not a known key. Fix: use only name, path, docs, sources, checks
apps[1].extraChecks: is not a known key. Fix: use only name, path, docs, sources, checks
reviews[1].exts: is not a known key. Fix: use only skill, paths, verdict
```

**Extra spot checks** (each a `structuredClone` of python-single with one change):

| Change | Result |
|---|---|
| Delete `sources` (`lintFile` still set) | `apps[0].sources: is required when checks.lintFile or checks.typecheck is set. Fix: ...` |
| Delete `sources` and `lintFile` (only `typecheck` left) | same error |
| No `sources`, `checks` = `{lint, test}` | `[]` |
| `lintFile` = `["ruff","--path={file}"]` | `apps[0].checks.lintFile: must contain {file} as its own argument. Fix: make "{file}" its own array element ...` |
| `securityPaths: []` | `securityPaths: must not be empty...` |
| `securityPaths: [1]` | `securityPaths[0]: must be a non-empty string...` |
| Delete `reviews` and `securityPaths` | `[]` |

### Lint and typecheck
- `pnpm lint`: exit 0 (api and web Done).
- `pnpm typecheck`: exit 0 (api `tsc --noEmit` and web `tsc` Done).
- Both only cover `apps/api` and `apps/web`, so neither one checks the `.claude/**/*.mjs` files.

### Deviations from the spec
1. **`lintFile` check is a little stricter.** It also rejects a glued `{file}` (for example `--x={file}`) when a separate `{file}` element is also present. This follows AC8's "`{file}` anywhere else is an error". The spec's `["ruff","--path={file}"]` case gives the required error and hint either way.
2. **`config.mjs` is 175 lines, not the estimated 150–160.** The extra lines come from turning the three comma-idiom returns into blocks, the two-line AC9 rule, and two new why-comments.

### Not verified
- I did not run `pnpm test` or `node --test`, as instructed. They are expected to fail until the tester updates `config.test.mjs` and you replace `.claude/project.config.json`.
- Nothing lints or typechecks `config.mjs`; it was only exercised through the `node -e` runs above.
- I did not touch `config.test.mjs`, `hooks.test.mjs`, `lib.mjs`, `package.json`, `settings.json` or `.claude/project.config.json`.
