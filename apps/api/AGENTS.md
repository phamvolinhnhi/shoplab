# apps/api · NestJS rules

Read the root `AGENTS.md` first. Skills: `add-api-endpoint`, `db-migration`, `write-tests`.
Reference feature to copy: `src/cart/` (guarded, DTO, service spec).

## Structure
- One folder per feature: `<feature>.module.ts`, `.controller.ts`, `.service.ts`, `.dto.ts`,
  `.service.spec.ts`. Register the module in `app.module.ts`.
- Entities live only in `src/database/entities.ts` and must be added to `ENTITIES`.
- Shared setup (prefix, pipes) lives in `app.setup.ts`; do not duplicate it in `main.ts` or tests.

## Controllers
- Thin: parse/validate, call one service method, return its result. No repository access, no logic.
- Use pipes for params: `@Param('id', ParseIntPipe) id: number`.
- Every controller has `@ApiTags('<feature>')`; guarded controllers add `@ApiBearerAuth()`.
- Status codes: `POST` that creates → 201 (default); actions that do not create → `@HttpCode(200)`;
  delete with no body → `@HttpCode(204)`. Keep existing routes' codes unchanged.

## DTOs & validation
- Every body and query is a DTO class with class-validator decorators and `@ApiProperty`.
  Numbers from the query string need `@Type(() => Number)` (class-transformer).
- Validate ranges, not just types: quantities `@Min(1)`, pagination `@Min(0)` / `@Max(100)`,
  strings `@MaxLength`, enums `@IsIn` / `@IsEnum`.
- Optional fields use `@IsOptional()` and stay optional in the TS type (`field?: T`).

## Services & data access
- All business rules live in services. Throw Nest HTTP exceptions with a short message:
  `NotFoundException` (404), `BadRequestException` (400), `ConflictException` (409),
  `ForbiddenException` (403). Do not return `null` for "not found".
- Scope user data in the query itself: `findOne({ where: { id, userId } })`, then 404 if missing,
  so another user's resource is indistinguishable from a missing one.
- Multi-table writes or read-check-write sequences use `dataSource.transaction(async (tx) => …)` and
  only `tx` inside the callback, never injected repositories.
- Use atomic updates for counters (`increment`/`decrement`, or a conditional `UPDATE … WHERE stock >= :qty`)
  instead of read-modify-save, to avoid race conditions.
- List endpoints have a deterministic `order` (e.g. `{ createdAt: 'DESC', id: 'DESC' }`) and, once
  paginated, a capped `limit`.
- Never return `passwordHash` or other secrets; entity `select: false` must stay.

## Auth
- Protect user routes with `@UseGuards(JwtAuthGuard)`; read the user with `@CurrentUser() user: JwtPayload`
  and use `user.sub` as the user id.
- Changes to `src/auth/`, roles, JWT or guards are out of autonomous scope: escalate (root `AGENTS.md`).

## Migrations
- Never `synchronize`. Generate: `cd apps/api && pnpm typeorm migration:generate src/database/migrations/<PascalName>`.
- Read the generated SQL; it must be additive. Test `pnpm db:migrate && pnpm --filter api db:revert && pnpm db:migrate`.
- Add indexes on new foreign-key columns. Update `src/database/seed.ts` if demo data is needed.

## Tests
- Unit (`*.service.spec.ts`, Jest): mock repositories as in `cart.service.spec.ts`; cover happy path
  plus each thrown exception. Name tests after behaviour: `it('rejects checkout when cart is empty')`.
- E2E (`test/*.e2e-spec.ts`, Supertest, real Postgres test DB): one flow per feature covering
  success, 401 without token, 400 on invalid input, 404/403 for another user's resource.
- Tests create their own data; never depend on test order or seed data.
