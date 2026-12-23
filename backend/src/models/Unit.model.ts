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

  static async updateModule(
    unitId: string,
    moduleCode: string,
    isEnabled: boolean,
    updatedBy: string
  ): Promise<UnitModuleRow> {
    const now = new Date().toISOString();
    const res = await query<UnitModuleRow>(
      `UPDATE unit_modules
       SET is_enabled = $3, updated_by = $4, updated_at = $5
       WHERE unit_id = $1 AND module_code = $2
       RETURNING module_code, is_enabled, updated_at`,
      [unitId, moduleCode, isEnabled, updatedBy, now]
    );
    return res.rows[0];
  }
}
