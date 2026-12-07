import { useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router';
import { api, type Order } from '../api/client';
import { useAuth } from '../auth';
import { formatPrice } from '../lib/format';

const STATUS: Record<Order['status'], { label: string; className: string }> = {
  PENDING: { label: 'Pending', className: 'bg-swatch-butter' },
  PAID: { label: 'Paid', className: 'bg-swatch-sage' },
  SHIPPED: { label: 'Shipped', className: 'bg-swatch-sky' },
  CANCELLED: { label: 'Cancelled', className: 'bg-swatch-empty' },
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function OrdersPage() {
  const { isLoggedIn } = useAuth();
  const {
    data: orders,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['orders'],
    queryFn: api.orders,
    enabled: isLoggedIn,
  });

  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (isLoading) return <p className="text-muted">Loading orders…</p>;
  if (error || !orders)
    return (
      <p role="alert" className="text-danger">
        Could not load your orders.
      </p>
    );
  if (orders.length === 0)
    return (
      <div className="flex flex-col items-start gap-3">
        <p>No orders yet.</p>
        <Link to="/" className="font-semibold underline">
          Browse products
        </Link>
      </div>
    );

  return (
    <section className="flex flex-col gap-5">
      <h1 className="text-3xl font-extrabold tracking-tight">Orders</h1>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[15px]">
          <thead className="text-sm text-muted">
            <tr>
              <th className="py-2.5 font-semibold">Order</th>
              <th className="font-semibold">Date</th>
              <th className="font-semibold">Items</th>
              <th className="font-semibold">Status</th>
              <th className="text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => {
              const count = o.items.reduce((n, i) => n + i.quantity, 0);
              const status = STATUS[o.status];
              return (
                <tr key={o.id} className="border-t border-line">
                  <td className="py-4 font-bold">Order {o.id}</td>
                  <td>{formatDate(o.createdAt)}</td>
                  <td>
                    {count} {count === 1 ? 'item' : 'items'}
                  </td>
                  <td>
                    <span className={`rounded-full px-3 py-1 text-[13px] font-bold ${status.className}`}>
                      {status.label}
                    </span>
                  </td>
                  <td className="text-right font-bold">{formatPrice(o.totalCents)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
