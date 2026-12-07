import { Link } from 'react-router';
import type { Product } from '../api/client';
import { formatPrice } from '../lib/format';
import { ProductSwatch } from './ProductSwatch';

export function ProductCard({ product }: { product: Product }) {
  const isSoldOut = product.stock <= 0;
  return (
    <Link to={`/products/${product.slug}`} className="group flex flex-col gap-3.5 rounded-3xl">
      <ProductSwatch product={product} size="md" />
      <div className="flex justify-between gap-3 px-1 text-[15px]">
        {isSoldOut ? (
          <span className="text-danger">Out of stock</span>
        ) : (
          <span className="text-muted group-hover:text-ink">{product.description}</span>
        )}
        <span className={`font-bold whitespace-nowrap ${isSoldOut ? 'text-muted' : ''}`}>
          {formatPrice(product.priceCents)}
        </span>
      </div>
    </Link>
  );
}
