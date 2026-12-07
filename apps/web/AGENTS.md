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
- Tokens live in `@theme` in `src/index.css` (Owner-approved "swatch" direction, 06/12/2026).
  Use them, not Tailwind's default palette; a new token needs an Owner-approved redesign
  (`frontend-design` skill), which then updates this list.
  - Color: page `bg-mist`, panels `bg-surface`, text and primary buttons `ink` (`text-white` on `bg-ink`), secondary text
    `text-muted` (only on mist/surface), dividers `border-line`, input borders `border-field`,
    errors and "Out of stock" `text-danger`.
  - Products have no photos: a product without `imageUrl` shows a swatch tile
    (`bg-swatch-{sky,sage,blush,butter,lilac,mint}`, chosen by `product.id % 6`, `bg-swatch-empty`
    when out of stock) with the name set large inside. Only `text-ink` on swatches.
  - Radius by role: controls (buttons, inputs, pills) `rounded-full`, swatch tiles `rounded-3xl`,
    panels `rounded-2xl`, list rows none. No shadows, no card borders.
  - Type: Nunito (`font-sans`, the default). Page `h1` `text-3xl font-extrabold tracking-tight`,
    body `text-base`, secondary `text-sm`, badges `text-xs`. Use Tailwind's scale, not arbitrary
    sizes (`text-[15px]`). Sentence case, no all-caps labels.
  - Motion, only in answer to the user: `transition-colors duration-150` on hover, buttons press
    with `active:scale-[0.98]`, product tiles lift on hover. Every one has a `motion-reduce:` off
    switch. No motion on page load.
  - Focus: the browser's default ring for now (custom focus states are backlog B-26).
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
