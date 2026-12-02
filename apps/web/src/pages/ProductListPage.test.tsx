import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockFetch, renderWithProviders } from '../test/render';
import { ProductListPage } from './ProductListPage';

const product = (over: object) => ({
  id: 1,
  name: 'Classic T-Shirt',
  slug: 'classic-t-shirt',
  description: '',
  priceCents: 19900,
  imageUrl: null,
  stock: 5,
  ...over,
});

describe('ProductListPage', () => {
  it('renders products with price and sold-out badge', async () => {
    mockFetch({
      'GET /products': [product({}), product({ id: 2, name: 'Wallet', slug: 'wallet', priceCents: 34900, stock: 0 })],
    });
    renderWithProviders(<ProductListPage />);

    expect(await screen.findByText('Classic T-Shirt')).toBeInTheDocument();
    expect(screen.getByText('$199.00')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
  });

  it('shows empty state', async () => {
    mockFetch({ 'GET /products': [] });
    renderWithProviders(<ProductListPage />);
    expect(await screen.findByText('No products yet.')).toBeInTheDocument();
  });
});
