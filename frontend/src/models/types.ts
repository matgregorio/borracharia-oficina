export type UserRole = 'SUPER_ADMIN' | 'OWNER' | 'EMPLOYEE';

export interface User {
  id: string;
  username: string;
  email: string | null;
  avatar_url?: string | null;
  full_name: string;
  role: UserRole;
  unit_id: string | null;
  is_active: boolean;
}

export interface Unit {
  id: string;
  slug: 'borracharia' | 'mecanica_motos' | string;
  name: string;
  phone: string | null;
  address: string | null;
  is_active: boolean;
}

export interface UnitModule {
  module_code: string;
  is_enabled: boolean;
  updated_at: string;
}

export interface AuthConfig {
  google_client_id: string | null;
  google_only: boolean;
}

export interface CompatibleMotorcycle {
  brand: string;
  model: string;
  year_start?: number | null;
  year_end?: number | null;
}

export interface Product {
  id: string;
  unit_id: string;
  sku: string | null;
  name: string;
  category: 'TIRE' | 'PART' | 'ACCESSORY' | 'FLUID' | 'OTHER';
  is_tire: boolean;
  tire_measure: string | null;
  tire_brand: string | null;
  cost_price?: string;
  sale_price: string;
  stock_quantity: number;
  min_stock_quantity: number;
  is_low_stock: boolean;
  location: string | null;
  unit_measure: string;
  photo_url: string | null;
  compatible_motorcycles: CompatibleMotorcycle[];
}

export type SchedulePickupMode = 'CLIENT_BRINGS' | 'WORKSHOP_PICKUP';

export interface Schedule {
  id: string;
  unit_id: string;
  client_id: string;
  client_name: string;
  client_phone: string | null;
  vehicle_id: string | null;
  vehicle_plate: string | null;
  vehicle_model: string | null;
  scheduled_date: string;
  scheduled_time: string;
  estimated_duration_minutes: number;
  service_description: string;
  notes: string | null;
  pickup_mode: SchedulePickupMode;
  pickup_address: string | null;
  status: string;
}

export interface Client {
  id: string;
  full_name: string;
  nickname: string | null;
  phone: string | null;
  cpf_cnpj: string | null;
  notes: string | null;
}

export interface Vehicle {
  id: string;
  client_id: string;
  license_plate: string;
  vehicle_type: string;
  brand: string;
  model: string;
  year: number | null;
  color: string | null;
  notes: string | null;
}

export interface WorkOrderItem {
  id?: string;
  item_type: 'SERVICE' | 'PRODUCT';
  product_id?: string | null;
  name: string;
  quantity: number;
  unit_price: number | string;
  total_price?: string;
}

export interface WorkOrder {
  id: string;
  unit_id: string;
  number: number;
  client_id: string;
  client_name?: string;
  client_phone?: string | null;
  vehicle_id: string;
  license_plate?: string;
  vehicle_label?: string;
  status: string;
  description: string;
  internal_notes: string | null;
  subtotal_services: string;
  subtotal_products: string;
  discount: string;
  total_amount: string;
  opened_at: string;
  completed_at: string | null;
  warranty_days: number | null;
  warranty_expires_at: string | null;
  next_revision_days: number | null;
  next_revision_date: string | null;
  next_revision_note: string | null;
  damage_photos?: string[];
  items?: WorkOrderItem[];
}

export interface WorkOrderReceipt {
  title: string;
  generated_at: string;
  work_order: WorkOrder;
  warranty_text: string;
  revision_text: string | null;
}

export interface Quote {
  id: string;
  unit_id: string;
  number: number;
  client_id: string;
  client_name?: string;
  vehicle_id: string;
  license_plate?: string;
  vehicle_label?: string;
  status: string;
  description: string;
  total_amount: string;
  valid_until: string | null;
  created_at: string;
}

export interface CashMovement {
  id: string;
  movement_type: string;
  category: string;
  payment_method: string;
  amount: string;
  description: string;
  created_at: string;
}

export interface CashSummary {
  register_id: string;
  status: string;
  total_inflows: string;
  total_outflows: string;
  current_balance: string;
  movements: CashMovement[];
}

export interface Receivable {
  id: string;
  unit_id: string;
  client_id: string | null;
  client_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  status: string;
  original_amount: string;
  current_balance: string;
  due_date: string;
  description: string;
  created_at: string;
}

export interface ReportSummary {
  total_revenue: string;
  total_expenses: string;
  net_profit: string;
  open_work_orders: number;
  completed_work_orders: number;
  pending_receivables_count: number;
  pending_receivables_amount: string;
  low_stock_count: number;
  low_stock_items: { id: string; name: string; stock_quantity: number; min_stock_quantity: number }[];
}

export interface FiscalConfig {
  unit_id: string;
  cnpj?: string | null;
  legal_name?: string | null;
  trade_name?: string | null;
  state_registration?: string | null;
  municipal_registration?: string | null;
  tax_regime?: string | null;
  city?: string | null;
  state?: string | null;
  environment: 'HOMOLOGATION' | 'PRODUCTION' | string;
  nfse_enabled: boolean;
  nfce_enabled: boolean;
  nfe_enabled: boolean;
  default_ncm?: string | null;
  default_cfop_product?: string | null;
}

export interface FiscalDocument {
  id: string;
  work_order_number: number;
  vehicle_plate: string | null;
  client_name: string | null;
  doc_type: string;
  environment: string;
  status: string;
  series: string;
  number: number | null;
  total_amount: string;
  created_at: string;
}

export type AppTab =
  | 'home'
  | 'work-orders'
  | 'inventory'
  | 'finance'
  | 'settings'
  | 'quotes'
  | 'scheduling'
  | 'clients'
  | 'fiscal';

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}
