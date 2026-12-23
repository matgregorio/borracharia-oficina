import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { ProductModel } from '../models/Product.model';

const compatibleMotoSchema = z.object({
  brand: z.string().min(1).max(80),
  model: z.string().min(1).max(120),
  year_start: z.number().int().min(1960).max(2035).nullable().optional(),
  year_end: z.number().int().min(1960).max(2035).nullable().optional(),
});

const createProductSchema = z.object({
  sku: z.string().max(60).nullable().optional(),
  name: z.string().min(2).max(150),
  category: z.enum(['TIRE', 'PART', 'ACCESSORY', 'FLUID', 'OTHER']).default('PART'),
  is_tire: z.boolean().optional(),
  tire_measure: z.string().max(40).nullable().optional(),
  tire_brand: z.string().max(80).nullable().optional(),
  tire_model: z.string().max(80).nullable().optional(),
  tire_condition: z.enum(['NEW', 'USED']).nullable().optional(),
  cost_price: z.union([z.string(), z.number()]).optional(),
  sale_price: z.union([z.string(), z.number()]),
  initial_stock: z.number().int().min(0).optional(),
  min_stock_quantity: z.number().int().min(0).optional(),
  location: z.string().max(80).nullable().optional(),
  unit_measure: z.string().max(10).optional(),
  photo_url: z.string().max(650_000).nullable().optional(),
  compatible_motorcycles: z.array(compatibleMotoSchema).optional(),
});

const updateProductSchema = createProductSchema.partial().extend({
  stock_quantity: z.number().int().min(0).optional(),
  is_active: z.boolean().optional(),
});

export class InventoryController {
  static async listProducts(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const lowStockOnly = req.query.low_stock_only === 'true';

    const items = await ProductModel.listByUnit(unitId, { q, category, lowStockOnly });
    const isOwner = req.user?.role === 'OWNER' || req.user?.role === 'SUPER_ADMIN';

    const serialized = items.map((p) => {
      const base = {
        ...p,
        is_low_stock: p.stock_quantity <= p.min_stock_quantity,
      };
      if (!isOwner) {
        const { cost_price: _hidden, ...publicFields } = base;
        return publicFields;
      }
      return base;
    });

    res.json({
      items: serialized,
      total: serialized.length,
      page: 1,
      page_size: serialized.length || 50,
    });
  }

  static async createProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para cadastro de produto.',
        issues: parsed.error.issues,
      });
      return;
    }

    const created = await ProductModel.create(unitId, parsed.data, req.user!.id);
    res.status(201).json({
      ...created,
      is_low_stock: created.stock_quantity <= created.min_stock_quantity,
    });
  }

  static async updateProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId, id } = req.params;
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos para atualização de produto.',
        issues: parsed.error.issues,
      });
      return;
    }

    const updated = await ProductModel.update(unitId, id, parsed.data);
    if (!updated) {
      res.status(404).json({ code: 'PRODUCT_NOT_FOUND', message: 'Produto não encontrado.' });
      return;
    }

    res.json({
      ...updated,
      is_low_stock: updated.stock_quantity <= updated.min_stock_quantity,
    });
  }
}
