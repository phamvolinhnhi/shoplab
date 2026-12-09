## 11-coder-tooling (P1a-2: doctor, schema, VERSION)

Implemented by the orchestrator, following `10-planner.md`. The Owner approved the plan on 2026-12-09:
- checksums wait for P5 (D2);
- the full `.claude/skills/` core-name scan waits for P5 (D4);
- the `AGENTS.md` heading check waits for P4;
- the schema uses draft-07.

No protected file was touched. No `ESCALATE`.

### Files changed
| File | `wc -l` | Change |
|---|---|---|
| `.claude/agent-kit/config.mjs` | 190 (was 175) | exports `KEYS` and `PATTERNS`; `checkKeys` takes `{ required, optional }` from `KEYS` |
| `.claude/agent-kit/doctor.mjs` | 183 | new |
| `.claude/agent-kit/project.config.schema.json` | 257 | new (draft-07, pretty-printed) |
| `.claude/agent-kit/VERSION` | 3 | new, exactly as in D2 |
| `package.json` | ±1 | `test` ends with `&& node .claude/agent-kit/doctor.mjs` |

**`config.mjs`**
- `TOP_REQUIRED` and `TOP_OPTIONAL` are replaced by `KEYS.top`. `CHECK_KEYS` is now `KEYS.checks.optional`.
- All six `checkKeys` calls use `KEYS.*`.
- Messages and their order are unchanged.

**`doctor.mjs`**
- Exports `runDoctor(projectDir, { pathEnv })` and `readVersion(projectDir)`.
- Probes: `stat`, `isFile`, `isDir`, `isExecutable`, `prefixExists` and `onPath`. Each one swallows errors.
- Messages follow D1 word for word. Two details:
  - The executable hint ends with "(it is relative to the app path)" for app checks and "(it is relative to the repo root)" for `fullCheck`.
  - A project dir that is not a directory gives `<dir>: is not a directory. Fix: pass the repo root with --project <dir>`.
- **Check order:**
  1. config;
  2. VERSION;
  3. `docs`;
  4. per app: `docs`, then `path`;
  5. `securityPaths`;
  6. executables (apps, then `fullCheck`);
  7. reviews.
- **Review skills.** A core-skill clash is reported instead of the missing-file error, never both.
- **Short-circuit.** An app whose folder is missing passes `base = null`, so its path-style commands are skipped; bare names are still looked up.
- **CLI.**
  - Runs only when `process.argv[1]` resolves to this file.
  - Accepts only `--project <dir>`. Anything else, including `--project` with no value, prints usage to stderr and exits 2.
  - A top-level catch turns an unexpected exception into the D1 internal-error line.
- No `child_process`. Imports are `node:fs`, `node:path`, `node:url` and `./config.mjs`. No line is over 120 characters.

**Schema**
- Built from D5.
- `definitions`: `repoPath` (pattern plus `not: { const: "." }`), `appPath`, `repoPaths`, `command` and `app`. `app` has the two `if`/`then` blocks under `allOf`.
- `lintFile` is `allOf: [command, { contains: { const: "{file}" } }]`.
- **Pattern check.** I checked the `repoPath` pattern by hand against `repoPathProblem`'s cases:
  - accepts `src/`, `.env`, `a..b/c` and `apps/web/src/pages/CartPage`;
  - rejects `/abs`, `C:/x`, `a\b`, `../x`, `a/../b`, `a/..`, `src/*.ts`, `a?`, `[x` and `""`.
- **Draft that was removed.** An earlier version had a made-up `$id`; I removed it.
- **Size.** It is 257 lines rather than the planner's 90–120 because of `JSON.stringify(…, null, 2)`. It could be compacted by hand if the reviewer wants.

### Commands run
```
$ node --test .claude/agent-kit/config.test.mjs        # after the KEYS refactor
# pass 40
# fail 0
$ node .claude/agent-kit/doctor.mjs
agent-kit doctor: 0 errors, 0 warnings                   # exit 0
$ node .claude/agent-kit/doctor.mjs --project /nonexistent
error: /nonexistent: is not a directory. Fix: pass the repo root with --project <dir>
agent-kit doctor: 1 errors, 0 warnings                   # exit 1
$ node .claude/agent-kit/doctor.mjs --bogus
agent-kit doctor: unknown argument "--bogus"
Usage: node .claude/agent-kit/doctor.mjs [--project <dir>]   # exit 2
$ grep -niE 'shoplab|pnpm|apps/' doctor.mjs project.config.schema.json VERSION   # no match
```

### Not done (tester or later)
- `doctor.test.mjs` and the schema drift tests in `config.test.mjs` belong to the tester.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` were not run yet.
- The plan doc update (P1a-2 done, deferrals) waits until the reviewer passes.

### Addendum after the tester (the Owner asked to shorten the schema)
`project.config.schema.json` went from 257 to 138 lines. Only the formatting changed: short objects and arrays now fit on one line, and every line is 120 characters or less.

The parsed content is the same as before, checked with `assert.deepStrictEqual`, except that I shortened two description strings: the top-level one and `repoPath`'s.

Commands run after the change:
- `node --test .claude/agent-kit/*.test.mjs`: 89 pass, 0 fail.
- `node .claude/agent-kit/doctor.mjs`: 0 errors, 0 warnings.
