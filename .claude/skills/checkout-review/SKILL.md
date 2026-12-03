---
name: checkout-review
description: Checklist for reviewing any change to the cart, checkout, orders or payment step (apps/api/src/cart, apps/api/src/orders, CartPage and order pages). Covers server-side pricing, stock, user scoping, error handling and card data. Use when writing or reviewing such a change, e.g. B-18, B-19, B-20, B-21, B-25.
---

# Checkout review

Check every item against the diff and cite `file:line` for each finding. An item that does not apply
is marked `n/a`, not skipped silently.

## Pricing (server-side)
- [ ] Totals are computed on the server from `product.priceCents` in the database, never from a
      price, total or discount sent by the client.
- [ ] All money is integer cents (`priceCents`, `unitPriceCents`, `totalCents`); no floats, no
      division before display. The web formats with `formatPrice(cents)` only.
- [ ] `OrderItem.unitPriceCents` stores the price at purchase time; later product price changes do
      not change existing orders.

## Quantity and stock
- [ ] Quantities are validated in the DTO with `@IsInt` and `@Min(1)` (B-20); `PATCH` with 0 removes
      the item only where the contract says so (B-10).
- [ ] Checkout checks and decrements stock inside the same `dataSource.transaction`, using only `tx`,
      with an atomic conditional update (`UPDATE … SET stock = stock - :qty WHERE id = :id AND stock >= :qty`),
      not read-modify-save (B-21).
- [ ] Out of stock → `409 Conflict`; nothing is written (no order, stock unchanged, cart kept).
- [ ] The cart is cleared in the same transaction that creates the order.

## Ownership and auth
- [ ] Every cart and order route has `JwtAuthGuard`; the user id comes from `user.sub`, never from the
      body or params.
- [ ] Queries are scoped in the `where` (`{ id, userId }`); another user's order returns 404.
- [ ] Order status changes (B-18) follow the allowed transitions only, and only admins can set them.
      Any change to roles or guards → `escalate`.

## Errors and UI
- [ ] Empty cart → 400, unknown product or order → 404, invalid input → 400, stock → 409. Messages are
      short and generic: no stack traces, SQL or internal ids.
- [ ] The checkout button is disabled while `isPending`, so a double click cannot create two orders.
- [ ] After checkout the web invalidates `['cart']` and `['orders']`; errors are shown with
      `role="alert"`.

## Payment (B-19, mock only)
- [ ] No real payment provider, SDK, secret key or network call. Adding one is out of scope → `escalate`.
- [ ] Card number, CVC and expiry are never stored, logged, returned in a response or put in an
      error message; only a status such as `PAID` is saved.
- [ ] No webhook exists in this repo. A change that adds one → `escalate`.

## Tests that must exist
- [ ] Unit: total calculation, stock conflict (409) and empty cart (400).
- [ ] E2E (`test/*.e2e-spec.ts`): 401 without token, 400 on invalid quantity, 409 on out of stock with
      stock unchanged, 404 for another user's order.
- [ ] UI e2e `e2e/shop.spec.ts` still passes when the purchase journey changes.

## Output
Findings tagged `[blocker]` (wrong money, oversell, IDOR, card data stored), `[major]` or `[nit]`,
then one line: `CHECKOUT: PASS` or `CHECKOUT: FAIL` (FAIL on any blocker).
