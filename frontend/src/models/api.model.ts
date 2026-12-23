import { Platform } from 'react-native';
import type {
  AuthConfig,
  CashMovement,
  CashSummary,
  Client,
  CompatibleMotorcycle,
  FiscalConfig,
  FiscalDocument,
  Product,
  Quote,
  Receivable,
  ReportSummary,
  Schedule,
  SchedulePickupMode,
  TokenResponse,
  Unit,
  UnitModule,
  User,
  UserRole,
  Vehicle,
  WorkOrder,
  WorkOrderItem,
  WorkOrderReceipt,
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

  getAuthConfig: () => request<AuthConfig>('/auth/config'),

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

  listUsers: () => request<User[]>('/users'),

  createUser: (payload: {
    email: string;
    full_name: string;
    role: UserRole;
    unit_id?: string | null;
  }) =>
    request<User>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listUnits: () => request<Unit[]>('/units'),

  listModules: (unitId: string) => request<UnitModule[]>(`/units/${unitId}/modules`),

  updateModule: (unitId: string, moduleCode: string, isEnabled: boolean) =>
    request<UnitModule>(`/units/${unitId}/modules/${moduleCode}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_enabled: isEnabled }),
    }),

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

  listVehicles: () => request<{ items: Vehicle[]; total: number }>('/vehicles'),

  createVehicle: (
    clientId: string,
    payload: { license_plate: string; brand: string; model: string; year?: number | null }
  ) =>
    request<Vehicle>(`/clients/${clientId}/vehicles`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listWorkOrders: (unitId: string) =>
    request<{ items: WorkOrder[]; total: number }>(`/units/${unitId}/work-orders`),

  createWorkOrder: (
    unitId: string,
    payload: {
      client_id: string;
      vehicle_id: string;
      description: string;
      warranty_days?: number | null;
      next_revision_days?: number | null;
      next_revision_date?: string | null;
      next_revision_note?: string | null;
      damage_photos?: string[];
      items?: WorkOrderItem[];
    }
  ) =>
    request<WorkOrder>(`/units/${unitId}/work-orders`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateWorkOrder: (
    unitId: string,
    id: string,
    payload: { status?: string; warranty_days?: number | null; next_revision_note?: string | null }
  ) =>
    request<WorkOrder>(`/units/${unitId}/work-orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getWorkOrderReceipt: (unitId: string, id: string) =>
    request<WorkOrderReceipt>(`/units/${unitId}/work-orders/${id}/receipt`),

  listQuotes: (unitId: string) =>
    request<{ items: Quote[]; total: number }>(`/units/${unitId}/quotes`),

  createQuote: (
    unitId: string,
    payload: {
      client_id: string;
      vehicle_id: string;
      description: string;
      valid_until?: string | null;
      items?: WorkOrderItem[];
    }
  ) =>
    request<Quote>(`/units/${unitId}/quotes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateQuoteStatus: (unitId: string, id: string, status: string) =>
    request<Quote>(`/units/${unitId}/quotes/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getCashSummary: (unitId: string) => request<CashSummary>(`/units/${unitId}/cash/summary`),

  addCashMovement: (
    unitId: string,
    payload: {
      movement_type: 'INFLOW' | 'OUTFLOW';
      category: string;
      payment_method: string;
      amount: number;
      description: string;
    }
  ) =>
    request<CashMovement>(`/units/${unitId}/cash/movements`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listReceivables: (unitId: string) =>
    request<{ items: Receivable[]; total: number }>(`/units/${unitId}/receivables`),

  createReceivable: (
    unitId: string,
    payload: {
      client_id?: string | null;
      customer_name?: string | null;
      customer_phone?: string | null;
      original_amount: number;
      due_date: string;
      description: string;
    }
  ) =>
    request<Receivable>(`/units/${unitId}/receivables`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  payReceivable: (
    unitId: string,
    id: string,
    payload: { amount: number; payment_method: string; notes?: string | null }
  ) =>
    request<{ receivable: Receivable; payment_id: string; cash_movement_id: string }>(
      `/units/${unitId}/receivables/${id}/payments`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  getReportSummary: (unitId: string) => request<ReportSummary>(`/units/${unitId}/reports/summary`),

  getFiscalConfig: (unitId: string) => request<FiscalConfig>(`/units/${unitId}/fiscal/config`),

  saveFiscalConfig: (unitId: string, payload: Partial<FiscalConfig>) =>
    request<FiscalConfig>(`/units/${unitId}/fiscal/config`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listFiscalDocuments: (unitId: string) =>
    request<{ items: FiscalDocument[]; total: number }>(`/units/${unitId}/fiscal/documents`),

  aiChat: (unitId: string, message: string, screenContext: string, extraContext?: string) =>
    request<{ reply: string; model: string }>(`/units/${unitId}/ai/chat`, {
      method: 'POST',
      body: JSON.stringify({
        message,
        screen_context: screenContext,
        extra_context: extraContext,
      }),
    }),

  aiPurchaseForecast: (unitId: string) =>
    request<{
      recommendations: {
        product_id: string;
        name: string;
        current_stock: number;
        min_stock: number;
        suggested_qty: number;
      }[];
      reply: string;
      model: string;
    }>(`/units/${unitId}/ai/purchase-forecast`, { method: 'POST' }),
};
