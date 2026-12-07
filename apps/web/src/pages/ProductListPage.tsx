import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { ProductCard } from '../components/ProductCard';

// NOTE: no search / category filter / pagination yet -> backlog items.
export function ProductListPage() {
  const { data: products, isLoading, error } = useQuery({ queryKey: ['products'], queryFn: api.products });

  if (isLoading) return <p className="text-muted">Loading products…</p>;
  if (error || !products)
    return (
      <p role="alert" className="text-danger">
        Could not load products.
      </p>
    );

  return (
    <section className="flex flex-col gap-7">
      <h1 className="text-3xl font-extrabold tracking-tight">Shop</h1>
      {products.length === 0 ? (
        <p className="text-muted">No products yet.</p>
      ) : (
        <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  );
}
