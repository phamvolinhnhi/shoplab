import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { tokenStore } from '../api/client';
import { mockFetch, renderWithProviders } from '../test/render';
import { CartPage } from './CartPage';

describe('CartPage', () => {
  it('asks guests to log in', () => {
    renderWithProviders(<CartPage />);
    expect(screen.getByText(/to see your cart/)).toBeInTheDocument();
  });

  it('shows items and total for logged-in users', async () => {
    tokenStore.set('fake-token');
    mockFetch({
      'GET /cart': {
        totalCents: 39800,
        items: [
          {
            id: 1,
            productId: 1,
            quantity: 2,
            product: { id: 1, name: 'Classic T-Shirt', slug: 'x', description: '', priceCents: 19900, imageUrl: null, stock: 5 },
          },
        ],
      },
    });
    renderWithProviders(<CartPage />);
    expect(await screen.findByText('Classic T-Shirt')).toBeInTheDocument();
    expect(screen.getByText('Total: $398.00')).toBeInTheDocument();
  });
});
