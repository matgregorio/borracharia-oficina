import {
  ApiError,
  apiRequest,
  getAccessToken,
  performTokenRefresh,
} from '../../api/client';
import { executeBrowserMockRequest, isClientMockApiEnabled } from '../../api/mockEngine';
import type {
  FiscalCancelRequest,
  FiscalDocumentDetailResponse,
  FiscalDocumentStatus,
  FiscalDocumentType,
  FiscalEmitRequest,
  FiscalEnvironmentUpdateRequest,
  FiscalUnitConfigResponse,
  FiscalUnitConfigUpdateRequest,
  PaginatedFiscalDocumentsResponse,
} from './types';

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL as string | undefined) || '/api/v1';

function buildFiscalUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = API_BASE_URL.endsWith('/') ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
  return `${base}${cleanPath}`;
}

async function fetchWithAuthRaw(
  path: string,
  init: RequestInit,
  retryOn401 = true
): Promise<Response> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(
      0,
      'OFFLINE',
      'Sem internet no momento. Verifique o Wi-Fi ou os dados móveis antes de continuar.'
    );
  }

  const headers = new Headers(init.headers);
  const token = getAccessToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  const targetUrl = buildFiscalUrl(path);
  try {
    response = isClientMockApiEnabled()
      ? executeBrowserMockRequest(targetUrl, { ...init, headers })
      : await fetch(targetUrl, { ...init, headers });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Sem internet no momento. Verifique o Wi-Fi ou os dados móveis antes de continuar.'
    );
  }

  if (response.status === 401 && retryOn401) {
    const refreshed = await performTokenRefresh();
    if (refreshed) {
      return fetchWithAuthRaw(path, init, false);
    }
    throw new ApiError(
      401,
      'SESSION_EXPIRED',
      'Seu tempo de acesso terminou. Digite sua senha para entrar de novo.'
    );
  }

  if (!response.ok) {
    try {
      const data = (await response.json()) as {
        code?: string;
        message?: string;
        field_errors?: { field: string; message: string }[] | null;
      };
      if (data && typeof data.message === 'string') {
        throw new ApiError(
          response.status,
          data.code || `HTTP_${response.status}`,
          data.message,
          data.field_errors
        );
      }
    } catch (err) {
      if (err instanceof ApiError) throw err;
    }
    throw new ApiError(
      response.status,
      `HTTP_${response.status}`,
      'Não foi possível concluir a operação fiscal. Confira os dados e tente de novo.'
    );
  }

  return response;
}

export const fiscalApi = {
  getConfig: (unitId: string) =>
    apiRequest<FiscalUnitConfigResponse>(`/units/${unitId}/fiscal/config`),

  updateConfig: (unitId: string, payload: FiscalUnitConfigUpdateRequest) =>
    apiRequest<FiscalUnitConfigResponse>(`/units/${unitId}/fiscal/config`, {
      method: 'PUT',
      body: payload,
    }),

  uploadCertificate: async (
    unitId: string,
    file: File,
    password: string
  ): Promise<FiscalUnitConfigResponse> => {
    const formData = new FormData();
    formData.append('certificate_file', file);
    formData.append('certificate_password', password);
    const response = await fetchWithAuthRaw(`/units/${unitId}/fiscal/config/certificate`, {
      method: 'POST',
      body: formData,
    });
    return (await response.json()) as FiscalUnitConfigResponse;
  },

  changeEnvironment: (unitId: string, payload: FiscalEnvironmentUpdateRequest) =>
    apiRequest<FiscalUnitConfigResponse>(`/units/${unitId}/fiscal/config/environment`, {
      method: 'POST',
      body: payload,
    }),

  listDocuments: (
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

  getDocument: (unitId: string, documentId: string) =>
    apiRequest<FiscalDocumentDetailResponse>(`/units/${unitId}/fiscal/documents/${documentId}`),

  emitForWorkOrder: (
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

  retryDocument: (unitId: string, documentId: string, payload?: FiscalEmitRequest) =>
    apiRequest<FiscalDocumentDetailResponse>(`/units/${unitId}/fiscal/documents/${documentId}/retry`, {
      method: 'POST',
      body: payload,
    }),

  refreshStatus: (unitId: string, documentId: string) =>
    apiRequest<FiscalDocumentDetailResponse>(
      `/units/${unitId}/fiscal/documents/${documentId}/refresh-status`,
      {
        method: 'POST',
      }
    ),

  cancelDocument: (unitId: string, documentId: string, payload: FiscalCancelRequest) =>
    apiRequest<FiscalDocumentDetailResponse>(
      `/units/${unitId}/fiscal/documents/${documentId}/cancel`,
      {
        method: 'POST',
        body: payload,
      }
    ),

  downloadDocumentFile: async (
    unitId: string,
    documentId: string,
    kind: 'xml' | 'pdf'
  ): Promise<{ blob: Blob; filename: string }> => {
    const response = await fetchWithAuthRaw(
      `/units/${unitId}/fiscal/documents/${documentId}/${kind}`,
      {
        method: 'GET',
      }
    );
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    const filename = match?.[1] || `nota-fiscal-${documentId}.${kind}`;
    return { blob, filename };
  },
};

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
