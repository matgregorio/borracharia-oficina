import { query } from '../config/database';

export interface UnitRow {
  id: string;
  slug: string;
  name: string;
  phone: string | null;
  address: string | null;
  is_active: boolean;
}

export interface UnitModuleRow {
  module_code: string;
  is_enabled: boolean;
  updated_at: string;
}

export class UnitModel {
  static async listActive(): Promise<UnitRow[]> {
    const res = await query<UnitRow>(
      `SELECT id, slug, name, phone, address, is_active
       FROM units
       WHERE is_active = TRUE
       ORDER BY created_at ASC`
    );
    return res.rows;
  }

  static async listModulesByUnit(unitId: string): Promise<UnitModuleRow[]> {
    const res = await query<UnitModuleRow>(
      `SELECT module_code, is_enabled, updated_at
       FROM unit_modules
       WHERE unit_id = $1
       ORDER BY module_code ASC`,
      [unitId]
    );
    return res.rows;
  }
}
