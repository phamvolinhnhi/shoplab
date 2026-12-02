import { Link } from 'react-router';
import type { Product } from '../api/client';
import { formatPrice } from '../lib/format';

export function ProductCard({ product }: { product: Product }) {
  const soldOut = product.stock <= 0;
  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col rounded-xl border border-stone-200 bg-white p-4 transition hover:shadow-md"
    >
      <div className="mb-3 flex aspect-square items-center justify-center rounded-lg bg-stone-100 text-4xl text-stone-400">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" />
        ) : (
          product.name.charAt(0)
        )}
      </div>
      <h3 className="font-medium group-hover:underline">{product.name}</h3>
      <div className="mt-1 flex items-center justify-between">
        <span>{formatPrice(product.priceCents)}</span>
        {soldOut && <span className="text-sm text-red-600">Sold out</span>}
      </div>
    </Link>
  );
}
