# apps/web · React rules

Read the root `AGENTS.md` first. Skills: `add-page`, `write-tests`, `frontend-design` (visual direction),
`web-design-guidelines` (UI/a11y review).
Reference page to copy: `src/pages/CartPage.tsx` (query + mutations + all UI states).

## Structure
- One page per route in `src/pages/<Name>Page.tsx`, registered in `App.tsx`.
  Reusable UI in `src/components/`, pure helpers in `src/lib/`.
- Function components and named exports only. Props typed with an `interface` or inline type.

## Data & server state
- All HTTP goes through `src/api/client.ts` (`api.*` + exported types). Never call `fetch` in components.
  New endpoint → add its types and function there first; match the API contract exactly.
- Server state = TanStack Query; never copy query data into `useState` or fetch in `useEffect`.
- Query keys are arrays, most general first, params last:
  `['products']`, `['products', { q, limit, offset }]`, `['product', slug]`, `['cart']`, `['orders']`.
  Invalidating `['products']` also covers every `['products', …]` key.
- After a mutation: use `setQueryData` when the response is the new state (cart endpoints return the
  cart), otherwise `invalidateQueries`. Never refetch manually.
- Optimistic updates use `onMutate` (snapshot), `onError` (rollback), `onSettled` (invalidate).
- Auth state comes from `useAuth()`; protected queries use `enabled: isLoggedIn`.

## UI states (every data-driven view)
Handle all of them explicitly: loading, error (show `error.message` or a friendly text), empty,
success, and guest vs logged-in where it matters. Disable submit buttons while `isPending`.

## Styling
- Tailwind utility classes only; no new CSS files, no inline `style`.
- Current tokens are a **draft**: stone palette, `rounded-lg` for controls, `rounded-xl` for cards,
  `text-red-600` for errors. Follow them in page tasks; only an Owner-approved redesign
  (`frontend-design` skill) replaces them, and then updates this list.
- Format money with `formatPrice(cents)`; never format cents by hand.

## Accessibility
- Every input has a `<label>` (or `aria-label`); buttons have visible text or `aria-label`; images have `alt`.
- Use real elements: `<button>` for actions, `<Link>` for navigation, headings in order (`h1` per page).
- Keep visible focus styles; status messages that appear after an action use `role="status"` or `role="alert"`.

## Tests
- Vitest + Testing Library, file `*.test.tsx` next to the page/component.
- Render with `renderWithProviders(ui, { route })` and stub the API with `mockFetch({ 'GET /cart': … })`
  from `src/test/render.tsx`.
- Query by role, label or text (`getByRole('button', { name: /checkout/i })`), never by class or test id
  unless there is no accessible name. Use `userEvent` for interactions and `findBy*` for async UI.
- Cover at least success plus empty or error state. Key user journeys go into `e2e/*.spec.ts` (Playwright).
