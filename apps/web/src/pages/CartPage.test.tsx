import { screen, within } from '@testing-library/react';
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
    expect(screen.getByText('Qty 2')).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'Order summary' });
    expect(within(summary).getByText('$398.00')).toBeInTheDocument();
    expect(within(summary).getByRole('button', { name: 'Place order' })).toBeEnabled();
  });

  it('shows the empty state with a way back to the shop', async () => {
    tokenStore.set('fake-token');
    mockFetch({ 'GET /cart': { totalCents: 0, items: [] } });
    renderWithProviders(<CartPage />);
    expect(await screen.findByText('Your cart is empty.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/');
  });

  it('shows an error instead of loading forever when the cart fails', async () => {
    tokenStore.set('fake-token');
    mockFetch({});
    renderWithProviders(<CartPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your cart.');
  });
});
