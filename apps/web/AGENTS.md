# apps/web – React rules

- All HTTP calls go through `src/api/client.ts` (typed). Do not call `fetch` from components.
- Server state = TanStack Query. Query keys: `['products']`, `['product', slug]`, `['cart']`, `['orders']`.
  After mutations, use `setQueryData` or `invalidateQueries`; never refetch manually.
- One page per route in `src/pages/`, reusable UI in `src/components/`. Routes are registered in `App.tsx`.
- Styling: Tailwind utility classes only, stone palette, `rounded-lg`/`rounded-xl`. No new CSS files.
- Format money with `formatPrice(cents)`.
- Accessibility: inputs need `<label>`, buttons need text, images need `alt`.
- Tests: `*.test.tsx` next to the page, using `renderWithProviders` + `mockFetch` from `src/test/render.tsx`.
  Query by role/text, not by class names.
- User journeys belong in `e2e/*.spec.ts` (Playwright).
