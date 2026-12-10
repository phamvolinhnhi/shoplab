## Planner: agent-kit P1a-3, doctor syncs with settings, workflows and CODEOWNERS, adds `--print`, symlink fix (run folder `.ai/runs/agent-kit-p1a/`, save as `17-planner.md`)

Written by the orchestrator at the Owner's request ("tự viết", 09/12). It condenses a planner-agent draft that the orchestrator reviewed; the decisions below are the orchestrator's and were checked against the real `.claude/settings.json`, `.github/workflows/*.yml` and `.github/CODEOWNERS`.

**Scope check.** Changes only `.claude/agent-kit/doctor.mjs`, `.claude/agent-kit/doctor.test.mjs` and Markdown under `docs/`. Kit tooling approved in plan v3.1 §7 (P1a). Nothing under `apps/` changes and this is not a `claude/issue-*` branch, so the diff-size limit does not bind. The doctor only **reads** protected files (`settings.json`, workflows, CODEOWNERS, config) and never writes them. No auth, payment, user-data or migration code changes, so no security-reviewer and no escalation.

Out of scope (per plan): guard-hook registration check (P1b), `Bash(claude plugin:*)` deny (P5), checksums (P5), `AGENTS.md` placeholders/headings (P4), `.claude/agent-kit/` in `deny` (end of P1b, D3).

**Goal.** The doctor checks the config against `permissions.deny` (error), `permissions.allow` and the `--allowedTools` of code-changing workflows (warning, missing only) and CODEOWNERS (warning). `--print settings|allowed-tools|codeowners` prints the derived snippets. Running the doctor through a symlink works. ShopLab gets zero findings from the new checks.

### Decisions

**D1. Protected path → kind → rules.** Neutral: every rule comes from the config; the only fixed name is `.env` (general convention).

| Kind | When | Required `deny` | CODEOWNERS line |
|---|---|---|---|
| `env` | `p === '.env'` | `Edit(**/.env*)`, `Read(**/.env)` | `.env*` (unanchored) |
| `dir` | `p` ends in `/` or is an existing directory | `Edit(<p without />/**)` | `/<p without />/` |
| `file` | otherwise | `Edit(<p>)` | `/<p>` |

- Coverage is **exact string** membership in `permissions.deny`; broader globs do not count. Simple, and the fix line names the exact rule.
- `Read(**/.env*)` is not required: it would also hide `.env.example`.
- `Edit(...)` rules apply to every file-editing tool, so no `Write(...)` rule is required.
- Error: `.claude/settings.json permissions.deny: no rule "Edit(governance/**)" for protected path "governance/". Fix: add "Edit(governance/**)" to permissions.deny`

**D2. Commands that need an allow rule.** Every `apps[].checks.<k>` except `lintFile` (the hook runs it, and it holds `{file}`), plus every `fullCheck`, joined with spaces, deduplicated, config order. A rule covers command `C` if it is `Bash(C)`, or `Bash(P:*)` / `Bash(P *)` with `C === P` or `C` starting with `P + ' '`. Nothing else counts (no bare `Bash`). Suggested rule: `Bash(C:*)`.
- Warning: `.claude/settings.json permissions.allow: no rule allows "<C>". Fix: add "Bash(<C>:*)" to permissions.allow`

**D3. Workflows.** Scan `.github/workflows/*.yml|*.yaml` (sorted). Read every `--allowedTools`/`--allowed-tools` value in double or single quotes (regex, no YAML lib; whitespace runs collapse so folded blocks work), split on `,`, trim. Check only lists that grant code changes (`Edit`, `Write`, `MultiEdit`, `Edit(`…, `Write(`…): an agent that edits code must be able to run the checks; a read-only reviewer (`ci.yml`) has no reason to. A flag whose value is not quoted gives one warning so the workflow is not silently skipped.
- Warning: `.github/workflows/ai-agent.yml: --allowedTools has no rule that allows "<C>". Fix: add Bash(<C>:*) to the list`
- Warning: `<file>: cannot read the --allowedTools value. Fix: quote the comma-separated list`

**D4. CODEOWNERS.** First of `.github/CODEOWNERS`, `CODEOWNERS`, `docs/CODEOWNERS` (GitHub order). None → one warning `CODEOWNERS: no file in .github/, the repo root or docs/. Fix: create .github/CODEOWNERS; start from --print codeowners`. Minimal gitignore-style matcher: leading or inner `/` anchors to the root, otherwise any depth; trailing `/` = directory; `**`, `*`, `?`. A pattern owns a path if it matches the path or an ancestor directory. Last matching line wins; a line with no owners un-owns. Hint owner = owners of the last `*` line, else `@OWNER`.
- Warning: `.github/CODEOWNERS: protected path "governance/" has no owner. Fix: add the line "/governance/ @OWNER"`

**D5. `--print`.** Usage `node .claude/agent-kit/doctor.mjs [--project <dir>] [--print settings|allowed-tools|codeowners]`; bare or unknown `--print` → usage on stderr, exit 2. Valid config → snippet only, exit 0, no checks. Invalid config → normal error output, exit 1, no snippet.
- `settings`: `{"permissions":{"allow":[Bash(C:*)…],"deny":[D1 rules…]}}`, 2-space JSON. Derived rules only; the doctor never writes settings.
- `allowed-tools`: one line, `Bash(C:*)` joined with `,` (base tools depend on the workflow).
- `codeowners`: one D1 line per protected path plus the D4 owner.
- One exported pure `renderPrint(kind, config, projectDir)`; tests reuse it so clean repos stay clean.

**D6. Short-circuits and order.** Invalid config skips the new checks. `settings.json` missing → one **error** (`Fix: create it; start from --print settings`); invalid JSON → one error; both skip deny and allow. Missing or non-array `permissions.deny`/`allow` → treated as `[]`. Workflows and CODEOWNERS always run. Order: existing checks, deny, settings allow, workflows, CODEOWNERS.

**D7. Symlink.** Compare `fs.realpathSync(process.argv[1])` (fallback `path.resolve`) with `fileURLToPath(import.meta.url)`; Node already resolves the main module's symlink, so today the check fails and the process exits 0 silently.

**D8. Docs.** `docs/agent-kit-adoption-plan.md`: mark P1a-3 done (status line, §7, branch table), note exact deny matching, `Read(**/.env)` only and Edit/Write workflows only in §6. Doctor header comment updated.

### Acceptance criteria
- **AC1 deny:** removing one required rule (each kind) → exactly one error with the D1 message; `Edit(**)` alone does not cover; a repo without `Read(**/.env*)` is clean.
- **AC2 shapes:** repos built from the ShopLab, python-single and three-apps configs, now with generated settings, a code-changing workflow (folded, split list), a read-only workflow and CODEOWNERS, give `0 errors, 0 warnings`.
- **AC3 allow:** removing one `Bash(C:*)` → one warning; `covers` table: `Bash(C)`, `Bash(P:*)`, `Bash(P *)` cover; `Bash(pnp:*)` does not cover `pnpm lint`.
- **AC4 workflows:** missing rule in the code-changing workflow → one warning naming the file; read-only workflow never warns; `--allowed-tools` with single quotes parses; unquoted value → "cannot read" warning.
- **AC5 CODEOWNERS:** removed line → one warning with the exact line; later no-owner line un-owns; `*` owner covers all and is reused in hints; `.github/` wins over root; `docs/` found when alone; no file → one warning.
- **AC6 short-circuits:** missing settings → one error and no deny/allow findings; invalid JSON → one error; workflow and CODEOWNERS findings still appear.
- **AC7 `--print`:** stdout equals `renderPrint`, exit 0; settings is valid JSON with exactly `allow` and `deny`; invalid config → exit 1 with no snippet; bare/unknown → exit 2, empty stdout.
- **AC8 symlink:** a symlink to `doctor.mjs` prints the summary; exit 0 on a clean repo, 1 on a broken one.
- **AC9 ShopLab:** `runDoctor(repoRoot)` has no finding about settings, workflows or CODEOWNERS; `pnpm test` passes.
- **AC10 neutral, read-only:** existing AC12 neutrality test passes; files are byte-identical after a run.

### Files
| File | Change | Est. |
|---|---|---|
| `.claude/agent-kit/doctor.mjs` | checks, `renderPrint`, `--print`, symlink fix, header | +130 |
| `.claude/agent-kit/doctor.test.mjs` | `makeRepo` writes sync files; wrong cases; print, symlink, ShopLab tests | +150 |
| `docs/agent-kit-adoption-plan.md` | D8 (not counted) | ~8 |

**Size M** (~280 lines, 2 counted files). Not bound by the diff limit. Fallback split: CODEOWNERS into a P1a-4.

### Briefs
- **Coder (18):** write scope `doctor.mjs` + D8 docs. Do not touch settings, config, workflows, CODEOWNERS, governance, `lib.mjs`, fixtures. Run `node --test .claude/agent-kit/*.test.mjs`, `node .claude/agent-kit/doctor.mjs`, each `--print`, `pnpm lint`, `pnpm test`.
- **Tester (19):** owns `doctor.test.mjs`. Generate the sync files in `makeRepo` with `renderPrint`; one wrong case per AC with the exact message; keep existing tests unchanged.

### Open questions (defaults taken, Owner may overturn in review)
1. Exact-string deny coverage and only `Read(**/.env)` required.
2. Only workflows granting Edit/Write are checked.
3. Missing settings.json is an error; missing CODEOWNERS is one warning.
