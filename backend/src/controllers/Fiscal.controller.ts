import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { FiscalModel } from '../models/Fiscal.model';

const fiscalConfigSchema = z.object({
  cnpj: z.string().max(20).nullable().optional(),
  legal_name: z.string().max(180).nullable().optional(),
  trade_name: z.string().max(180).nullable().optional(),
  state_registration: z.string().max(40).nullable().optional(),
  municipal_registration: z.string().max(40).nullable().optional(),
  tax_regime: z.string().max(40).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().max(4).nullable().optional(),
  environment: z.enum(['HOMOLOGATION', 'PRODUCTION']).optional(),
  nfse_enabled: z.boolean().optional(),
  nfce_enabled: z.boolean().optional(),
  nfe_enabled: z.boolean().optional(),
  default_ncm: z.string().max(16).nullable().optional(),
  default_cfop_product: z.string().max(10).nullable().optional(),
});

export class FiscalController {
  static async getConfig(req: AuthenticatedRequest, res: Response): Promise<void> {
    const config = await FiscalModel.getConfig(req.params.unitId);
    res.json(
      config || {
        unit_id: req.params.unitId,
        environment: 'HOMOLOGATION',
        nfse_enabled: false,
        nfce_enabled: false,
        nfe_enabled: false,
      }
    );
  }

  static async upsertConfig(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const parsed = fiscalConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Configuração fiscal inválida.',
        issues: parsed.error.issues,
      });
      return;
    }
    const saved = await FiscalModel.upsertConfig(req.params.unitId, req.user.id, parsed.data);
    res.json(saved);
  }

  static async listDocuments(req: AuthenticatedRequest, res: Response): Promise<void> {
    const items = await FiscalModel.listDocuments(req.params.unitId);
    res.json({ items, total: items.length });
  }
}
