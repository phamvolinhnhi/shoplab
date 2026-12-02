import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { ProductCard } from '../components/ProductCard';

// NOTE: no search / category filter / pagination yet -> backlog items.
export function ProductListPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['products'], queryFn: api.products });

  if (isLoading) return <p>Loading products…</p>;
  if (error) return <p className="text-red-600">Could not load products.</p>;

  return (
    <section>
      <h1 className="mb-6 text-2xl font-bold">Products</h1>
      {data!.length === 0 ? (
        <p>No products yet.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {data!.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  );
}
