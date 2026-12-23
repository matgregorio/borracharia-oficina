import { query } from '../config/database';

export interface CompatibleMotorcycle {
  brand: string;
  model: string;
  year_start?: number | null;
  year_end?: number | null;
}

export interface ProductRow {
  id: string;
  unit_id: string;
  sku: string | null;
  name: string;
  category: string;
  is_tire: boolean;
  tire_measure: string | null;
  tire_brand: string | null;
  tire_model: string | null;
  tire_condition: string | null;
  cost_price: string;
  sale_price: string;
  stock_quantity: number;
  min_stock_quantity: number;
  supplier_id: string | null;
  location: string | null;
  unit_measure: string;
  photo_url: string | null;
  compatible_motorcycles: CompatibleMotorcycle[];
  is_active: boolean;
  created_at: string;
}

export interface ProductCreateInput {
  sku?: string | null;
  name: string;
  category: string;
  is_tire?: boolean;
  tire_measure?: string | null;
  tire_brand?: string | null;
  tire_model?: string | null;
  tire_condition?: string | null;
  cost_price?: string | number;
  sale_price: string | number;
  initial_stock?: number;
  min_stock_quantity?: number;
  location?: string | null;
  unit_measure?: string;
  photo_url?: string | null;
  compatible_motorcycles?: CompatibleMotorcycle[];
}

export interface ProductUpdateInput {
  sku?: string | null;
  name?: string;
  category?: string;
  is_tire?: boolean;
  cost_price?: string | number;
  sale_price?: string | number;
  stock_quantity?: number;
  min_stock_quantity?: number;
  location?: string | null;
  unit_measure?: string;
  photo_url?: string | null;
  compatible_motorcycles?: CompatibleMotorcycle[];
  is_active?: boolean;
}

export interface ListProductsFilters {
  q?: string;
  category?: string;
  lowStockOnly?: boolean;
}

export class ProductModel {
  static async listByUnit(
    unitId: string,
    filters: ListProductsFilters = {}
  ): Promise<ProductRow[]> {
    const clauses: string[] = ['unit_id = $1', 'is_active = TRUE'];
    const params: unknown[] = [unitId];
    let idx = 2;

    if (filters.category) {
      clauses.push(`category = $${idx}`);
      params.push(filters.category);
      idx += 1;
    }

    if (filters.lowStockOnly) {
      clauses.push('stock_quantity <= min_stock_quantity');
    }

    if (filters.q && filters.q.trim()) {
      const term = `%${filters.q.trim()}%`;
      clauses.push(
        `(name ILIKE $${idx} OR COALESCE(sku, '') ILIKE $${idx} OR COALESCE(tire_measure, '') ILIKE $${idx} OR COALESCE(tire_brand, '') ILIKE $${idx} OR COALESCE(compatible_motorcycles::text, '') ILIKE $${idx})`
      );
      params.push(term);
      idx += 1;
    }

    const res = await query<ProductRow>(
      `SELECT id, unit_id, sku, name, category, is_tire, tire_measure, tire_brand, tire_model,
              tire_condition, cost_price, sale_price, stock_quantity, min_stock_quantity,
              supplier_id, location, unit_measure, photo_url,
              COALESCE(compatible_motorcycles, '[]'::json) AS compatible_motorcycles,
              is_active, created_at
       FROM products
       WHERE ${clauses.join(' AND ')}
       ORDER BY name ASC`,
      params
    );
    return res.rows;
  }

  static async create(
    unitId: string,
    data: ProductCreateInput,
    createdBy: string
  ): Promise<ProductRow> {
    const isTire = Boolean(data.is_tire || data.category === 'TIRE');
    const res = await query<ProductRow>(
      `INSERT INTO products (
         unit_id, sku, name, category, is_tire, tire_measure, tire_brand, tire_model,
         tire_condition, cost_price, sale_price, stock_quantity, min_stock_quantity,
         location, unit_measure, photo_url, compatible_motorcycles, is_active, created_by
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8,
         $9, $10, $11, $12, $13,
         $14, $15, $16, $17::json, TRUE, $18
       )
       RETURNING id, unit_id, sku, name, category, is_tire, tire_measure, tire_brand, tire_model,
                 tire_condition, cost_price, sale_price, stock_quantity, min_stock_quantity,
                 supplier_id, location, unit_measure, photo_url,
                 COALESCE(compatible_motorcycles, '[]'::json) AS compatible_motorcycles,
                 is_active, created_at`,
      [
        unitId,
        data.sku?.trim() || null,
        data.name.trim(),
        data.category,
        isTire,
        data.tire_measure?.trim() || null,
        data.tire_brand?.trim() || null,
        data.tire_model?.trim() || null,
        data.tire_condition || null,
        Number(data.cost_price ?? 0).toFixed(2),
        Number(data.sale_price).toFixed(2),
        Number(data.initial_stock ?? 0),
        Number(data.min_stock_quantity ?? 0),
        data.location?.trim() || null,
        (data.unit_measure || 'UN').trim().toUpperCase(),
        data.photo_url || null,
        JSON.stringify(data.compatible_motorcycles || []),
        createdBy,
      ]
    );
    return res.rows[0];
  }

  static async update(
    unitId: string,
    id: string,
    data: ProductUpdateInput
  ): Promise<ProductRow | null> {
    const sets: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    const assign = (column: string, value: unknown, cast = '') => {
      sets.push(`${column} = $${idx}${cast}`);
      params.push(value);
      idx += 1;
    };

    if (data.sku !== undefined) assign('sku', data.sku?.trim() || null);
    if (data.name !== undefined) assign('name', data.name.trim());
    if (data.category !== undefined) assign('category', data.category);
    if (data.is_tire !== undefined) assign('is_tire', data.is_tire);
    if (data.cost_price !== undefined) assign('cost_price', Number(data.cost_price).toFixed(2));
    if (data.sale_price !== undefined) assign('sale_price', Number(data.sale_price).toFixed(2));
    if (data.stock_quantity !== undefined) assign('stock_quantity', Number(data.stock_quantity));
    if (data.min_stock_quantity !== undefined)
      assign('min_stock_quantity', Number(data.min_stock_quantity));
    if (data.location !== undefined) assign('location', data.location?.trim() || null);
    if (data.unit_measure !== undefined) assign('unit_measure', data.unit_measure.trim().toUpperCase());
    if (data.photo_url !== undefined) assign('photo_url', data.photo_url || null);
    if (data.compatible_motorcycles !== undefined) {
      assign('compatible_motorcycles', JSON.stringify(data.compatible_motorcycles), '::json');
    }
    if (data.is_active !== undefined) assign('is_active', data.is_active);

    if (sets.length === 0) {
      const current = await query<ProductRow>(
        `SELECT id, unit_id, sku, name, category, is_tire, tire_measure, tire_brand, tire_model,
                tire_condition, cost_price, sale_price, stock_quantity, min_stock_quantity,
                supplier_id, location, unit_measure, photo_url,
                COALESCE(compatible_motorcycles, '[]'::json) AS compatible_motorcycles,
                is_active, created_at
         FROM products
         WHERE unit_id = $1 AND id = $2
         LIMIT 1`,
        [unitId, id]
      );
      return current.rows[0] || null;
    }

    sets.push('updated_at = NOW()');
    params.push(unitId, id);

    const res = await query<ProductRow>(
      `UPDATE products
       SET ${sets.join(', ')}
       WHERE unit_id = $${idx} AND id = $${idx + 1}
       RETURNING id, unit_id, sku, name, category, is_tire, tire_measure, tire_brand, tire_model,
                 tire_condition, cost_price, sale_price, stock_quantity, min_stock_quantity,
                 supplier_id, location, unit_measure, photo_url,
                 COALESCE(compatible_motorcycles, '[]'::json) AS compatible_motorcycles,
                 is_active, created_at`,
      params
    );
    return res.rows[0] || null;
  }
}
