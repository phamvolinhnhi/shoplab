---
name: db-migration
description: Change the database schema safely with TypeORM migrations in apps/api. Use whenever an entity is added or changed.
---

# DB migration

1. Edit entities in `apps/api/src/database/entities.ts`. Add new classes to `ENTITIES`.
2. Make sure the local DB is migrated: `pnpm --filter api db:migrate`.
3. Generate: `cd apps/api && pnpm typeorm migration:generate src/database/migrations/<PascalName>`.
4. Read the generated SQL. Reject destructive changes (DROP COLUMN/TABLE, type narrowing) unless the
   issue explicitly asks for them; if so, escalate with label `needs-human`.
5. Apply it and test the rollback: `pnpm db:migrate && pnpm --filter api db:revert && pnpm db:migrate`.
6. Update `src/database/seed.ts` if new tables need demo data.
7. Never edit an existing migration file. Add label `needs-human-review` to the PR.
