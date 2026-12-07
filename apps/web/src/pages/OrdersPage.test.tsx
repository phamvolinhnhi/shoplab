import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { tokenStore } from '../api/client';
import { mockFetch, renderWithProviders } from '../test/render';
import { OrdersPage } from './OrdersPage';

const product = { id: 1, name: 'Classic T-Shirt', slug: 'x', description: '', priceCents: 19900, imageUrl: null, stock: 5 };

describe('OrdersPage', () => {
  it('lists orders with status, item count and total', async () => {
    tokenStore.set('fake-token');
    mockFetch({
      'GET /orders': [
        {
          id: 12,
          status: 'PAID',
          totalCents: 39800,
          createdAt: '2026-12-03T10:00:00.000Z',
          items: [{ id: 1, productId: 1, quantity: 2, unitPriceCents: 19900, product }],
        },
      ],
    });
    renderWithProviders(<OrdersPage />);

    const row = (await screen.findByText('Order 12')).closest('tr');
    expect(row).toHaveTextContent('Paid');
    expect(row).toHaveTextContent('2 items');
    expect(row).toHaveTextContent('$398.00');
  });

  it('shows the empty state with a way back to the shop', async () => {
    tokenStore.set('fake-token');
    mockFetch({ 'GET /orders': [] });
    renderWithProviders(<OrdersPage />);
    expect(await screen.findByText('No orders yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/');
  });

  it('shows an error instead of loading forever when orders fail', async () => {
    tokenStore.set('fake-token');
    mockFetch({});
    renderWithProviders(<OrdersPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your orders.');
  });
});
