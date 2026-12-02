import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { formatPrice } from '../lib/format';

export function CartPage() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: cart, isLoading } = useQuery({
    queryKey: ['cart'],
    queryFn: api.cart,
    enabled: isLoggedIn,
  });
  const remove = useMutation({
    mutationFn: api.removeFromCart,
    onSuccess: (c) => queryClient.setQueryData(['cart'], c),
  });
  const checkout = useMutation({
    mutationFn: api.checkout,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      navigate('/orders');
    },
  });

  if (!isLoggedIn)
    return (
      <p>
        Please{' '}
        <Link to="/login" className="underline">
          log in
        </Link>{' '}
        to see your cart.
      </p>
    );
  if (isLoading || !cart) return <p>Loading cart…</p>;
  if (cart.items.length === 0) return <p>Your cart is empty.</p>;

  return (
    <section>
      <h1 className="mb-6 text-2xl font-bold">Cart</h1>
      <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
        {cart.items.map((item) => (
          <li key={item.id} className="flex items-center gap-4 p-4">
            <span className="flex-1">{item.product.name}</span>
            <span className="text-stone-500">× {item.quantity}</span>
            <span className="w-24 text-right">
              {formatPrice(item.quantity * item.product.priceCents)}
            </span>
            <button
              className="text-sm text-red-600 hover:underline"
              onClick={() => remove.mutate(item.productId)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-center justify-end gap-6">
        <span className="text-lg font-semibold">Total: {formatPrice(cart.totalCents)}</span>
        <button
          className="rounded-lg bg-stone-900 px-5 py-2.5 text-white disabled:opacity-40"
          disabled={checkout.isPending}
          onClick={() => checkout.mutate()}
        >
          Checkout
        </button>
      </div>
      {checkout.error && <p className="mt-2 text-right text-red-600">{checkout.error.message}</p>}
    </section>
  );
}
