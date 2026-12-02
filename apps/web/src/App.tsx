import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, NavLink, Route, Routes } from 'react-router';
import { api } from './api/client';
import { useAuth } from './auth';
import { CartPage } from './pages/CartPage';
import { LoginPage } from './pages/LoginPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductListPage } from './pages/ProductListPage';

function Header() {
  const { isLoggedIn, logout } = useAuth();
  const queryClient = useQueryClient();
  const { data: cart } = useQuery({ queryKey: ['cart'], queryFn: api.cart, enabled: isLoggedIn });
  const count = cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;
  const link = ({ isActive }: { isActive: boolean }) =>
    isActive ? 'font-semibold text-stone-900' : 'text-stone-600 hover:text-stone-900';

  return (
    <header className="border-b border-stone-200 bg-white">
      <nav className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
        <Link to="/" className="text-lg font-bold tracking-tight">
          ShopLab
        </Link>
        <NavLink to="/" end className={link}>
          Products
        </NavLink>
        {isLoggedIn && (
          <NavLink to="/orders" className={link}>
            Orders
          </NavLink>
        )}
        <div className="ml-auto flex items-center gap-4">
          <NavLink to="/cart" className={link}>
            Cart ({count})
          </NavLink>
          {isLoggedIn ? (
            <button
              className="text-stone-600 hover:text-stone-900"
              onClick={() => {
                logout();
                queryClient.clear();
              }}
            >
              Log out
            </button>
          ) : (
            <NavLink to="/login" className={link}>
              Log in
            </NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}

export function App() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Routes>
          <Route path="/" element={<ProductListPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
