import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { UnitModel } from '../models/Unit.model';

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
}
