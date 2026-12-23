import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { CashRegisterModel } from '../models/CashRegister.model';

const createMovementSchema = z.object({
  movement_type: z.enum(['INFLOW', 'OUTFLOW']),
  category: z.string().min(2).max(60),
  payment_method: z.string().min(2).max(40),
  amount: z.number().positive(),
  description: z.string().min(2).max(240),
});

export class CashRegisterController {
  static async summary(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const summary = await CashRegisterModel.getSummary(req.params.unitId, req.user.id);
    res.json(summary);
  }

  static async addMovement(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const parsed = createMovementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para lançamento no caixa.',
        issues: parsed.error.issues,
      });
      return;
    }
    const movement = await CashRegisterModel.addMovement(
      req.params.unitId,
      req.user.id,
      parsed.data
    );
    res.status(201).json(movement);
  }
}
