import crypto from 'crypto';
import { query } from '../config/database';
import { CashRegisterModel } from './CashRegister.model';

export interface ReceivableRow {
  id: string;
  unit_id: string;
  client_id: string | null;
  client_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  work_order_id: string | null;
  status: string;
  original_amount: string;
  current_balance: string;
  due_date: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export class ReceivableModel {
  static async listByUnit(unitId: string): Promise<ReceivableRow[]> {
    const res = await query<ReceivableRow>(
      `SELECT r.id, r.unit_id, r.client_id,
              COALESCE(c.full_name, r.customer_name, 'Avulso') AS client_name,
              r.customer_name, r.customer_phone, r.work_order_id, r.status,
              r.original_amount, r.current_balance, r.due_date, r.description,
              r.created_at, r.updated_at
       FROM receivables r
       LEFT JOIN clients c ON c.id = r.client_id
       WHERE r.unit_id = $1
       ORDER BY
         CASE WHEN r.status = 'PAID' THEN 1 ELSE 0 END ASC,
         r.due_date ASC,
         r.created_at DESC
       LIMIT 100`,
      [unitId]
    );
    return res.rows;
  }

  static async create(
    unitId: string,
    createdBy: string,
    data: {
      client_id?: string | null;
      customer_name?: string | null;
      customer_phone?: string | null;
      original_amount: number;
      due_date: string;
      description: string;
      work_order_id?: string | null;
    }
  ): Promise<ReceivableRow> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const amt = data.original_amount.toFixed(2);

    await query(
      `INSERT INTO receivables (
         id, unit_id, client_id, customer_name, customer_phone, work_order_id,
         status, original_amount, current_balance, due_date, description,
         created_by, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', $7, $7, $8, $9, $10, $11, $11)`,
      [
        id,
        unitId,
        data.client_id || null,
        data.customer_name?.trim() || null,
        data.customer_phone?.trim() || null,
        data.work_order_id || null,
        amt,
        data.due_date,
        data.description.trim(),
        createdBy,
        now,
      ]
    );

    const list = await this.listByUnit(unitId);
    return list.find((r) => r.id === id)!;
  }

  static async addPayment(
    unitId: string,
    receivableId: string,
    userId: string,
    data: {
      amount: number;
      payment_method: string;
      notes?: string | null;
    }
  ): Promise<{ receivable: ReceivableRow; payment_id: string; cash_movement_id: string } | null> {
    const check = await query<ReceivableRow>(
      `SELECT id, unit_id, client_id, customer_name, current_balance, description, status
       FROM receivables WHERE unit_id = $1 AND id = $2 LIMIT 1`,
      [unitId, receivableId]
    );
    const rec = check.rows[0];
    if (!rec) return null;

    const currentBalance = Number(rec.current_balance);
    const payAmount = Math.min(currentBalance, data.amount);
    const nextBalance = Math.max(0, currentBalance - payAmount);
    const nextStatus = nextBalance <= 0.009 ? 'PAID' : 'PARTIAL';

    const movement = await CashRegisterModel.addMovement(unitId, userId, {
      movement_type: 'INFLOW',
      category: 'RECEIVABLE_PAYMENT',
      payment_method: data.payment_method,
      amount: payAmount,
      description: `Baixa fiado: ${rec.description}`,
      reference_type: 'RECEIVABLE',
      reference_id: receivableId,
    });

    const paymentId = crypto.randomUUID();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    await query(
      `INSERT INTO receivable_payments (
         id, receivable_id, amount, payment_method, payment_date,
         cash_movement_id, notes, created_by, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        paymentId,
        receivableId,
        payAmount.toFixed(2),
        data.payment_method.toUpperCase(),
        today,
        movement.id,
        data.notes?.trim() || null,
        userId,
        now,
      ]
    );

    await query(
      `UPDATE receivables
       SET current_balance = $3, status = $4, updated_at = $5
       WHERE id = $1 AND unit_id = $2`,
      [receivableId, unitId, nextBalance.toFixed(2), nextStatus, now]
    );

    const list = await this.listByUnit(unitId);
    const updated = list.find((r) => r.id === receivableId)!;
    return { receivable: updated, payment_id: paymentId, cash_movement_id: movement.id };
  }
}
