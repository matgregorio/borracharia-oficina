export type FiscalDocumentType = 'NFSE' | 'NFCE' | 'NFE';
export type FiscalEnvironment = 'HOMOLOGATION' | 'PRODUCTION';
export type FiscalDocumentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'AUTHORIZED'
  | 'REJECTED'
  | 'CANCELED'
  | 'ERROR';
export type FiscalTaxRegime =
  | 'SIMPLES_NACIONAL'
  | 'SIMPLES_EXCESSO'
  | 'LUCRO_PRESUMIDO'
  | 'LUCRO_REAL'
  | 'MEI';

export type FiscalAttemptOperation = 'EMIT' | 'RETRY' | 'STATUS_CHECK' | 'CANCEL';
export type FiscalAttemptStatus = 'SUCCESS' | 'PROCESSING' | 'REJECTED' | 'ERROR';
export type FiscalIeIndicator = '1' | '2' | '9';
export type FiscalSimulationMode = 'AUTHORIZE' | 'REJECT' | 'ASYNC_DELAY';

export interface FiscalUnitConfigResponse {
  id?: string | null;
  unit_id: string;
  cnpj: string | null;
  legal_name: string | null;
  trade_name: string | null;
  state_registration: string | null;
  municipal_registration: string | null;
  cnae_main: string | null;
  tax_regime: FiscalTaxRegime | null;
  cep: string | null;
  street: string | null;
  address_number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  city_ibge_code: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  environment: FiscalEnvironment;
  production_confirmed_at: string | null;
  production_confirmed_by?: string | null;
  provider_name: string;
  provider_account_id: string | null;
  csc_id: string | null;
  has_csc: boolean;
  has_provider_credentials: boolean;
  has_certificate: boolean;
  has_certificate_password: boolean;
  certificate_filename: string | null;
  certificate_subject: string | null;
  certificate_expires_at: string | null;
  certificate_uploaded_at: string | null;
  nfse_enabled: boolean;
  nfse_series: string;
  nfse_next_number: number;
  nfce_enabled: boolean;
  nfce_series: string;
  nfce_next_number: number;
  nfe_enabled: boolean;
  nfe_series: string;
  nfe_next_number: number;
  default_service_code: string | null;
  default_iss_rate: string | null;
  default_ncm: string | null;
  default_cfop_product: string | null;
  default_csosn: string | null;
  is_complete: boolean;
  missing_fields: string[];
  updated_at?: string | null;
}

export interface FiscalUnitConfigUpdateRequest {
  cnpj?: string | null;
  legal_name?: string | null;
  trade_name?: string | null;
  state_registration?: string | null;
  municipal_registration?: string | null;
  cnae_main?: string | null;
  tax_regime?: FiscalTaxRegime | null;
  cep?: string | null;
  street?: string | null;
  address_number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  city_ibge_code?: string | null;
  state?: string | null;
  phone?: string | null;
  email?: string | null;
  provider_account_id?: string | null;
  provider_api_key?: string | null;
  provider_api_secret?: string | null;
  csc_id?: string | null;
  csc_token?: string | null;
  nfse_enabled?: boolean;
  nfse_series?: string;
  nfse_next_number?: number;
  nfce_enabled?: boolean;
  nfce_series?: string;
  nfce_next_number?: number;
  nfe_enabled?: boolean;
  nfe_series?: string;
  nfe_next_number?: number;
  default_service_code?: string | null;
  default_iss_rate?: string | null;
  default_ncm?: string | null;
  default_cfop_product?: string | null;
  default_csosn?: string | null;
}

export interface FiscalEnvironmentUpdateRequest {
  environment: FiscalEnvironment;
  confirm_production?: boolean;
  confirmation_phrase?: string | null;
}

export interface FiscalAttemptResponse {
  id: string;
  attempt_number: number;
  operation: FiscalAttemptOperation;
  provider_name: string;
  status: FiscalAttemptStatus;
  http_status?: number | null;
  provider_code?: string | null;
  provider_message?: string | null;
  actor_user_id: string;
  created_at: string;
}

export interface FiscalDocumentItemSnapshot {
  item_type: 'SERVICE' | 'PRODUCT';
  product_id?: string | null;
  name: string;
  quantity: number;
  unit_price: string;
  total_price: string;
  unit_measure?: string | null;
  ncm?: string | null;
  cfop?: string | null;
  cest?: string | null;
  service_code?: string | null;
}

export interface FiscalRecipientSnapshot {
  full_name?: string | null;
  cpf_cnpj?: string | null;
  ie_indicator?: FiscalIeIndicator | null;
  cep?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  city_ibge_code?: string | null;
  state?: string | null;
}

export interface FiscalDocumentResponse {
  id: string;
  unit_id: string;
  work_order_id: string;
  work_order_number?: number | null;
  vehicle_plate?: string | null;
  client_name?: string | null;
  doc_type: FiscalDocumentType;
  environment: FiscalEnvironment;
  status: FiscalDocumentStatus;
  series: string;
  number: number | null;
  provider_name: string;
  external_id?: string | null;
  access_key?: string | null;
  protocol_number?: string | null;
  total_services: string;
  total_products: string;
  discount_amount: string;
  total_amount: string;
  has_xml: boolean;
  has_pdf: boolean;
  last_error_code?: string | null;
  last_error_message?: string | null;
  cancellation_reason?: string | null;
  issued_at?: string | null;
  authorized_at?: string | null;
  canceled_at?: string | null;
  created_by: string;
  canceled_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface FiscalDocumentDetailResponse extends FiscalDocumentResponse {
  items_snapshot: FiscalDocumentItemSnapshot[];
  recipient_snapshot: FiscalRecipientSnapshot;
  attempts: FiscalAttemptResponse[];
}

export interface PaginatedFiscalDocumentsResponse {
  items: FiscalDocumentResponse[];
  total: number;
  page: number;
  page_size: number;
}

export interface FiscalRecipientOverride {
  full_name?: string | null;
  cpf_cnpj?: string | null;
  ie_indicator?: FiscalIeIndicator | null;
  cep?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  city_ibge_code?: string | null;
  state?: string | null;
}

export interface FiscalEmitRequest {
  doc_type: FiscalDocumentType;
  service_code_override?: string | null;
  recipient_override?: FiscalRecipientOverride | null;
  simulation_mode?: FiscalSimulationMode | null;
}

export interface FiscalCancelRequest {
  reason: string;
}

export const DOC_TYPE_LABELS: Record<
  FiscalDocumentType,
  { short: string; title: string; subtitle: string; icon: string }
> = {
  NFSE: {
    short: 'NFS-e',
    title: 'NFS-e — Nota de Serviços',
    subtitle: 'Serviços / Mão de obra',
    icon: '🛠️',
  },
  NFCE: {
    short: 'NFC-e',
    title: 'NFC-e — Cupom ao Consumidor',
    subtitle: 'Cupom de peças/pneus no balcão',
    icon: '🧾',
  },
  NFE: {
    short: 'NF-e',
    title: 'NF-e — Nota de Produto Completa',
    subtitle: 'Peças/pneus com CPF/CNPJ e endereço',
    icon: '📦',
  },
};

export const TAX_REGIME_OPTIONS: { value: FiscalTaxRegime; label: string }[] = [
  { value: 'SIMPLES_NACIONAL', label: 'Simples Nacional' },
  { value: 'MEI', label: 'MEI' },
  { value: 'SIMPLES_EXCESSO', label: 'Simples (Excesso Sublimite)' },
  { value: 'LUCRO_PRESUMIDO', label: 'Lucro Presumido' },
  { value: 'LUCRO_REAL', label: 'Lucro Real' },
];
