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
    const res = await query<ClientRow>(
      `INSERT INTO clients (full_name, nickname, phone, cpf_cnpj, notes, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING id, full_name, nickname, phone, cpf_cnpj, notes, is_active, created_at`,
      [
        data.full_name.trim(),
        data.nickname?.trim() || null,
        data.phone?.trim() || null,
        data.cpf_cnpj?.trim() || null,
        data.notes?.trim() || null,
      ]
    );
    return res.rows[0];
  }
}
