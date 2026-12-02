import { expect, test } from '@playwright/test';

// Full user journey through the real UI + API. Needs API on :3000 with seeded DB.
test('guest signs up, adds a product to cart and checks out', async ({ page }) => {
  const email = `e2e-${Date.now()}@shoplab.dev`;

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible();

  await page.getByRole('link', { name: 'Log in' }).click();
  await page.getByRole('button', { name: 'No account? Sign up' }).click();
  await page.getByLabel('Name').fill('E2E Buyer');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('secret123');
  await page.getByRole('button', { name: 'Sign up' }).click();

  await page.getByRole('link', { name: /Classic T-Shirt/ }).click();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('button', { name: 'Added ✓' })).toBeVisible();

  await page.getByRole('link', { name: /Cart/ }).click();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await expect(page.getByRole('heading', { name: 'My orders' })).toBeVisible();
});
