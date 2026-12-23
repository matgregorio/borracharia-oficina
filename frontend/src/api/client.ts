import { executeBrowserMockRequest, isClientMockApiEnabled } from './mockEngine';
import type {
  AuthConfigResponse,
  ClientCreateRequest,
  ClientDetailResponse,
  ClientResponse,
  ClientUpdateRequest,
  ErrorResponse,
  GoogleLoginRequest,
  InventoryAlertsResponse,
  ProductPriceHistoryResponse,
  AiPurchaseForecastResponse,
  LoginRequest,
  PaginatedClientsResponse,
  PaginatedProductsResponse,
  PaginatedStockMovementsResponse,
  PaginatedVehiclesResponse,
  PaymentMethodCreateRequest,
  PaymentMethodResponse,
  ProductCategory,
  ProductCreateRequest,
  ProductResponse,
  ProductUpdateRequest,
  PurchaseEntryRequest,
  StockAdjustmentRequest,
  StockMovementResponse,
  StockMovementType,
  SupplierCreateRequest,
  SupplierResponse,
  SupplierUpdateRequest,
  TireCondition,
  TokenResponse,
  UnitModuleResponse,
  UnitModuleUpdateRequest,
  UnitResponse,
  UserCreateRequest,
  UserProfile,
  UserResponse,
  UserUpdateRequest,
  VehicleCreateRequest,
  VehicleResponse,
  VehicleType,
  VehicleUpdateRequest,
  WorkOrderStatus,
  QuoteStatus,
  WorkOrderResponse,
  WorkOrderCreateRequest,
  WorkOrderUpdateRequest,
  WorkOrderStatusUpdateRequest,
  WorkOrderItemCreateRequest,
  WorkOrderChecklistResponse,
  WorkOrderChecklistSaveRequest,
  PaginatedWorkOrdersResponse,
  QuoteResponse,
  QuoteCreateRequest,
  QuoteUpdateRequest,
  PaginatedQuotesResponse,
  WhatsAppGenerateRequest,
  WhatsAppMessageResponse,
  OpenCashRegisterRequest,
  CashMovementResponse,
  CreateCashMovementRequest,
  CloseCashRegisterRequest,
  CashRegisterCloseResponse,
  CashRegisterResponse,
  PaginatedCashRegistersResponse,
  ReceivableStatus,
  CreateReceivableRequest,
  ReceivablePaymentResponse,
  ReceivableResponse,
  CreateReceivablePaymentRequest,
  PaginatedReceivablesResponse,
  WorkOrderReceiptResponse,
  ReceivablePaymentReceiptResponse,
  CashSummaryReportResponse,
  DreReportResponse,
  ReceivablesReportResponse,
  ScheduleStatus,
  ScheduleCreateRequest,
  ScheduleUpdateRequest,
  ScheduleResponse,
  ScheduleListResponse,
  ScheduleConvertToWorkOrderResponse,
  ScheduleWhatsAppMessageResponse,
  FiscalDocumentType,
  FiscalDocumentStatus,
  FiscalUnitConfigResponse,
  FiscalUnitConfigUpdateRequest,
  FiscalEnvironmentUpdateRequest,
  FiscalEmitRequest,
  FiscalCancelRequest,
  FiscalDocumentDetailResponse,
  PaginatedFiscalDocumentsResponse,
} from './schema';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors?: { field: string; message: string }[] | null;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: { field: string; message: string }[] | null
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export type AiActionType =
  | 'CREATE_CLIENT'
  | 'CREATE_VEHICLE'
  | 'CREATE_SCHEDULE'
  | 'CREATE_WORK_ORDER'
  | 'CREATE_QUOTE'
  | 'CREATE_CASH_MOVEMENT';

export interface AiLineItemData {
  item_type?: 'SERVICE' | 'PRODUCT';
  name: string;
  quantity?: number;
  unit_price?: number;
}

export interface AiProposedAction {
  action_type: AiActionType;
  summary: string;
  data: Record<string, unknown>;
}

export interface AiChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiInterpretResponse {
  transcript: string;
  assistant_message: string;
  actions: AiProposedAction[];
  needs_clarification: boolean;
  provider: 'gemini' | 'local_nlp';
  form_fill?: Record<string, unknown> | null;
  screen_id?: string | null;
}

export interface AiExecutedItem {
  action_type: AiActionType;
  id: string;
  title: string;
  subtitle: string;
  route: string;
}

export interface AiExecuteResponse {
  assistant_message: string;
  created: AiExecutedItem[];
}

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'oficina_access_token',
  REFRESH_TOKEN: 'oficina_refresh_token',
  USER_PROFILE: 'oficina_user_profile',
  ACTIVE_UNIT_ID: 'oficina_active_unit_id',
} as const;

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL as string | undefined) || '/api/v1';

let refreshPromise: Promise<TokenResponse | null> | null = null;
let onSessionExpiredCallback: (() => void) | null = null;

export function setOnSessionExpired(cb: (() => void) | null): void {
  onSessionExpiredCallback = cb;
}

export function getAccessToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
}

export function saveTokens(tokenData: TokenResponse): void {
  localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, tokenData.access_token);
  localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, tokenData.refresh_token);
  localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(tokenData.user));
}

export function clearTokens(): void {
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
}

function buildUrl(path: string, query?: Record<string, string | number | boolean | undefined>): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = API_BASE_URL.endsWith('/') ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
  const fullPath = cleanPath.startsWith('/api/v1')
    ? `${base}${cleanPath.slice('/api/v1'.length)}`
    : `${base}${cleanPath}`;

  if (!query) return fullPath;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') {
      params.append(k, String(v));
    }
  }
  const qs = params.toString();
  return qs ? `${fullPath}?${qs}` : fullPath;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  try {
    const data = (await response.json()) as Partial<ErrorResponse>;
    if (data && typeof data.message === 'string') {
      return new ApiError(
        response.status,
        data.code || `HTTP_${response.status}`,
        data.message,
        data.field_errors
      );
    }
  } catch {
    // fallback below
  }

  if (response.status >= 500) {
    return new ApiError(
      response.status,
      'SERVER_ERROR',
      'O sistema está indisponível agora. Aguarde alguns segundos e tente de novo.'
    );
  }
  return new ApiError(
    response.status,
    `HTTP_${response.status}`,
    'Não foi possível concluir a operação. Confira os dados e tente de novo.'
  );
}

export async function performTokenRefresh(): Promise<TokenResponse | null> {
  const currentRefreshToken = getRefreshToken();
  if (!currentRefreshToken) {
    clearTokens();
    return null;
  }

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const refreshUrl = buildUrl('/auth/refresh');
      const refreshInit: RequestInit = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: currentRefreshToken }),
      };
      const response = isClientMockApiEnabled()
        ? executeBrowserMockRequest(refreshUrl, refreshInit)
        : await fetch(refreshUrl, refreshInit);

      if (!response.ok) {
        clearTokens();
        if (onSessionExpiredCallback) onSessionExpiredCallback();
        return null;
      }

      const tokenData = (await response.json()) as TokenResponse;
      saveTokens(tokenData);
      return tokenData;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  skipAuth?: boolean;
  retryOn401?: boolean;
}

async function performAuthorizedFetch(path: string, options: RequestOptions = {}): Promise<Response> {
  const { body, query, skipAuth = false, retryOn401 = true, headers: customHeaders, ...rest } = options;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(
      0,
      'OFFLINE',
      'Sem internet no momento. Verifique o Wi-Fi ou os dados móveis antes de salvar.'
    );
  }

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = new Headers(customHeaders);
  if (body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const token = getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  let response: Response;
  const requestUrl = buildUrl(path, query);
  const requestInit: RequestInit = {
    ...rest,
    headers,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  };
  try {
    response = isClientMockApiEnabled()
      ? executeBrowserMockRequest(requestUrl, requestInit)
      : await fetch(requestUrl, requestInit);
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Sem internet no momento. Verifique o Wi-Fi ou os dados móveis antes de salvar.'
    );
  }

  if (response.status === 401 && !skipAuth && retryOn401) {
    const refreshed = await performTokenRefresh();
    if (refreshed) {
      return performAuthorizedFetch(path, { ...options, retryOn401: false });
    }
    throw new ApiError(
      401,
      'SESSION_EXPIRED',
      'Seu tempo de acesso terminou. Digite sua senha para entrar de novo.'
    );
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return response;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await performAuthorizedFetch(path, options);

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function apiRequestBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  const response = await performAuthorizedFetch(path, options);
  return response.blob();
}

export const apiClient = {
  // Auth
  getAuthConfig: () =>
    apiRequest<AuthConfigResponse>('/auth/config', {
      skipAuth: true,
      retryOn401: false,
    }),

  login: (payload: LoginRequest) =>
    apiRequest<TokenResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      retryOn401: false,
    }),

  loginWithGoogle: (payload: GoogleLoginRequest) =>
    apiRequest<TokenResponse>('/auth/google', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      retryOn401: false,
    }),

  refresh: (refresh_token: string) =>
    apiRequest<TokenResponse>('/auth/refresh', {
      method: 'POST',
      body: { refresh_token },
      skipAuth: true,
      retryOn401: false,
    }),

  logout: (refresh_token: string) =>
    apiRequest<void>('/auth/logout', {
      method: 'POST',
      body: { refresh_token },
      retryOn401: false,
      keepalive: true,
    }),

  getMe: () => apiRequest<UserProfile>('/auth/me'),

  // Units & Modules
  listUnits: () => apiRequest<UnitResponse[]>('/units'),

  getUnit: (unitId: string) => apiRequest<UnitResponse>(`/units/${unitId}`),

  listUnitModules: (unitId: string) =>
    apiRequest<UnitModuleResponse[]>(`/units/${unitId}/modules`),

  updateUnitModule: (unitId: string, moduleCode: string, payload: UnitModuleUpdateRequest) =>
    apiRequest<UnitModuleResponse>(`/units/${unitId}/modules/${moduleCode}`, {
      method: 'PATCH',
      body: payload,
    }),

  // Users (OWNER only)
  listUsers: () => apiRequest<UserResponse[]>('/users'),

  getUser: (userId: string) => apiRequest<UserResponse>(`/users/${userId}`),

  createUser: (payload: UserCreateRequest) =>
    apiRequest<UserResponse>('/users', {
      method: 'POST',
      body: payload,
    }),

  updateUser: (userId: string, payload: UserUpdateRequest) =>
    apiRequest<UserResponse>(`/users/${userId}`, {
      method: 'PATCH',
      body: payload,
    }),

  // Clients (shared)
  listClients: (params?: { q?: string; is_active?: boolean; page?: number; page_size?: number }) =>
    apiRequest<PaginatedClientsResponse>('/clients', { query: params }),

  getClient: (clientId: string) => apiRequest<ClientDetailResponse>(`/clients/${clientId}`),

  createClient: (payload: ClientCreateRequest) =>
    apiRequest<ClientResponse>('/clients', {
      method: 'POST',
      body: payload,
    }),

  updateClient: (clientId: string, payload: ClientUpdateRequest) =>
    apiRequest<ClientResponse>(`/clients/${clientId}`, {
      method: 'PATCH',
      body: payload,
    }),

  // Vehicles (shared)
  listVehicles: (params?: {
    q?: string;
    client_id?: string;
    vehicle_type?: VehicleType;
    page?: number;
    page_size?: number;
  }) => apiRequest<PaginatedVehiclesResponse>('/vehicles', { query: params }),

  getVehicle: (vehicleId: string) => apiRequest<VehicleResponse>(`/vehicles/${vehicleId}`),

  createVehicle: (payload: VehicleCreateRequest) =>
    apiRequest<VehicleResponse>('/vehicles', {
      method: 'POST',
      body: payload,
    }),

  updateVehicle: (vehicleId: string, payload: VehicleUpdateRequest) =>
    apiRequest<VehicleResponse>(`/vehicles/${vehicleId}`, {
      method: 'PATCH',
      body: payload,
    }),

  // Payment Methods
  listPaymentMethods: (activeOnly = true) =>
    apiRequest<PaymentMethodResponse[]>('/payment-methods', {
      query: { active_only: activeOnly },
    }),

  createPaymentMethod: (payload: PaymentMethodCreateRequest) =>
    apiRequest<PaymentMethodResponse>('/payment-methods', {
      method: 'POST',
      body: payload,
    }),

  // Inventory (Estoque - unit scoped)
  listInventoryProducts: (
    unitId: string,
    params?: {
      q?: string;
      category?: ProductCategory;
      is_tire?: boolean;
      tire_condition?: TireCondition;
      low_stock_only?: boolean;
      include_inactive?: boolean;
      page?: number;
      page_size?: number;
    }
  ) =>
    apiRequest<PaginatedProductsResponse>(`/units/${unitId}/inventory/products`, {
      query: params,
    }),

  createInventoryProduct: (unitId: string, payload: ProductCreateRequest) =>
    apiRequest<ProductResponse>(`/units/${unitId}/inventory/products`, {
      method: 'POST',
      body: payload,
    }),

  getInventoryProduct: (unitId: string, productId: string) =>
    apiRequest<ProductResponse>(`/units/${unitId}/inventory/products/${productId}`),

  updateInventoryProduct: (
    unitId: string,
    productId: string,
    payload: ProductUpdateRequest
  ) =>
    apiRequest<ProductResponse>(`/units/${unitId}/inventory/products/${productId}`, {
      method: 'PATCH',
      body: payload,
    }),

  createInventoryPurchase: (unitId: string, payload: PurchaseEntryRequest) =>
    apiRequest<StockMovementResponse>(`/units/${unitId}/inventory/purchases`, {
      method: 'POST',
      body: payload,
    }),

  createInventoryAdjustment: (unitId: string, payload: StockAdjustmentRequest) =>
    apiRequest<StockMovementResponse>(`/units/${unitId}/inventory/adjustments`, {
      method: 'POST',
      body: payload,
    }),

  listInventoryMovements: (
    unitId: string,
    params?: {
      product_id?: string;
      movement_type?: StockMovementType;
      page?: number;
      page_size?: number;
    }
  ) =>
    apiRequest<PaginatedStockMovementsResponse>(`/units/${unitId}/inventory/movements`, {
      query: params,
    }),

  listInventorySuppliers: (
    unitId: string,
    params?: {
      q?: string;
      include_inactive?: boolean;
    }
  ) =>
    apiRequest<SupplierResponse[]>(`/units/${unitId}/inventory/suppliers`, {
      query: params,
    }),

  createInventorySupplier: (unitId: string, payload: SupplierCreateRequest) =>
    apiRequest<SupplierResponse>(`/units/${unitId}/inventory/suppliers`, {
      method: 'POST',
      body: payload,
    }),

  updateInventorySupplier: (
    unitId: string,
    supplierId: string,
    payload: SupplierUpdateRequest
  ) =>
    apiRequest<SupplierResponse>(`/units/${unitId}/inventory/suppliers/${supplierId}`, {
      method: 'PATCH',
      body: payload,
    }),

  getInventoryAlerts: (unitId: string) =>
    apiRequest<InventoryAlertsResponse>(`/units/${unitId}/inventory/alerts`),

  listProductPriceHistory: (unitId: string, productId: string) =>
    apiRequest<ProductPriceHistoryResponse[]>(
      `/units/${unitId}/inventory/products/${productId}/price-history`
    ),

  listWorkOrders: (
    unitId: string,
    params?: {
      search?: string;
      status?: WorkOrderStatus;
      client_id?: string;
      vehicle_id?: string;
      page?: number;
      page_size?: number;
    }
  ) =>
    apiRequest<PaginatedWorkOrdersResponse>(`/units/${unitId}/work-orders`, {
      query: params,
    }),

  createWorkOrder: (unitId: string, payload: WorkOrderCreateRequest) =>
    apiRequest<WorkOrderResponse>(`/units/${unitId}/work-orders`, {
      method: 'POST',
      body: payload,
    }),

  getWorkOrder: (unitId: string, id: string) =>
    apiRequest<WorkOrderResponse>(`/units/${unitId}/work-orders/${id}`),

  updateWorkOrder: (unitId: string, id: string, payload: WorkOrderUpdateRequest) =>
    apiRequest<WorkOrderResponse>(`/units/${unitId}/work-orders/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  updateWorkOrderStatus: (
    unitId: string,
    id: string,
    payload: WorkOrderStatusUpdateRequest
  ) =>
    apiRequest<WorkOrderResponse>(`/units/${unitId}/work-orders/${id}/status`, {
      method: 'PATCH',
      body: payload,
    }),

  addWorkOrderItem: (
    unitId: string,
    id: string,
    payload: WorkOrderItemCreateRequest
  ) =>
    apiRequest<WorkOrderResponse>(`/units/${unitId}/work-orders/${id}/items`, {
      method: 'POST',
      body: payload,
    }),

  removeWorkOrderItem: (unitId: string, id: string, itemId: string) =>
    apiRequest<WorkOrderResponse>(`/units/${unitId}/work-orders/${id}/items/${itemId}`, {
      method: 'DELETE',
    }),

  saveWorkOrderChecklist: (
    unitId: string,
    id: string,
    payload: WorkOrderChecklistSaveRequest
  ) =>
    apiRequest<WorkOrderChecklistResponse>(`/units/${unitId}/work-orders/${id}/checklist`, {
      method: 'POST',
      body: payload,
    }),

  listQuotes: (
    unitId: string,
    params?: {
      search?: string;
      status?: QuoteStatus;
      client_id?: string;
      vehicle_id?: string;
      page?: number;
      page_size?: number;
    }
  ) =>
    apiRequest<PaginatedQuotesResponse>(`/units/${unitId}/quotes`, {
      query: params,
    }),

  createQuote: (unitId: string, payload: QuoteCreateRequest) =>
    apiRequest<QuoteResponse>(`/units/${unitId}/quotes`, {
      method: 'POST',
      body: payload,
    }),

  getQuote: (unitId: string, id: string) =>
    apiRequest<QuoteResponse>(`/units/${unitId}/quotes/${id}`),

  updateQuote: (unitId: string, id: string, payload: QuoteUpdateRequest) =>
    apiRequest<QuoteResponse>(`/units/${unitId}/quotes/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  convertQuoteToWorkOrder: (unitId: string, id: string) =>
    apiRequest<WorkOrderResponse>(`/units/${unitId}/quotes/${id}/convert-to-work-order`, {
      method: 'POST',
    }),

  generateWhatsAppMessage: (unitId: string, payload: WhatsAppGenerateRequest) =>
    apiRequest<WhatsAppMessageResponse>(`/units/${unitId}/whatsapp/messages`, {
      method: 'POST',
      body: payload,
    }),

  // Cash Register (Fase 4)
  openCashRegister: (unitId: string, payload: OpenCashRegisterRequest) =>
    apiRequest<CashRegisterResponse>(`/units/${unitId}/cash-registers/open`, {
      method: 'POST',
      body: payload,
    }),

  getCurrentCashRegister: (unitId: string) =>
    apiRequest<CashRegisterResponse>(`/units/${unitId}/cash-registers/current`),

  createCashMovement: (unitId: string, payload: CreateCashMovementRequest) =>
    apiRequest<CashMovementResponse>(`/units/${unitId}/cash-registers/movements`, {
      method: 'POST',
      body: payload,
    }),

  closeCashRegister: (unitId: string, payload: CloseCashRegisterRequest) =>
    apiRequest<CashRegisterCloseResponse>(`/units/${unitId}/cash-registers/close`, {
      method: 'POST',
      body: payload,
    }),

  getCashRegistersHistory: (
    unitId: string,
    params?: {
      page?: number;
      page_size?: number;
      start_date?: string;
      end_date?: string;
    }
  ) =>
    apiRequest<PaginatedCashRegistersResponse>(`/units/${unitId}/cash-registers/history`, {
      query: params,
    }),

  // Receivables / Fiado (Fase 4)
  listReceivables: (
    unitId: string,
    params?: {
      client_id?: string;
      status?: ReceivableStatus;
      search?: string;
      page?: number;
      page_size?: number;
    }
  ) =>
    apiRequest<PaginatedReceivablesResponse>(`/units/${unitId}/receivables`, {
      query: params,
    }),

  createReceivable: (unitId: string, payload: CreateReceivableRequest) =>
    apiRequest<ReceivableResponse>(`/units/${unitId}/receivables`, {
      method: 'POST',
      body: payload,
    }),

  getReceivable: (unitId: string, id: string) =>
    apiRequest<ReceivableResponse>(`/units/${unitId}/receivables/${id}`),

  createReceivablePayment: (
    unitId: string,
    id: string,
    payload: CreateReceivablePaymentRequest
  ) =>
    apiRequest<ReceivablePaymentResponse>(`/units/${unitId}/receivables/${id}/payments`, {
      method: 'POST',
      body: payload,
    }),

  // Receipts (Fase 4)
  getWorkOrderReceipt: (unitId: string, id: string) =>
    apiRequest<WorkOrderReceiptResponse>(`/units/${unitId}/receipts/work-order/${id}`),

  getReceivablePaymentReceipt: (unitId: string, id: string) =>
    apiRequest<ReceivablePaymentReceiptResponse>(`/units/${unitId}/receipts/receivable-payment/${id}`),

  // Reports (Fase 4)
  getCashSummaryReport: (
    unitId: string,
    params?: {
      start_date?: string;
      end_date?: string;
    }
  ) =>
    apiRequest<CashSummaryReportResponse>(`/units/${unitId}/reports/cash-summary`, {
      query: params,
    }),

  getDreReport: (
    unitId: string,
    params?: {
      start_date?: string;
      end_date?: string;
    }
  ) =>
    apiRequest<DreReportResponse>(`/units/${unitId}/reports/dre`, {
      query: params,
    }),

  getReceivablesReport: (unitId: string) =>
    apiRequest<ReceivablesReportResponse>(`/units/${unitId}/reports/receivables`),

  // Scheduling (Fase 5)
  listSchedules: (
    unitId: string,
    params?: {
      date?: string;
      start_date?: string;
      end_date?: string;
      status?: ScheduleStatus;
      client_id?: string;
      page?: number;
      page_size?: number;
    }
  ) =>
    apiRequest<ScheduleListResponse>(`/units/${unitId}/schedules`, {
      query: params,
    }),

  createSchedule: (unitId: string, payload: ScheduleCreateRequest) =>
    apiRequest<ScheduleResponse>(`/units/${unitId}/schedules`, {
      method: 'POST',
      body: payload,
    }),

  getSchedule: (unitId: string, id: string) =>
    apiRequest<ScheduleResponse>(`/units/${unitId}/schedules/${id}`),

  updateSchedule: (unitId: string, id: string, payload: ScheduleUpdateRequest) =>
    apiRequest<ScheduleResponse>(`/units/${unitId}/schedules/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  convertScheduleToWorkOrder: (unitId: string, id: string) =>
    apiRequest<ScheduleConvertToWorkOrderResponse>(
      `/units/${unitId}/schedules/${id}/convert-to-work-order`,
      {
        method: 'POST',
      }
    ),

  getScheduleWhatsAppMessage: (
    unitId: string,
    id: string,
    params?: { message_type?: 'CONFIRMATION' | 'REMINDER' }
  ) =>
    apiRequest<ScheduleWhatsAppMessageResponse>(
      `/units/${unitId}/schedules/${id}/whatsapp-message`,
      {
        query: params,
      }
    ),

  // Fiscal (Fase 6)
  getFiscalUnitConfig: (unitId: string) =>
    apiRequest<FiscalUnitConfigResponse>(`/units/${unitId}/fiscal/config`),

  updateFiscalUnitConfig: (unitId: string, payload: FiscalUnitConfigUpdateRequest) =>
    apiRequest<FiscalUnitConfigResponse>(`/units/${unitId}/fiscal/config`, {
      method: 'PUT',
      body: payload,
    }),

  uploadFiscalCertificate: (
    unitId: string,
    certificateFile: File,
    certificatePassword: string
  ) => {
    const formData = new FormData();
    formData.append('certificate_file', certificateFile);
    formData.append('certificate_password', certificatePassword);
    return apiRequest<FiscalUnitConfigResponse>(
      `/units/${unitId}/fiscal/config/certificate`,
      {
        method: 'POST',
        body: formData,
      }
    );
  },

  updateFiscalEnvironment: (unitId: string, payload: FiscalEnvironmentUpdateRequest) =>
    apiRequest<FiscalUnitConfigResponse>(`/units/${unitId}/fiscal/config/environment`, {
      method: 'POST',
      body: payload,
    }),

  listFiscalDocuments: (
    unitId: string,
    params?: {
      status?: FiscalDocumentStatus;
      doc_type?: FiscalDocumentType;
      work_order_id?: string;
      q?: string;
      page?: number;
      page_size?: number;
    }
  ) =>
    apiRequest<PaginatedFiscalDocumentsResponse>(`/units/${unitId}/fiscal/documents`, {
      query: params,
    }),

  getFiscalDocument: (unitId: string, id: string) =>
    apiRequest<FiscalDocumentDetailResponse>(`/units/${unitId}/fiscal/documents/${id}`),

  emitFiscalDocument: (
    unitId: string,
    workOrderId: string,
    payload: FiscalEmitRequest,
    idempotencyKey?: string
  ) =>
    apiRequest<FiscalDocumentDetailResponse>(
      `/units/${unitId}/fiscal/work-orders/${workOrderId}/emit`,
      {
        method: 'POST',
        body: payload,
        headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : undefined,
      }
    ),

  retryFiscalDocument: (unitId: string, id: string, payload?: FiscalEmitRequest) =>
    apiRequest<FiscalDocumentDetailResponse>(`/units/${unitId}/fiscal/documents/${id}/retry`, {
      method: 'POST',
      body: payload,
    }),

  refreshFiscalDocumentStatus: (unitId: string, id: string) =>
    apiRequest<FiscalDocumentDetailResponse>(
      `/units/${unitId}/fiscal/documents/${id}/refresh-status`,
      {
        method: 'POST',
      }
    ),

  cancelFiscalDocument: (unitId: string, id: string, payload: FiscalCancelRequest) =>
    apiRequest<FiscalDocumentDetailResponse>(`/units/${unitId}/fiscal/documents/${id}/cancel`, {
      method: 'POST',
      body: payload,
    }),

  downloadFiscalDocumentXml: (unitId: string, id: string) =>
    apiRequestBlob(`/units/${unitId}/fiscal/documents/${id}/xml`),

  downloadFiscalDocumentPdf: (unitId: string, id: string) =>
    apiRequestBlob(`/units/${unitId}/fiscal/documents/${id}/pdf`),

  // AI Assistant (Texto, Áudio & Foto)
  aiInterpret: (
    unitId: string,
    payload: {
      text?: string;
      audio?: Blob | File;
      audioFilename?: string;
      image?: Blob | File | null;
      imageFilename?: string;
      history?: AiChatHistoryMessage[];
      screen_context?: Record<string, unknown> | null;
    }
  ) => {
    const formData = new FormData();
    if (payload.text && payload.text.trim()) {
      formData.append('text', payload.text.trim());
    }
    if (payload.audio) {
      const filename =
        payload.audioFilename ||
        (payload.audio instanceof File ? payload.audio.name : 'audio.webm');
      formData.append('audio', payload.audio, filename);
    }
    if (payload.image) {
      const imageFilename =
        payload.imageFilename ||
        (payload.image instanceof File && payload.image.name ? payload.image.name : 'photo.jpg');
      formData.append('image', payload.image, imageFilename);
    }
    if (payload.history && payload.history.length > 0) {
      formData.append('history_json', JSON.stringify(payload.history));
    }
    if (payload.screen_context) {
      formData.append('screen_context_json', JSON.stringify(payload.screen_context));
    }
    return apiRequest<AiInterpretResponse>(`/units/${unitId}/ai/interpret`, {
      method: 'POST',
      body: formData,
    });
  },

  aiExecute: (unitId: string, actions: AiProposedAction[]) =>
    apiRequest<AiExecuteResponse>(`/units/${unitId}/ai/execute`, {
      method: 'POST',
      body: { actions },
    }),

  getAiPurchaseForecast: (unitId: string) =>
    apiRequest<AiPurchaseForecastResponse>(`/units/${unitId}/ai/purchase-forecast`, {
      method: 'POST',
    }),
};
