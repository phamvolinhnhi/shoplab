import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { ProductSwatch } from '../components/ProductSwatch';
import { formatPrice } from '../lib/format';

export function ProductDetailPage() {
  const { slug = '' } = useParams();
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: product, isLoading, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api.product(slug),
  });
  const add = useMutation({
    mutationFn: (productId: number) => api.addToCart(productId, 1),
    onSuccess: (cart) => queryClient.setQueryData(['cart'], cart),
  });

  if (isLoading) return <p className="text-muted">Loading…</p>;
  if (error || !product)
    return (
      <p role="alert" className="text-danger">
        Product not found.
      </p>
    );

  const isSoldOut = product.stock <= 0;
  return (
    <article className="grid items-center gap-12 md:grid-cols-2">
      <ProductSwatch product={product} size="lg" />
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-extrabold tracking-tight">{product.name}</h1>
        <p className="text-2xl font-bold">{formatPrice(product.priceCents)}</p>
        <p className="text-muted">{product.description}</p>
        <p className={`text-sm font-semibold ${isSoldOut ? 'text-danger' : ''}`}>
          {isSoldOut ? 'Out of stock' : `${product.stock} in stock`}
        </p>
        <div className="mt-3">
          <button
            type="button"
            className="h-12 rounded-full bg-ink px-7 font-bold text-white hover:bg-ink/90 disabled:opacity-40 transition duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
            disabled={isSoldOut || add.isPending}
            onClick={() => (isLoggedIn ? add.mutate(product.id) : navigate('/login'))}
          >
            {add.isSuccess ? 'Added to cart' : 'Add to cart'}
          </button>
        </div>
        {add.error && (
          <p role="alert" className="text-danger">
            {add.error.message}
          </p>
        )}
      </div>
    </article>
  );
}
