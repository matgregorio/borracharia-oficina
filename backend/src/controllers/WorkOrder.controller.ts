import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { WorkOrderModel } from '../models/WorkOrder.model';

const itemSchema = z.object({
  item_type: z.enum(['SERVICE', 'PRODUCT']),
  product_id: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(160),
  quantity: z.number().int().min(1).max(999),
  unit_price: z.number().min(0),
  service_code: z.string().max(40).nullable().optional(),
});

const createWoSchema = z.object({
  client_id: z.string().uuid(),
  vehicle_id: z.string().uuid(),
  description: z.string().min(2).max(2000),
  internal_notes: z.string().max(2000).nullable().optional(),
  discount: z.number().min(0).optional(),
  warranty_days: z.number().int().min(0).max(3650).nullable().optional(),
  next_revision_days: z.number().int().min(0).max(3650).nullable().optional(),
  next_revision_date: z.string().max(20).nullable().optional(),
  next_revision_note: z.string().max(255).nullable().optional(),
  damage_photos: z.array(z.string()).max(8).optional(),
  items: z.array(itemSchema).optional(),
});

const updateWoSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'WAITING_PARTS', 'COMPLETED', 'DELIVERED', 'CANCELED']).optional(),
  internal_notes: z.string().max(2000).nullable().optional(),
  warranty_days: z.number().int().min(0).max(3650).nullable().optional(),
  next_revision_days: z.number().int().min(0).max(3650).nullable().optional(),
  next_revision_date: z.string().max(20).nullable().optional(),
  next_revision_note: z.string().max(255).nullable().optional(),
  damage_photos: z.array(z.string()).max(8).optional(),
});

export class WorkOrderController {
  static async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const items = await WorkOrderModel.listByUnit(req.params.unitId, status);
    res.json({ items, total: items.length });
  }

  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const parsed = createWoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para abertura de OS.',
        issues: parsed.error.issues,
      });
      return;
    }
    const created = await WorkOrderModel.create(req.params.unitId, req.user.id, parsed.data);
    res.status(201).json(created);
  }

  static async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    const parsed = updateWoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para atualização de OS.',
        issues: parsed.error.issues,
      });
      return;
    }
    const updated = await WorkOrderModel.update(req.params.unitId, req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Ordem de serviço não encontrada.' });
      return;
    }
    res.json(updated);
  }

  static async receipt(req: AuthenticatedRequest, res: Response): Promise<void> {
    const wo = await WorkOrderModel.findById(req.params.unitId, req.params.id);
    if (!wo) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Ordem de serviço não encontrada.' });
      return;
    }
    res.json({
      title: `MG Motos — Comprovante OS #${wo.number}`,
      generated_at: new Date().toISOString(),
      work_order: wo,
      warranty_text: wo.warranty_days
        ? `Garantia de ${wo.warranty_days} dia(s)${wo.warranty_expires_at ? ` até ${wo.warranty_expires_at}` : ''}.`
        : 'Sem garantia registrada.',
      revision_text: wo.next_revision_date
        ? `Próxima revisão recomendada em ${wo.next_revision_date}${wo.next_revision_note ? ` — ${wo.next_revision_note}` : ''}.`
        : null,
    });
  }
}
