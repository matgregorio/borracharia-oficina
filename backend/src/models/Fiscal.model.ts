import crypto from 'crypto';
import { query } from '../config/database';

export interface FiscalConfigRow {
  unit_id: string;
  cnpj: string | null;
  legal_name: string | null;
  trade_name: string | null;
  state_registration: string | null;
  municipal_registration: string | null;
  tax_regime: string | null;
  city: string | null;
  state: string | null;
  environment: string;
  nfse_enabled: boolean;
  nfce_enabled: boolean;
  nfe_enabled: boolean;
  default_ncm: string | null;
  default_cfop_product: string | null;
}

export interface FiscalDocumentRow {
  id: string;
  unit_id: string;
  work_order_number: number;
  vehicle_plate: string | null;
  client_name: string | null;
  doc_type: string;
  environment: string;
  status: string;
  series: string;
  number: number | null;
  total_amount: string;
  issued_at: string | null;
  created_at: string;
}

export class FiscalModel {
  static async getConfig(unitId: string): Promise<FiscalConfigRow | null> {
    const res = await query<FiscalConfigRow>(
      `SELECT unit_id, cnpj, legal_name, trade_name, state_registration, municipal_registration,
              tax_regime, city, state, environment, nfse_enabled, nfce_enabled, nfe_enabled,
              default_ncm, default_cfop_product
       FROM fiscal_unit_configs
       WHERE unit_id = $1
       LIMIT 1`,
      [unitId]
    );
    return res.rows[0] || null;
  }

  static async upsertConfig(
    unitId: string,
    updatedBy: string,
    data: Partial<Omit<FiscalConfigRow, 'unit_id'>>
  ): Promise<FiscalConfigRow> {
    const existing = await this.getConfig(unitId);
    const now = new Date().toISOString();

    if (!existing) {
      await query(
        `INSERT INTO fiscal_unit_configs (
           id, unit_id, cnpj, legal_name, trade_name, state_registration, municipal_registration,
           tax_regime, city, state, environment, nfse_enabled, nfce_enabled, nfe_enabled,
           default_ncm, default_cfop_product, updated_by, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $18)`,
        [
          crypto.randomUUID(),
          unitId,
          data.cnpj || null,
          data.legal_name || null,
          data.trade_name || null,
          data.state_registration || null,
          data.municipal_registration || null,
          data.tax_regime || null,
          data.city || null,
          data.state || null,
          data.environment || 'HOMOLOGATION',
          Boolean(data.nfse_enabled),
          Boolean(data.nfce_enabled),
          Boolean(data.nfe_enabled),
          data.default_ncm || null,
          data.default_cfop_product || null,
          updatedBy,
          now,
        ]
      );
    } else {
      await query(
        `UPDATE fiscal_unit_configs
         SET cnpj = $2, legal_name = $3, trade_name = $4, state_registration = $5,
             municipal_registration = $6, tax_regime = $7, city = $8, state = $9,
             environment = $10, nfse_enabled = $11, nfce_enabled = $12, nfe_enabled = $13,
             default_ncm = $14, default_cfop_product = $15, updated_by = $16, updated_at = $17
         WHERE unit_id = $1`,
        [
          unitId,
          data.cnpj !== undefined ? data.cnpj : existing.cnpj,
          data.legal_name !== undefined ? data.legal_name : existing.legal_name,
          data.trade_name !== undefined ? data.trade_name : existing.trade_name,
          data.state_registration !== undefined ? data.state_registration : existing.state_registration,
          data.municipal_registration !== undefined
            ? data.municipal_registration
            : existing.municipal_registration,
          data.tax_regime !== undefined ? data.tax_regime : existing.tax_regime,
          data.city !== undefined ? data.city : existing.city,
          data.state !== undefined ? data.state : existing.state,
          data.environment !== undefined ? data.environment : existing.environment,
          data.nfse_enabled !== undefined ? data.nfse_enabled : existing.nfse_enabled,
          data.nfce_enabled !== undefined ? data.nfce_enabled : existing.nfce_enabled,
          data.nfe_enabled !== undefined ? data.nfe_enabled : existing.nfe_enabled,
          data.default_ncm !== undefined ? data.default_ncm : existing.default_ncm,
          data.default_cfop_product !== undefined
            ? data.default_cfop_product
            : existing.default_cfop_product,
          updatedBy,
          now,
        ]
      );
    }
    return (await this.getConfig(unitId))!;
  }

  static async listDocuments(unitId: string): Promise<FiscalDocumentRow[]> {
    const res = await query<FiscalDocumentRow>(
      `SELECT id, unit_id, work_order_number, vehicle_plate, client_name, doc_type,
              environment, status, series, number, total_amount, issued_at, created_at
       FROM fiscal_documents
       WHERE unit_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [unitId]
    );
    return res.rows;
  }
}
