import { Platform } from 'react-native';
import type {
  Client,
  CompatibleMotorcycle,
  Product,
  Schedule,
  SchedulePickupMode,
  TokenResponse,
  Unit,
  User,
} from './types';

const TOKEN_STORAGE_KEY = 'mg_motos_access_token';

function resolveBaseUrl(): string {
  const fromEnv =
    typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL
      ? process.env.EXPO_PUBLIC_API_URL.trim()
      : '';
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  if (Platform.OS === 'web') return '/api/v1';
  return 'https://borracharia-oficina.vercel.app/api/v1';
}

export const API_BASE_URL = resolveBaseUrl();

let memoryToken: string | null = null;

export function getStoredToken(): string | null {
  if (memoryToken) return memoryToken;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      memoryToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
      return memoryToken;
    } catch {
      return null;
    }
  }
  return null;
}

export function setStoredToken(token: string | null): void {
  memoryToken = token;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Erro HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export const ApiModel = {
  checkHealth: () =>
    request<{ status: string; database: string; runtime?: string }>('/health'),

  loginWithGoogle: (credential: string) =>
    request<TokenResponse>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    }),

  loginLocal: (username: string, password: string) =>
    request<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  me: () => request<User>('/auth/me'),

  listUnits: () => request<Unit[]>('/units'),

  listProducts: (unitId: string, q?: string) => {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return request<{ items: Product[]; total: number }>(`/units/${unitId}/inventory/products${qs}`);
  },

  createProduct: (
    unitId: string,
    payload: {
      name: string;
      category: Product['category'];
      sku?: string | null;
      sale_price: string;
      cost_price?: string;
      initial_stock?: number;
      min_stock_quantity?: number;
      photo_url?: string | null;
      compatible_motorcycles?: CompatibleMotorcycle[];
    }
  ) =>
    request<Product>(`/units/${unitId}/inventory/products`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listSchedules: (unitId: string) =>
    request<{ items: Schedule[]; total: number }>(`/units/${unitId}/schedules`),

  createSchedule: (
    unitId: string,
    payload: {
      client_id: string;
      scheduled_date: string;
      scheduled_time: string;
      service_description: string;
      pickup_mode: SchedulePickupMode;
      pickup_address?: string | null;
    }
  ) =>
    request<Schedule>(`/units/${unitId}/schedules`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listClients: (q?: string) => {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return request<{ items: Client[]; total: number }>(`/clients${qs}`);
  },

  createClient: (payload: { full_name: string; phone?: string | null; nickname?: string | null }) =>
    request<Client>('/clients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
