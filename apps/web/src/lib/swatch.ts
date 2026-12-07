import type { Product } from '../api/client';

// Full class names (not built from parts) so Tailwind can find them.
const SWATCHES = [
  'bg-swatch-sky',
  'bg-swatch-sage',
  'bg-swatch-blush',
  'bg-swatch-butter',
  'bg-swatch-lilac',
  'bg-swatch-mint',
] as const;

/** Tile color for a product without a photo: fixed per product, grey when out of stock. */
export function swatchClass(product: Pick<Product, 'id' | 'stock'>): string {
  if (product.stock <= 0) return 'bg-swatch-empty';
  return SWATCHES[product.id % SWATCHES.length];
}
