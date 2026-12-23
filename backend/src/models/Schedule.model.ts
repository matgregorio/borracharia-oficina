import { query } from '../config/database';

export type SchedulePickupMode = 'CLIENT_BRINGS' | 'WORKSHOP_PICKUP';

export interface ScheduleRow {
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
  work_order_id: string | null;
  created_by: string;
  created_at: string;
}

export interface ScheduleCreateInput {
  client_id: string;
  vehicle_id?: string | null;
  scheduled_date: string;
  scheduled_time: string;
  estimated_duration_minutes?: number;
  service_description: string;
  notes?: string | null;
  pickup_mode?: SchedulePickupMode;
  pickup_address?: string | null;
}

export interface ListSchedulesFilters {
  date?: string;
  startDate?: string;
  endDate?: string;
}

export class ScheduleModel {
  static async listByUnit(
    unitId: string,
    filters: ListSchedulesFilters = {}
  ): Promise<ScheduleRow[]> {
    const clauses: string[] = ['s.unit_id = $1'];
    const params: unknown[] = [unitId];
    let idx = 2;

    if (filters.date) {
      clauses.push(`s.scheduled_date = $${idx}`);
      params.push(filters.date);
      idx += 1;
    }
    if (filters.startDate) {
      clauses.push(`s.scheduled_date >= $${idx}`);
      params.push(filters.startDate);
      idx += 1;
    }
    if (filters.endDate) {
      clauses.push(`s.scheduled_date <= $${idx}`);
      params.push(filters.endDate);
      idx += 1;
    }

    const res = await query<ScheduleRow>(
      `SELECT s.id, s.unit_id, s.client_id,
              COALESCE(c.full_name, 'Cliente') AS client_name,
              c.phone AS client_phone,
              s.vehicle_id,
              v.license_plate AS vehicle_plate,
              v.model AS vehicle_model,
              s.scheduled_date::text AS scheduled_date,
              TO_CHAR(s.scheduled_time, 'HH24:MI') AS scheduled_time,
              s.estimated_duration_minutes,
              s.service_description,
              s.notes,
              COALESCE(s.pickup_mode, 'CLIENT_BRINGS') AS pickup_mode,
              s.pickup_address,
              s.status,
              s.work_order_id,
              s.created_by,
              s.created_at
       FROM schedules s
       LEFT JOIN clients c ON c.id = s.client_id
       LEFT JOIN vehicles v ON v.id = s.vehicle_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY s.scheduled_date ASC, s.scheduled_time ASC`,
      params
    );
    return res.rows;
  }

  static async create(
    unitId: string,
    data: ScheduleCreateInput,
    createdBy: string
  ): Promise<ScheduleRow> {
    const pickupMode: SchedulePickupMode =
      data.pickup_mode === 'WORKSHOP_PICKUP' ? 'WORKSHOP_PICKUP' : 'CLIENT_BRINGS';
    const pickupAddress =
      pickupMode === 'WORKSHOP_PICKUP' && data.pickup_address?.trim()
        ? data.pickup_address.trim()
        : null;

    const inserted = await query<{ id: string }>(
      `INSERT INTO schedules (
         unit_id, client_id, vehicle_id, scheduled_date, scheduled_time,
         estimated_duration_minutes, service_description, notes,
         pickup_mode, pickup_address, status, created_by
       ) VALUES (
         $1, $2, $3, $4::date, $5::time,
         $6, $7, $8,
         $9, $10, 'SCHEDULED', $11
       )
       RETURNING id`,
      [
        unitId,
        data.client_id,
        data.vehicle_id || null,
        data.scheduled_date,
        data.scheduled_time,
        Number(data.estimated_duration_minutes ?? 30),
        data.service_description.trim(),
        data.notes?.trim() || null,
        pickupMode,
        pickupAddress,
        createdBy,
      ]
    );

    const res = await query<ScheduleRow>(
      `SELECT s.id, s.unit_id, s.client_id,
              COALESCE(c.full_name, 'Cliente') AS client_name,
              c.phone AS client_phone,
              s.vehicle_id,
              v.license_plate AS vehicle_plate,
              v.model AS vehicle_model,
              s.scheduled_date::text AS scheduled_date,
              TO_CHAR(s.scheduled_time, 'HH24:MI') AS scheduled_time,
              s.estimated_duration_minutes,
              s.service_description,
              s.notes,
              COALESCE(s.pickup_mode, 'CLIENT_BRINGS') AS pickup_mode,
              s.pickup_address,
              s.status,
              s.work_order_id,
              s.created_by,
              s.created_at
       FROM schedules s
       LEFT JOIN clients c ON c.id = s.client_id
       LEFT JOIN vehicles v ON v.id = s.vehicle_id
       WHERE s.id = $1`,
      [inserted.rows[0].id]
    );
    return res.rows[0];
  }
}
