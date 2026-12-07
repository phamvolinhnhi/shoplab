import type { Product } from '../api/client';
import { swatchClass } from '../lib/swatch';

const BOX = {
  // Cart row thumbnail, next to the name: decorative.
  sm: 'size-16 shrink-0 rounded-2xl',
  // Product list tile: carries the product's only visible name.
  md: 'aspect-4/3 w-full rounded-3xl transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0',
  // Product detail, under the page's h1 with the same name: decorative.
  lg: 'aspect-square w-full rounded-3xl',
} as const;

const NAME = {
  md: 'items-end p-6 text-3xl/8 font-bold',
  lg: 'items-center justify-center p-8 text-center text-5xl/[1.1] font-extrabold',
} as const;

/** The product's photo or, without one, a colored tile with the name set large. */
export function ProductSwatch({ product, size }: { product: Product; size: keyof typeof BOX }) {
  const isDecorative = size !== 'md';

  if (product.imageUrl) {
    return (
      <img
        src={product.imageUrl}
        alt={isDecorative ? '' : product.name}
        className={`${BOX[size]} object-cover`}
      />
    );
  }
  if (size === 'sm') return <div aria-hidden="true" className={`${BOX.sm} ${swatchClass(product)}`} />;
  return (
    <div
      aria-hidden={isDecorative || undefined}
      className={`flex ${BOX[size]} ${NAME[size]} ${swatchClass(product)}`}
    >
      <span className="max-w-[9ch] tracking-tight text-ink">{product.name}</span>
    </div>
  );
}
