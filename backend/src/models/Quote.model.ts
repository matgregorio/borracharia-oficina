import crypto from 'crypto';
import { query } from '../config/database';

export interface QuoteRow {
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
  subtotal_services: string;
  subtotal_products: string;
  discount: string;
  total_amount: string;
  valid_until: string | null;
  converted_work_order_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuoteItemInput {
  item_type: 'SERVICE' | 'PRODUCT';
  product_id?: string | null;
  name: string;
  quantity: number;
  unit_price: number;
}

export class QuoteModel {
  static async listByUnit(unitId: string): Promise<QuoteRow[]> {
    const res = await query<QuoteRow>(
      `SELECT q.id, q.unit_id, q.number, q.client_id, c.full_name AS client_name,
              q.vehicle_id, v.license_plate, CONCAT(v.brand, ' ', v.model) AS vehicle_label,
              q.status, q.description, q.subtotal_services, q.subtotal_products,
              q.discount, q.total_amount, q.valid_until, q.converted_work_order_id,
              q.created_at, q.updated_at
       FROM quotes q
       LEFT JOIN clients c ON c.id = q.client_id
       LEFT JOIN vehicles v ON v.id = q.vehicle_id
       WHERE q.unit_id = $1
       ORDER BY q.created_at DESC
       LIMIT 100`,
      [unitId]
    );
    return res.rows;
  }

  static async create(
    unitId: string,
    createdBy: string,
    data: {
      client_id: string;
      vehicle_id: string;
      description: string;
      discount?: number;
      valid_until?: string | null;
      items?: QuoteItemInput[];
    }
  ): Promise<QuoteRow> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const numRes = await query<{ next_num: number }>(
      `SELECT COALESCE(MAX(number), 0) + 1 AS next_num FROM quotes WHERE unit_id = $1`,
      [unitId]
    );
    const nextNumber = Number(numRes.rows[0]?.next_num || 1);

    const items = data.items || [];
    let subtotalServices = 0;
    let subtotalProducts = 0;
    for (const item of items) {
      const lineTotal = item.quantity * item.unit_price;
      if (item.item_type === 'SERVICE') subtotalServices += lineTotal;
      else subtotalProducts += lineTotal;
    }
    const discount = Number(data.discount || 0);
    const totalAmount = Math.max(0, subtotalServices + subtotalProducts - discount);

    await query(
      `INSERT INTO quotes (
         id, unit_id, number, client_id, vehicle_id, status, description,
         subtotal_services, subtotal_products, discount, total_amount,
         valid_until, created_by, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, 'DRAFT', $6, $7, $8, $9, $10, $11, $12, $13, $13)`,
      [
        id,
        unitId,
        nextNumber,
        data.client_id,
        data.vehicle_id,
        data.description.trim(),
        subtotalServices.toFixed(2),
        subtotalProducts.toFixed(2),
        discount.toFixed(2),
        totalAmount.toFixed(2),
        data.valid_until || null,
        createdBy,
        now,
      ]
    );

    for (const item of items) {
      await query(
        `INSERT INTO quote_items (
           id, quote_id, item_type, product_id, name, quantity, unit_price, total_price, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          crypto.randomUUID(),
          id,
          item.item_type,
          item.product_id || null,
          item.name.trim(),
          item.quantity,
          item.unit_price.toFixed(2),
          (item.quantity * item.unit_price).toFixed(2),
          now,
        ]
      );
    }

    const list = await this.listByUnit(unitId);
    return list.find((q) => q.id === id)!;
  }

  static async updateStatus(unitId: string, id: string, status: string): Promise<QuoteRow | null> {
    const now = new Date().toISOString();
    const res = await query(
      `UPDATE quotes SET status = $3, updated_at = $4 WHERE unit_id = $1 AND id = $2 RETURNING id`,
      [unitId, id, status.toUpperCase(), now]
    );
    if (res.rowCount === 0) return null;
    const list = await this.listByUnit(unitId);
    return list.find((q) => q.id === id) || null;
  }
}
