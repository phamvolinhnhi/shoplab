import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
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
    mutationFn: () => api.addToCart(product!.id, 1),
    onSuccess: (cart) => queryClient.setQueryData(['cart'], cart),
  });

  if (isLoading) return <p>Loading…</p>;
  if (error || !product) return <p className="text-red-600">Product not found.</p>;

  const soldOut = product.stock <= 0;
  return (
    <article className="grid gap-8 md:grid-cols-2">
      <div className="flex aspect-square items-center justify-center rounded-xl bg-stone-100 text-7xl text-stone-400">
        {product.name.charAt(0)}
      </div>
      <div>
        <h1 className="text-3xl font-bold">{product.name}</h1>
        <p className="mt-2 text-xl">{formatPrice(product.priceCents)}</p>
        <p className="mt-4 text-stone-600">{product.description}</p>
        <p className="mt-2 text-sm text-stone-500">
          {soldOut ? 'Out of stock' : `${product.stock} in stock`}
        </p>
        <button
          className="mt-6 rounded-lg bg-stone-900 px-5 py-2.5 text-white disabled:opacity-40"
          disabled={soldOut || add.isPending}
          onClick={() => (isLoggedIn ? add.mutate() : navigate('/login'))}
        >
          {add.isSuccess ? 'Added ✓' : 'Add to cart'}
        </button>
        {add.error && <p className="mt-2 text-red-600">{add.error.message}</p>}
      </div>
    </article>
  );
}
