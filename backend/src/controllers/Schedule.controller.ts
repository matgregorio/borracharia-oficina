import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { ScheduleModel } from '../models/Schedule.model';

const createScheduleSchema = z.object({
  client_id: z.string().uuid(),
  vehicle_id: z.string().uuid().nullable().optional(),
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  scheduled_time: z.string().regex(/^\d{2}:\d{2}$/),
  estimated_duration_minutes: z.number().int().min(5).max(480).optional(),
  service_description: z.string().min(2).max(1000),
  notes: z.string().max(1000).nullable().optional(),
  pickup_mode: z.enum(['CLIENT_BRINGS', 'WORKSHOP_PICKUP']).default('CLIENT_BRINGS'),
  pickup_address: z.string().max(255).nullable().optional(),
});

export class ScheduleController {
  static async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const date = typeof req.query.date === 'string' ? req.query.date : undefined;
    const startDate = typeof req.query.start_date === 'string' ? req.query.start_date : undefined;
    const endDate = typeof req.query.end_date === 'string' ? req.query.end_date : undefined;

    const items = await ScheduleModel.listByUnit(unitId, { date, startDate, endDate });
    res.json({ items, total: items.length });
  }

  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const parsed = createScheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para agendamento.',
        issues: parsed.error.issues,
      });
      return;
    }

    const created = await ScheduleModel.create(unitId, parsed.data, req.user!.id);
    res.status(201).json(created);
  }
}
