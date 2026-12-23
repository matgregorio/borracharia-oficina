import crypto from 'crypto';
import { query } from '../config/database';

export interface ClientRow {
  id: string;
  full_name: string;
  nickname: string | null;
  phone: string | null;
  cpf_cnpj: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export interface VehicleRow {
  id: string;
  client_id: string;
  license_plate: string;
  vehicle_type: string;
  brand: string;
  model: string;
  year: number | null;
  color: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export interface VehicleCreateInput {
  license_plate: string;
  vehicle_type?: string;
  brand: string;
  model: string;
  year?: number | null;
  color?: string | null;
  notes?: string | null;
}

export interface ClientCreateInput {
  full_name: string;
  nickname?: string | null;
  phone?: string | null;
  cpf_cnpj?: string | null;
  notes?: string | null;
}

export class ClientModel {
  static async list(q?: string): Promise<ClientRow[]> {
    if (q && q.trim()) {
      const term = `%${q.trim()}%`;
      const res = await query<ClientRow>(
        `SELECT id, full_name, nickname, phone, cpf_cnpj, notes, is_active, created_at
         FROM clients
         WHERE is_active = TRUE
           AND (full_name ILIKE $1 OR COALESCE(nickname, '') ILIKE $1 OR COALESCE(phone, '') ILIKE $1)
         ORDER BY full_name ASC
         LIMIT 100`,
        [term]
      );
      return res.rows;
    }
    const res = await query<ClientRow>(
      `SELECT id, full_name, nickname, phone, cpf_cnpj, notes, is_active, created_at
       FROM clients
       WHERE is_active = TRUE
       ORDER BY full_name ASC
       LIMIT 100`
    );
    return res.rows;
  }

  static async create(data: ClientCreateInput): Promise<ClientRow> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const res = await query<ClientRow>(
      `INSERT INTO clients (id, full_name, nickname, phone, cpf_cnpj, notes, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, $7)
       RETURNING id, full_name, nickname, phone, cpf_cnpj, notes, is_active, created_at`,
      [
        id,
        data.full_name.trim(),
        data.nickname?.trim() || null,
        data.phone?.trim() || null,
        data.cpf_cnpj?.trim() || null,
        data.notes?.trim() || null,
        now,
      ]
    );
    return res.rows[0];
  }

  static async listVehicles(clientId?: string): Promise<VehicleRow[]> {
    if (clientId) {
      const res = await query<VehicleRow>(
        `SELECT id, client_id, license_plate, vehicle_type, brand, model, year, color, notes, is_active, created_at
         FROM vehicles
         WHERE is_active = TRUE AND client_id = $1
         ORDER BY created_at DESC`,
        [clientId]
      );
      return res.rows;
    }
    const res = await query<VehicleRow>(
      `SELECT id, client_id, license_plate, vehicle_type, brand, model, year, color, notes, is_active, created_at
       FROM vehicles
       WHERE is_active = TRUE
       ORDER BY created_at DESC
       LIMIT 200`
    );
    return res.rows;
  }

  static async createVehicle(clientId: string, data: VehicleCreateInput): Promise<VehicleRow> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const res = await query<VehicleRow>(
      `INSERT INTO vehicles (
         id, client_id, license_plate, vehicle_type, brand, model, year, color, notes,
         is_active, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, $10, $10)
       RETURNING id, client_id, license_plate, vehicle_type, brand, model, year, color, notes, is_active, created_at`,
      [
        id,
        clientId,
        data.license_plate.trim().toUpperCase(),
        data.vehicle_type || 'MOTORCYCLE',
        data.brand.trim(),
        data.model.trim(),
        data.year ?? null,
        data.color?.trim() || null,
        data.notes?.trim() || null,
        now,
      ]
    );
    return res.rows[0];
  }
}
