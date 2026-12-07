import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockFetch, renderWithProviders } from '../test/render';
import { ProductListPage } from './ProductListPage';

const product = (over: object) => ({
  id: 1,
  name: 'Classic T-Shirt',
  slug: 'classic-t-shirt',
  description: 'Cotton tee, unisex fit.',
  priceCents: 19900,
  imageUrl: null,
  stock: 5,
  ...over,
});

describe('ProductListPage', () => {
  it('renders products as links with price, and marks out-of-stock ones', async () => {
    mockFetch({
      'GET /products': [product({}), product({ id: 2, name: 'Wallet', slug: 'wallet', priceCents: 34900, stock: 0 })],
    });
    renderWithProviders(<ProductListPage />);

    expect(await screen.findByRole('link', { name: /Classic T-Shirt/ })).toHaveAttribute(
      'href',
      '/products/classic-t-shirt',
    );
    expect(screen.getByText('$199.00')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Wallet/ })).toHaveTextContent('Out of stock');
  });

  it('shows empty state', async () => {
    mockFetch({ 'GET /products': [] });
    renderWithProviders(<ProductListPage />);
    expect(await screen.findByText('No products yet.')).toBeInTheDocument();
  });

  it('shows an error when products cannot be loaded', async () => {
    mockFetch({});
    renderWithProviders(<ProductListPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load products.');
  });
});
