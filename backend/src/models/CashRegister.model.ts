import crypto from 'crypto';
import { query } from '../config/database';

export interface CashMovementRow {
  id: string;
  cash_register_id: string;
  unit_id: string;
  movement_type: 'INFLOW' | 'OUTFLOW' | string;
  category: string;
  payment_method: string;
  amount: string;
  description: string;
  reference_type: string | null;
  reference_id: string | null;
  created_at: string;
}

export interface CashSummary {
  register_id: string;
  status: string;
  total_inflows: string;
  total_outflows: string;
  current_balance: string;
  movements: CashMovementRow[];
}

export class CashRegisterModel {
  static async ensureOpenRegister(unitId: string, userId: string): Promise<string> {
    const existing = await query<{ id: string }>(
      `SELECT id FROM cash_registers WHERE unit_id = $1 AND status = 'OPEN' ORDER BY opened_at DESC LIMIT 1`,
      [unitId]
    );
    if (existing.rows[0]?.id) return existing.rows[0].id;

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await query(
      `INSERT INTO cash_registers (
         id, unit_id, status, opened_at, opened_by, opening_balance,
         total_inflows, total_outflows, expected_balance
       )
       VALUES ($1, $2, 'OPEN', $3, $4, 0, 0, 0, 0)`,
      [id, unitId, now, userId]
    );
    return id;
  }

  static async getSummary(unitId: string, userId: string): Promise<CashSummary> {
    const registerId = await this.ensureOpenRegister(unitId, userId);

    const totalsRes = await query<{ inflows: string; outflows: string }>(
      `SELECT
         COALESCE(SUM(CASE WHEN movement_type IN ('INFLOW', 'SALE', 'RECEIVABLE_PAYMENT', 'SUPPLY') THEN amount ELSE 0 END), 0) AS inflows,
         COALESCE(SUM(CASE WHEN movement_type IN ('OUTFLOW', 'EXPENSE', 'WITHDRAWAL') THEN amount ELSE 0 END), 0) AS outflows
       FROM cash_movements
       WHERE unit_id = $1`,
      [unitId]
    );

    const inflows = Number(totalsRes.rows[0]?.inflows || 0);
    const outflows = Number(totalsRes.rows[0]?.outflows || 0);
    const balance = inflows - outflows;

    const movRes = await query<CashMovementRow>(
      `SELECT id, cash_register_id, unit_id, movement_type, category, payment_method,
              amount, description, reference_type, reference_id, created_at
       FROM cash_movements
       WHERE unit_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [unitId]
    );

    return {
      register_id: registerId,
      status: 'OPEN',
      total_inflows: inflows.toFixed(2),
      total_outflows: outflows.toFixed(2),
      current_balance: balance.toFixed(2),
      movements: movRes.rows,
    };
  }

  static async addMovement(
    unitId: string,
    userId: string,
    data: {
      movement_type: 'INFLOW' | 'OUTFLOW';
      category: string;
      payment_method: string;
      amount: number;
      description: string;
      reference_type?: string | null;
      reference_id?: string | null;
    }
  ): Promise<CashMovementRow> {
    const registerId = await this.ensureOpenRegister(unitId, userId);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const res = await query<CashMovementRow>(
      `INSERT INTO cash_movements (
         id, cash_register_id, unit_id, movement_type, category, payment_method,
         amount, description, reference_type, reference_id, created_by, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, cash_register_id, unit_id, movement_type, category, payment_method,
                 amount, description, reference_type, reference_id, created_at`,
      [
        id,
        registerId,
        unitId,
        data.movement_type,
        data.category.trim().toUpperCase(),
        data.payment_method.trim().toUpperCase(),
        data.amount.toFixed(2),
        data.description.trim(),
        data.reference_type || null,
        data.reference_id || null,
        userId,
        now,
      ]
    );

    const deltaIn = data.movement_type === 'INFLOW' ? data.amount : 0;
    const deltaOut = data.movement_type === 'OUTFLOW' ? data.amount : 0;
    await query(
      `UPDATE cash_registers
       SET total_inflows = total_inflows + $2,
           total_outflows = total_outflows + $3,
           expected_balance = expected_balance + $4
       WHERE id = $1`,
      [registerId, deltaIn.toFixed(2), deltaOut.toFixed(2), (deltaIn - deltaOut).toFixed(2)]
    );

    return res.rows[0];
  }
}
