import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { QuoteModel } from '../models/Quote.model';

const quoteItemSchema = z.object({
  item_type: z.enum(['SERVICE', 'PRODUCT']),
  product_id: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(160),
  quantity: z.number().int().min(1).max(999),
  unit_price: z.number().min(0),
});

const createQuoteSchema = z.object({
  client_id: z.string().uuid(),
  vehicle_id: z.string().uuid(),
  description: z.string().min(2).max(2000),
  discount: z.number().min(0).optional(),
  valid_until: z.string().max(20).nullable().optional(),
  items: z.array(quoteItemSchema).optional(),
});

const updateQuoteStatusSchema = z.object({
  status: z.enum(['DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'EXPIRED', 'CONVERTED']),
});

export class QuoteController {
  static async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    const items = await QuoteModel.listByUnit(req.params.unitId);
    res.json({ items, total: items.length });
  }

  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const parsed = createQuoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para orçamento.',
        issues: parsed.error.issues,
      });
      return;
    }
    const created = await QuoteModel.create(req.params.unitId, req.user.id, parsed.data);
    res.status(201).json(created);
  }

  static async updateStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const parsed = updateQuoteStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Status inválido.' });
      return;
    }
    const updated = await QuoteModel.updateStatus(
      req.params.unitId,
      req.params.id,
      parsed.data.status
    );
    if (!updated) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Orçamento não encontrado.' });
      return;
    }
    res.json(updated);
  }
}
