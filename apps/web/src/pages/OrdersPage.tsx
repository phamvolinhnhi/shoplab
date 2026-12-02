import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { formatPrice } from '../lib/format';

export function OrdersPage() {
  const { isLoggedIn } = useAuth();
  const { data: orders, isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: api.orders,
    enabled: isLoggedIn,
  });

  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (isLoading || !orders) return <p>Loading orders…</p>;
  if (orders.length === 0) return <p>No orders yet.</p>;

  return (
    <section>
      <h1 className="mb-6 text-2xl font-bold">My orders</h1>
      <ul className="space-y-4">
        {orders.map((o) => (
          <li key={o.id} className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex justify-between">
              <span className="font-medium">Order #{o.id}</span>
              <span className="rounded bg-stone-100 px-2 py-0.5 text-sm">{o.status}</span>
            </div>
            <p className="mt-1 text-sm text-stone-500">
              {new Date(o.createdAt).toLocaleString()} · {o.items.length} item(s) ·{' '}
              {formatPrice(o.totalCents)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
