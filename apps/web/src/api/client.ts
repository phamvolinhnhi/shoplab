export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  priceCents: number;
  imageUrl: string | null;
  stock: number;
}

export interface CartItem {
  id: number;
  productId: number;
  quantity: number;
  product: Product;
}

export interface Cart {
  items: CartItem[];
  totalCents: number;
}

export interface OrderItem {
  id: number;
  productId: number;
  quantity: number;
  unitPriceCents: number;
  product: Product;
}

export interface Order {
  id: number;
  status: 'PENDING' | 'PAID' | 'SHIPPED' | 'CANCELLED';
  totalCents: number;
  createdAt: string;
  items: OrderItem[];
}

const TOKEN_KEY = 'shoplab.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = Array.isArray(body.message) ? body.message.join(', ') : body.message;
    throw new ApiError(res.status, msg ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  products: () => request<Product[]>('/products'),
  product: (slug: string) => request<Product>(`/products/${slug}`),
  login: (email: string, password: string) =>
    request<{ accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, name: string, password: string) =>
    request<{ accessToken: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, name, password }),
    }),
  cart: () => request<Cart>('/cart'),
  addToCart: (productId: number, quantity = 1) =>
    request<Cart>('/cart/items', { method: 'POST', body: JSON.stringify({ productId, quantity }) }),
  removeFromCart: (productId: number) =>
    request<Cart>(`/cart/items/${productId}`, { method: 'DELETE' }),
  checkout: () => request<Order>('/orders/checkout', { method: 'POST' }),
  orders: () => request<Order[]>('/orders'),
};
