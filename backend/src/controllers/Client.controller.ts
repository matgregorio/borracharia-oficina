import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { ClientModel } from '../models/Client.model';

const createClientSchema = z.object({
  full_name: z.string().min(2).max(150),
  nickname: z.string().max(80).nullable().optional(),
  phone: z.string().max(30).nullable().optional(),
  cpf_cnpj: z.string().max(20).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export class ClientController {
  static async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const items = await ClientModel.list(q);
    res.json({ items, total: items.length, page: 1, page_size: 100 });
  }

  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    const parsed = createClientSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para cadastro de cliente.',
        issues: parsed.error.issues,
      });
      return;
    }

    const created = await ClientModel.create(parsed.data);
    res.status(201).json(created);
  }
}
