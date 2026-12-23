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

export type AppTab = 'home' | 'inventory' | 'scheduling' | 'clients';

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}
