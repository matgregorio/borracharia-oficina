import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { UnitModel } from '../models/Unit.model';

const toggleModuleSchema = z.object({
  is_enabled: z.boolean(),
});

export class UnitController {
  static async list(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const units = await UnitModel.listActive();
    res.json(units);
  }

  static async listModules(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const modules = await UnitModel.listModulesByUnit(unitId);
    res.json(modules);
  }

  static async updateModule(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const parsed = toggleModuleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Informe is_enabled (boolean).' });
      return;
    }
    const { unitId, moduleKey } = req.params;
    const updated = await UnitModel.updateModule(
      unitId,
      moduleKey,
      parsed.data.is_enabled,
      req.user.id
    );
    if (!updated) {
      res.status(404).json({ code: 'MODULE_NOT_FOUND', message: 'Módulo não encontrado.' });
      return;
    }
    res.json(updated);
  }
}
