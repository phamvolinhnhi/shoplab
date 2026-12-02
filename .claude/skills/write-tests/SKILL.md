---
name: write-tests
description: Add tests or raise coverage for apps/api (Jest) or apps/web (Vitest). Use when asked for tests or coverage.
---

# Write tests

1. Measure first: `pnpm --filter api test -- --coverage` or `pnpm --filter web test -- --coverage`.
2. Target the riskiest uncovered branches first: money calculations, auth, validation, error paths.
3. API: mock repositories as in `cart.service.spec.ts`; HTTP flows go to `test/*.e2e-spec.ts`.
   Web: use `renderWithProviders` + `mockFetch`; query by role/text.
4. One behaviour per test, named after the behaviour ("rejects checkout with empty cart").
5. Never change production code just to make a test pass. If you find a bug, write the failing
   test as `it.skip`/`it.todo` with a comment and report it.
6. Report coverage before and after.
