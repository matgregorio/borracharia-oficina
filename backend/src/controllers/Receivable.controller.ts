import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { ReceivableModel } from '../models/Receivable.model';

const createReceivableSchema = z.object({
  client_id: z.string().uuid().nullable().optional(),
  customer_name: z.string().max(150).nullable().optional(),
  customer_phone: z.string().max(30).nullable().optional(),
  original_amount: z.number().positive(),
  due_date: z.string().min(8).max(20),
  description: z.string().min(2).max(240),
  work_order_id: z.string().uuid().nullable().optional(),
});

const payReceivableSchema = z.object({
  amount: z.number().positive(),
  payment_method: z.string().min(2).max(40),
  notes: z.string().max(500).nullable().optional(),
});

export class ReceivableController {
  static async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    const items = await ReceivableModel.listByUnit(req.params.unitId);
    res.json({ items, total: items.length });
  }

  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const parsed = createReceivableSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para fiado.',
        issues: parsed.error.issues,
      });
      return;
    }
    const created = await ReceivableModel.create(req.params.unitId, req.user.id, parsed.data);
    res.status(201).json(created);
  }

  static async pay(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const parsed = payReceivableSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para baixa de fiado.',
        issues: parsed.error.issues,
      });
      return;
    }
    const result = await ReceivableModel.addPayment(
      req.params.unitId,
      req.params.id,
      req.user.id,
      parsed.data
    );
    if (!result) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Fiado não encontrado.' });
      return;
    }
    res.status(201).json(result);
  }
}
