---
name: add-api-endpoint
description: Add or change a NestJS endpoint in apps/api end-to-end (DTO, service, controller, tests, web client types). Use when an issue asks for a new API route, query param or response field.
---

# Add API endpoint

1. Restate the contract: method, path, auth, request DTO, response shape, status codes and edge cases.
   If anything is ambiguous, stop and ask.
2. If a schema change is needed, run the `db-migration` skill first.
3. DTO in `<feature>.dto.ts` with class-validator (`@IsInt`, `@Min`, `@IsEnum`…), plus `@ApiProperty`.
4. Service method holds the logic. Controller method only delegates.
5. Tests:
   - unit test in `<feature>.service.spec.ts` with mocked repositories (happy path + one error)
   - add the flow to `test/*.e2e-spec.ts` (status codes, auth 401, validation 400)
   Cart, checkout or order changes: self-check with the `checkout-review` checklist.
6. Update `apps/web/src/api/client.ts` types and functions if the contract changed.
7. Run `pnpm --filter api lint && pnpm --filter api typecheck && pnpm --filter api test`, then e2e against the test DB. Loop at most 3 times.
8. Report: contract, files changed, tests, command results.
