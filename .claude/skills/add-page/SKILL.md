---
name: add-page
description: Add or change a React page/component in apps/web (route, query/mutation, UI states, vitest). Use when an issue asks for new UI.
---

# Add page

1. List the UI states: loading, empty, error, success and guest vs logged-in.
2. Add API functions and types to `src/api/client.ts` if needed.
3. Create `src/pages/<Name>Page.tsx` and register the route in `App.tsx`. Use TanStack Query hooks.
4. Tailwind only, following the existing look (stone palette, rounded-xl cards).
5. Write `src/pages/<Name>Page.test.tsx` with `renderWithProviders` + `mockFetch`, covering
   at least the success and empty/error states.
6. If it is a key user journey, extend `e2e/shop.spec.ts`.
7. Run `pnpm --filter web lint && pnpm --filter web typecheck && pnpm --filter web test`. Report the states covered and the test names.
