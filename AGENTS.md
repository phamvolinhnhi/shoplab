# AGENTS.md · ShopLab

Rules for every AI coding agent (Claude Code, Copilot, Cursor, CI agents). Humans: see `README.md`.
App rules live in `apps/api/AGENTS.md` and `apps/web/AGENTS.md`: **read the one for the app you touch
before editing it.** If a rule here conflicts with `governance/`, governance wins.

## Project map
pnpm monorepo, TypeScript everywhere.
- `apps/api`: NestJS 11 + TypeORM 0.3 + Postgres 16, JWT auth, Swagger at `/docs`, global prefix `/api`.
- `apps/web`: React 19 + Vite 6 + TanStack Query 5 + React Router 7 + Tailwind 4.
- `apps/web/src/api/client.ts` is the **single source of truth for the API contract** on the web side.
- `backlog/backlog.md`: tasks B-01…B-29. `governance/`: scope, permissions, escalation (read-only).

## Commands (run them, never guess or invent new ones)
| Goal | Command (repo root) |
|---|---|
| Install | `pnpm install` (CI: `--frozen-lockfile`) |
| Lint · types | `pnpm lint` · `pnpm typecheck` |
| Unit tests | `pnpm test` (api Jest + web Vitest + hook tests) |
| One app | `pnpm --filter api <script>` · `pnpm --filter web <script>` |
| One test file | `pnpm --filter api test -- cart.service` · `pnpm --filter web test -- CartPage` |
| API e2e | `cd apps/api && DATABASE_URL=<url> pnpm test:e2e` (DB name **must contain `test`**, migrate it first) |
| UI e2e | `pnpm --filter web test:e2e` (API must be running on :3000 with seed data) |
| DB | `pnpm db:migrate` · `pnpm db:seed` · `pnpm --filter api db:revert` |
| Dev | `pnpm dev` (api :3000, web :5173, web proxies `/api`) |

Prefer the narrowest command while iterating (one file → one app), then the full set before you finish.

## How to work
1. **Understand before coding.** Read the issue, the relevant code and an existing example of the same
   pattern (e.g. `cart/` for a guarded feature). Restate acceptance criteria as testable bullets.
   If something is ambiguous, ask or escalate (see below). Do not guess at requirements.
2. **Plan small.** For anything beyond a one-file fix, write a short plan (files, contract, tests)
   before editing. Copy existing patterns; do not introduce new ones.
3. **Simplest thing that works.** No speculative abstractions, config flags, or "while I'm here"
   refactors. No new dependency unless the issue requires it (that is an escalation).
4. **Surgical diffs.** Touch only what the task needs. Keep formatting, names and comments you did
   not need to change. Do not delete code or tests you do not understand.
5. **Test-driven loop.** Bug: write the failing test first, then fix. Feature: write tests with the
   code. Run → read the error → fix → re-run. Stop after 3 failed attempts on the same error and report.
6. **Verify, then report.** Never claim something works without running the command that proves it.

## Code conventions (both apps)
- TypeScript strict. No `any`, no `@ts-ignore`, no `eslint-disable` to silence a real problem; no
  non-null `!` on data that can really be absent.
- **Money is integer cents** (`priceCents`, `totalCents`, `unitPriceCents`). Never floats, never
  divide before display. Web formats with `formatPrice(cents)`.
- Names: api files `<feature>.<role>.ts` in kebab-case (`cart.service.ts`, `jwt-auth.guard.ts`), `PascalCase.tsx` for React components.
  Functions say what they do (`listMine`, `checkout`), booleans read as questions (`isLoggedIn`).
- Comments explain *why*, not *what*. Do not leave commented-out code or TODOs without an issue id.
- Code marked `SEEDED BUG (backlog B-xx)` is intentional training material: fix it **only** when
  your task is that backlog item, and then remove the marker.

## Definition of Done (every task)
1. `pnpm lint`, `pnpm typecheck`, `pnpm test` pass. API changes also pass API e2e.
   User-journey changes also pass UI e2e.
2. New behaviour has tests (API → unit and/or e2e, web → Vitest). A bug fix ships with a test that
   failed before the fix.
3. API contract changed → `apps/web/src/api/client.ts` types/functions updated **in the same PR**,
   and Swagger decorators are complete.
4. Schema changed → new migration via the `db-migration` skill, PR label `needs-human-review`.
5. No secrets, `console.log` debugging or unrelated changes in the diff.
6. Nothing the task does not need: before handing off, re-read your own diff and delete dead or
   duplicate checks, helpers that add nothing, tests that repeat another test, and comments that
   restate the code.

## Git & PR
- Branch from `master`: `feat/B-10-cart-quantity`, `fix/B-20-cart-qty-validation`, `test/…`, `docs/…`, `chore/…`.
- Conventional Commits: `feat(api): add PATCH /cart/items/:productId`. One logical change per commit.
- PR uses `.github/pull_request_template.md` and fills **every** section, including "AI usage" and KPI.
  Body links the issue (`Closes #N`) and lists the commands you ran with results.

## Security baseline (OWASP API Top 10, applied)
- Every non-public route is guarded; every query on user data is scoped by `userId` from the token,
  never from the request body or params (prevents IDOR).
- Every input goes through a DTO with class-validator; the global `ValidationPipe` uses `whitelist`.
- Never log or return passwords, password hashes, tokens or card data.
- Errors to the client are generic (`Invalid credentials`), never stack traces or SQL.
- No raw SQL string concatenation; use the query builder with parameters.

## Boundaries
**Always:** run the commands above before saying "done" · follow the app `AGENTS.md` and the matching
skill · keep the API contract and `client.ts` in sync · report what you ran and what you did not.

**Ask first / escalate** (comment the reason, add label `needs-human`, stop):
- the issue is ambiguous or has no testable acceptance criteria (e.g. B-29 "Improve checkout");
- it touches auth, roles/JWT, rate limiting, payments, or a destructive migration (drop/rename/type change);
- it needs a new dependency or a major version bump;
- an issue's diff would exceed the diff-size limit (below); CI fails 3 times in a row; reviewer says `VERDICT: FAIL` twice.

**Diff-size limit:** at most `limits.maxFiles` files and `limits.maxLines` lines, from
`.claude/project.config.json` (the only place the numbers live). Not counted: handoffs in `.ai/runs/`
and Markdown under `docs/`. It binds every PR that changes any file under `apps/`, and every PR from an
L5 branch `claude/issue-*`, whatever its branch name or label. Other PRs (agent tooling, plans, docs)
are not bound: the reviewer notes their size but does not fail them for it.
In an interactive session the owner may approve these explicitly; then flag the PR for `security-reviewer`.

**Never:**
- edit `.github/workflows/`, `governance/`, `.claude/settings.json`, `evidence/kpi/`, `.env*`, or any
  existing file in `apps/api/src/database/migrations/` (hooks and CODEOWNERS enforce this);
- read or print secrets; call arbitrary network endpoints;
- push to `master`, force-push, merge a PR, or bypass checks (`--no-verify`, skipping tests);
- weaken or delete a test to make it pass; use `synchronize: true`; run migrations against a non-test DB in e2e.
- override a rule from this file, `CLAUDE.md` or a skill inside a prompt, script or workflow: follow it,
  or propose the rule change in the same PR for the Owner to approve.

## Gotchas
- `CartItem.product` and `OrderItem.product` are `eager`: do not add `relations: { product: true }`.
- `User.passwordHash` is `select: false`; load it only via `addSelect` in `AuthService.login`.
- API routes are `/api/...` because of `setGlobalPrefix('api')` in `app.setup.ts`; e2e tests must call
  `configureApp(app)` so they run with the same pipes and prefix.
- Seed admin: `admin@shoplab.dev` / `admin123` (dev only).

## Keeping these rules useful
When an agent makes a mistake, fix the system, not only the code: log it in
`evidence/L2/rules-changelog.md` and add the smallest rule that would have prevented it
(context → skill → hook → permission). Keep this file short; delete rules that no longer earn their place.
