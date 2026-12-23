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

const createVehicleSchema = z.object({
  license_plate: z.string().min(4).max(12),
  vehicle_type: z.enum(['MOTORCYCLE', 'CAR', 'OTHER']).optional(),
  brand: z.string().min(1).max(60),
  model: z.string().min(1).max(100),
  year: z.number().int().min(1950).max(2035).nullable().optional(),
  color: z.string().max(40).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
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

  static async listVehicles(req: AuthenticatedRequest, res: Response): Promise<void> {
    const clientId = typeof req.params.clientId === 'string' ? req.params.clientId : undefined;
    const items = await ClientModel.listVehicles(clientId);
    res.json({ items, total: items.length });
  }

  static async createVehicle(req: AuthenticatedRequest, res: Response): Promise<void> {
    const parsed = createVehicleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para cadastro de veículo.',
        issues: parsed.error.issues,
      });
      return;
    }
    const created = await ClientModel.createVehicle(req.params.clientId, parsed.data);
    res.status(201).json(created);
  }
}
