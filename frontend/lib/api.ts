import { Order, Product, User, CreateOrderData } from './types';

let BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

// Self-healing URL logic
if (BASE_URL && !BASE_URL.startsWith('http')) {
  BASE_URL = `https://${BASE_URL}`;
}
if (BASE_URL && !BASE_URL.endsWith('/api')) {
  BASE_URL = `${BASE_URL.replace(/\/$/, '')}/api`;
}

const API_BASE_URL = BASE_URL;
const AUTH_STORAGE_KEY = 'food-ordering-auth';
const CSRF_COOKIE = 'fo_csrf';

function readCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${CSRF_COOKIE}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.split('=')[1] || '');
  } catch {
    return match.split('=')[1] || null;
  }
}

function clearLegacyAuthStorage() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {}
}

async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isStateChanging = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const csrf = isStateChanging ? readCsrfToken() : null;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type');
  let data: unknown;

  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    throw new Error(`Server returned non-JSON response (${response.status}). The backend might be down or misconfigured. ${text ? '' : ''}`);
  }

  if (!response.ok) {
    // If the server says unauthorized, drop any stale legacy localStorage auth.
    if (response.status === 401) {
      clearLegacyAuthStorage();
    }
    const errorData = data as { error?: string };
    throw new Error(errorData?.error || `Request failed with status ${response.status}`);
  }

  return data as T;
}

export const api = {
  auth: {
    register: (data: { name: string; phone: string; password: string; address?: string }) =>
      apiRequest<{ user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
    login: (data: { phone: string; password: string }) =>
      apiRequest<{ user: User }>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    logout: () =>
      apiRequest<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
    getMe: () =>
      apiRequest<{ user: User }>('/auth/me'),
    getHealth: () =>
      apiRequest<{ status: string; timestamp: string }>('/health'),
    deleteAccount: (password: string) =>
      apiRequest<{ message: string }>('/auth/profile', { method: 'DELETE', body: JSON.stringify({ password }) }),
  },
  products: {
    getAll: (category?: string) =>
      apiRequest<{ products: Product[] }>(`/products${category ? `?category=${category}` : ''}`),
    getById: (id: number) =>
      apiRequest<{ product: Product }>(`/products/${id}`),
    create: (data: Partial<Product>) =>
      apiRequest<{ product: Product }>('/products', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: Partial<Product>) =>
      apiRequest<{ product: Product }>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) =>
      apiRequest<{ message: string }>(`/products/${id}`, { method: 'DELETE' }),
  },
  orders: {
    create: (data: CreateOrderData) =>
      apiRequest<{ order: Order }>('/orders', { method: 'POST', body: JSON.stringify(data) }),
    getAll: () =>
      apiRequest<{ orders: Order[] }>('/orders'),
    getMyOrders: () =>
      apiRequest<{ orders: Order[] }>('/orders/my'),
    getById: (id: number) =>
      apiRequest<{ order: Order }>(`/orders/${id}`),
    updateStatus: (id: number, status: string, reason?: string) =>
      apiRequest<{ order: Order }>(`/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status, reason }) }),
    getStats: () =>
      apiRequest<{ stats: { total_orders: number; total_revenue: number } }>('/orders/stats'),
  },
  users: {
    getAll: () =>
      apiRequest<{ users: User[] }>('/auth/users'),
    create: (data: Partial<User> & { password?: string }) =>
      apiRequest<{ user: User }>('/auth/users', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: Partial<User>) =>
      apiRequest<{ user: User }>(`/auth/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (id: number) =>
      apiRequest<{ message: string }>(`/auth/users/${id}`, { method: 'DELETE' }),
  },
};

export default api;
