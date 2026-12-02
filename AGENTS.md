# AGENTS.md – rules for any AI coding agent in ShopLab

## Repo
pnpm monorepo. `apps/api` = NestJS + TypeORM + Postgres. `apps/web` = React + Vite + TanStack Query.
Each app has its own `AGENTS.md` with app-specific rules: read it before editing that app.

## Commands (run these, never guess)
| Goal | Command (from repo root) |
|---|---|
| Install | `pnpm install` |
| Lint / types | `pnpm lint` · `pnpm typecheck` |
| Unit tests | `pnpm test` |
| API e2e | `cd apps/api && DATABASE_URL=<test db url> pnpm test:e2e` (DB name must contain `test`) |
| DB | `pnpm db:migrate` · `pnpm db:seed` |
| Dev | `pnpm dev` (api :3000, web :5173, web proxies `/api`) |

## Definition of Done (every task)
1. `pnpm lint`, `pnpm typecheck` and `pnpm test` pass; API changes also pass `test:e2e`.
2. New behaviour has tests: API → unit or e2e; web → vitest. Bug fix → a test that failed before.
3. API contract changed → update `apps/web/src/api/client.ts` types in the same PR.
4. PR uses `.github/pull_request_template.md`, including the "AI usage" and KPI sections.

## Boundaries (see governance/)
- Never edit: `.github/workflows/`, `governance/`, `.claude/settings.json`, `evidence/kpi/`, `.env*`.
- Never merge, force-push, or push to `master`.
- Existing migrations are immutable. New schema changes need a new migration and the PR label `needs-human-review`.
- Stop, comment and add label `needs-human` when: the issue is ambiguous, it touches auth/security
  or payments, CI fails 3 times, or the change exceeds 15 files / 500 lines.
