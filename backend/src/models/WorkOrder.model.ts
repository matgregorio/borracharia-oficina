import crypto from 'crypto';
import { query } from '../config/database';

export interface WorkOrderItemInput {
  item_type: 'SERVICE' | 'PRODUCT';
  product_id?: string | null;
  name: string;
  quantity: number;
  unit_price: number;
  service_code?: string | null;
}

export interface WorkOrderRow {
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
  created_at: string;
  updated_at: string;
}

export interface WorkOrderItemRow {
  id: string;
  work_order_id: string;
  item_type: 'SERVICE' | 'PRODUCT';
  product_id: string | null;
  name: string;
  quantity: number;
  unit_price: string;
  cost_price: string | null;
  total_price: string;
  service_code: string | null;
}

function addDaysIsoDate(base: Date, days: number): string {
  const d = new Date(base.getTime() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

export class WorkOrderModel {
  static async listByUnit(unitId: string, status?: string): Promise<WorkOrderRow[]> {
    const params: unknown[] = [unitId];
    let filter = '';
    if (status && status.trim()) {
      params.push(status.trim().toUpperCase());
      filter = `AND wo.status = $${params.length}`;
    }

    const res = await query<WorkOrderRow>(
      `SELECT wo.id, wo.unit_id, wo.number, wo.client_id, c.full_name AS client_name,
              c.phone AS client_phone, wo.vehicle_id, v.license_plate,
              CONCAT(v.brand, ' ', v.model) AS vehicle_label,
              wo.status, wo.description, wo.internal_notes,
              wo.subtotal_services, wo.subtotal_products, wo.discount, wo.total_amount,
              wo.opened_at, wo.completed_at, wo.warranty_days, wo.warranty_expires_at,
              wo.next_revision_days, wo.next_revision_date, wo.next_revision_note,
              COALESCE(chk.damage_photos, '[]'::json) AS damage_photos,
              wo.created_at, wo.updated_at
       FROM work_orders wo
       LEFT JOIN clients c ON c.id = wo.client_id
       LEFT JOIN vehicles v ON v.id = wo.vehicle_id
       LEFT JOIN LATERAL (
         SELECT damage_photos FROM work_order_checklists wc
         WHERE wc.work_order_id = wo.id
         ORDER BY wc.created_at DESC
         LIMIT 1
       ) chk ON TRUE
       WHERE wo.unit_id = $1 ${filter}
       ORDER BY wo.created_at DESC
       LIMIT 100`,
      params
    );
    return res.rows;
  }

  static async findById(unitId: string, id: string): Promise<(WorkOrderRow & { items: WorkOrderItemRow[] }) | null> {
    const res = await query<WorkOrderRow>(
      `SELECT wo.id, wo.unit_id, wo.number, wo.client_id, c.full_name AS client_name,
              c.phone AS client_phone, wo.vehicle_id, v.license_plate,
              CONCAT(v.brand, ' ', v.model) AS vehicle_label,
              wo.status, wo.description, wo.internal_notes,
              wo.subtotal_services, wo.subtotal_products, wo.discount, wo.total_amount,
              wo.opened_at, wo.completed_at, wo.warranty_days, wo.warranty_expires_at,
              wo.next_revision_days, wo.next_revision_date, wo.next_revision_note,
              COALESCE(chk.damage_photos, '[]'::json) AS damage_photos,
              wo.created_at, wo.updated_at
       FROM work_orders wo
       LEFT JOIN clients c ON c.id = wo.client_id
       LEFT JOIN vehicles v ON v.id = wo.vehicle_id
       LEFT JOIN LATERAL (
         SELECT damage_photos FROM work_order_checklists wc
         WHERE wc.work_order_id = wo.id
         ORDER BY wc.created_at DESC
         LIMIT 1
       ) chk ON TRUE
       WHERE wo.unit_id = $1 AND wo.id = $2
       LIMIT 1`,
      [unitId, id]
    );
    const wo = res.rows[0];
    if (!wo) return null;

    const itemsRes = await query<WorkOrderItemRow>(
      `SELECT id, work_order_id, item_type, product_id, name, quantity, unit_price, cost_price, total_price, service_code
       FROM work_order_items
       WHERE work_order_id = $1
       ORDER BY created_at ASC`,
      [id]
    );

    return { ...wo, items: itemsRes.rows };
  }

  static async create(
    unitId: string,
    createdBy: string,
    data: {
      client_id: string;
      vehicle_id: string;
      description: string;
      internal_notes?: string | null;
      discount?: number;
      warranty_days?: number | null;
      next_revision_days?: number | null;
      next_revision_date?: string | null;
      next_revision_note?: string | null;
      damage_photos?: string[];
      items?: WorkOrderItemInput[];
    }
  ): Promise<WorkOrderRow> {
    const id = crypto.randomUUID();
    const nowDate = new Date();
    const now = nowDate.toISOString();

    const numRes = await query<{ next_num: number }>(
      `SELECT COALESCE(MAX(number), 0) + 1 AS next_num FROM work_orders WHERE unit_id = $1`,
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

    const warrantyDays = data.warranty_days ?? null;
    const warrantyExpiresAt = warrantyDays ? addDaysIsoDate(nowDate, warrantyDays) : null;
    const revDays = data.next_revision_days ?? null;
    const revDate = data.next_revision_date || (revDays ? addDaysIsoDate(nowDate, revDays) : null);

    await query(
      `INSERT INTO work_orders (
         id, unit_id, number, client_id, vehicle_id, status, description, internal_notes,
         subtotal_services, subtotal_products, discount, total_amount,
         opened_at, created_by, created_at, updated_at,
         warranty_days, warranty_expires_at, next_revision_days, next_revision_date, next_revision_note
       )
       VALUES (
         $1, $2, $3, $4, $5, 'OPEN', $6, $7,
         $8, $9, $10, $11,
         $12, $13, $12, $12,
         $14, $15, $16, $17, $18
       )`,
      [
        id,
        unitId,
        nextNumber,
        data.client_id,
        data.vehicle_id,
        data.description.trim(),
        data.internal_notes?.trim() || null,
        subtotalServices.toFixed(2),
        subtotalProducts.toFixed(2),
        discount.toFixed(2),
        totalAmount.toFixed(2),
        now,
        createdBy,
        warrantyDays,
        warrantyExpiresAt,
        revDays,
        revDate,
        data.next_revision_note?.trim() || null,
      ]
    );

    for (const item of items) {
      await query(
        `INSERT INTO work_order_items (
           id, work_order_id, item_type, product_id, name, quantity, unit_price, total_price, service_code, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          crypto.randomUUID(),
          id,
          item.item_type,
          item.product_id || null,
          item.name.trim(),
          item.quantity,
          item.unit_price.toFixed(2),
          (item.quantity * item.unit_price).toFixed(2),
          item.service_code || null,
          now,
        ]
      );
    }

    if (data.damage_photos && data.damage_photos.length > 0) {
      await query(
        `INSERT INTO work_order_checklists (id, work_order_id, damage_photos, notes, created_at)
         VALUES ($1, $2, $3::json, $4, $5)`,
        [crypto.randomUUID(), id, JSON.stringify(data.damage_photos), 'Checklist de entrada', now]
      );
    }

    const full = await this.findById(unitId, id);
    return full!;
  }

  static async update(
    unitId: string,
    id: string,
    patch: {
      status?: string;
      internal_notes?: string | null;
      warranty_days?: number | null;
      next_revision_days?: number | null;
      next_revision_date?: string | null;
      next_revision_note?: string | null;
      damage_photos?: string[];
    }
  ): Promise<WorkOrderRow | null> {
    const existing = await this.findById(unitId, id);
    if (!existing) return null;

    const nowDate = new Date();
    const now = nowDate.toISOString();
    const nextStatus = patch.status ? patch.status.toUpperCase() : existing.status;
    const completedAt =
      nextStatus === 'COMPLETED' || nextStatus === 'DELIVERED'
        ? existing.completed_at || now
        : existing.completed_at;
    const warrantyDays = patch.warranty_days !== undefined ? patch.warranty_days : existing.warranty_days;
    const warrantyExpiresAt =
      warrantyDays != null ? addDaysIsoDate(nowDate, warrantyDays) : existing.warranty_expires_at;
    const revDays =
      patch.next_revision_days !== undefined ? patch.next_revision_days : existing.next_revision_days;
    const revDate =
      patch.next_revision_date !== undefined
        ? patch.next_revision_date
        : revDays != null
          ? addDaysIsoDate(nowDate, revDays)
          : existing.next_revision_date;

    await query(
      `UPDATE work_orders
       SET status = $3,
           internal_notes = $4,
           completed_at = $5,
           warranty_days = $6,
           warranty_expires_at = $7,
           next_revision_days = $8,
           next_revision_date = $9,
           next_revision_note = $10,
           updated_at = $11
       WHERE unit_id = $1 AND id = $2`,
      [
        unitId,
        id,
        nextStatus,
        patch.internal_notes !== undefined ? patch.internal_notes : existing.internal_notes,
        completedAt,
        warrantyDays,
        warrantyExpiresAt,
        revDays,
        revDate,
        patch.next_revision_note !== undefined ? patch.next_revision_note : existing.next_revision_note,
        now,
      ]
    );

    if (patch.damage_photos) {
      await query(
        `INSERT INTO work_order_checklists (id, work_order_id, damage_photos, notes, created_at)
         VALUES ($1, $2, $3::json, $4, $5)`,
        [crypto.randomUUID(), id, JSON.stringify(patch.damage_photos), 'Atualização de fotos de avaria', now]
      );
    }

    return this.findById(unitId, id);
  }
}
