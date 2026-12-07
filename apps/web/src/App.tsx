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
    `transition-colors duration-150 motion-reduce:transition-none hover:text-ink ${isActive ? 'font-bold text-ink' : 'text-muted'}`;
  const pill = `rounded-full border-2 border-ink px-4.5 py-2 font-semibold hover:bg-ink hover:text-white transition duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100`;

  return (
    <header>
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-7 gap-y-3 px-5 py-5 sm:px-8">
        <Link to="/" className="mr-auto text-2xl font-extrabold tracking-tight">
          shoplab
        </Link>
        <NavLink to="/" end className={link}>
          Products
        </NavLink>
        {isLoggedIn && (
          <NavLink to="/orders" className={link}>
            Orders
          </NavLink>
        )}
        <NavLink to="/cart" className={(s) => `${link(s)} flex items-center gap-2`}>
          Cart
          <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-white">
            {count}
            <span className="sr-only"> {count === 1 ? 'item' : 'items'}</span>
          </span>
        </NavLink>
        {isLoggedIn ? (
          <button
            type="button"
            className={pill}
            onClick={() => {
              logout();
              queryClient.clear();
            }}
          >
            Log out
          </button>
        ) : (
          <NavLink to="/login" className={pill}>
            Log in
          </NavLink>
        )}
      </nav>
    </header>
  );
}

export function App() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-5xl px-5 pt-2 pb-24 sm:px-8">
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
