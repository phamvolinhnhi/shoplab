import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { ProductSwatch } from '../components/ProductSwatch';
import { formatPrice } from '../lib/format';

export function CartPage() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    data: cart,
    isLoading,
    error,
  } = useQuery({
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
        <Link to="/login" className="font-semibold underline">
          log in
        </Link>{' '}
        to see your cart.
      </p>
    );
  if (isLoading) return <p className="text-muted">Loading cart…</p>;
  if (error || !cart)
    return (
      <p role="alert" className="text-danger">
        Could not load your cart.
      </p>
    );
  if (cart.items.length === 0)
    return (
      <div className="flex flex-col items-start gap-3">
        <p>Your cart is empty.</p>
        <Link to="/" className="font-semibold underline">
          Browse products
        </Link>
      </div>
    );

  const actionError = checkout.error ?? remove.error;
  return (
    <section className="flex flex-col gap-7">
      <h1 className="text-3xl font-extrabold tracking-tight">Cart</h1>
      <div className="flex flex-wrap items-start gap-10">
        <ul className="min-w-0 flex-[999_1_480px]">
          {cart.items.map((item) => (
            <li key={item.id} className="flex items-center gap-5 border-b border-line py-4.5">
              <ProductSwatch product={item.product} size="sm" />
              <div className="flex grow flex-col gap-0.5">
                <span className="font-bold">{item.product.name}</span>
                <span className="text-sm text-muted">Qty {item.quantity}</span>
              </div>
              <span className="font-bold">{formatPrice(item.quantity * item.product.priceCents)}</span>
              <button
                type="button"
                className="px-1 py-3 text-sm text-muted underline transition-colors duration-150 motion-reduce:transition-none hover:text-ink disabled:opacity-40"
                disabled={remove.isPending}
                onClick={() => remove.mutate(item.productId)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <section
          aria-label="Order summary"
          className="flex flex-[1_1_280px] flex-col gap-5 rounded-2xl bg-surface p-7"
        >
          <p className="flex justify-between text-lg font-extrabold">
            <span>Total</span>
            <span>{formatPrice(cart.totalCents)}</span>
          </p>
          <button
            type="button"
            className="h-13 rounded-full bg-ink font-bold text-white hover:bg-ink/90 disabled:opacity-40 transition duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
            disabled={checkout.isPending}
            onClick={() => checkout.mutate()}
          >
            Place order
          </button>
          {actionError && (
            <p role="alert" className="text-danger">
              {actionError.message}
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
