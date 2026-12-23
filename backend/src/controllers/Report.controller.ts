import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { ReportModel } from '../models/Report.model';

export class ReportController {
  static async summary(req: AuthenticatedRequest, res: Response): Promise<void> {
    const summary = await ReportModel.getSummary(req.params.unitId);
    res.json(summary);
  }
}
