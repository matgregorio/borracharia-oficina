import { query } from '../config/database';

export interface ReportSummary {
  total_revenue: string;
  total_expenses: string;
  net_profit: string;
  open_work_orders: number;
  completed_work_orders: number;
  pending_receivables_count: number;
  pending_receivables_amount: string;
  low_stock_count: number;
  low_stock_items: { id: string; name: string; stock_quantity: number; min_stock_quantity: number }[];
}

export class ReportModel {
  static async getSummary(unitId: string): Promise<ReportSummary> {
    const [cashRes, woRes, recRes, stockRes] = await Promise.all([
      query<{ revenue: string; expenses: string }>(
        `SELECT
           COALESCE(SUM(CASE WHEN movement_type IN ('INFLOW', 'SALE', 'RECEIVABLE_PAYMENT', 'SUPPLY') THEN amount ELSE 0 END), 0) AS revenue,
           COALESCE(SUM(CASE WHEN movement_type IN ('OUTFLOW', 'EXPENSE', 'WITHDRAWAL') THEN amount ELSE 0 END), 0) AS expenses
         FROM cash_movements
         WHERE unit_id = $1`,
        [unitId]
      ),
      query<{ open_count: string; completed_count: string }>(
        `SELECT
           COUNT(*) FILTER (WHERE status NOT IN ('COMPLETED', 'DELIVERED', 'CANCELED')) AS open_count,
           COUNT(*) FILTER (WHERE status IN ('COMPLETED', 'DELIVERED')) AS completed_count
         FROM work_orders
         WHERE unit_id = $1`,
        [unitId]
      ),
      query<{ cnt: string; amt: string }>(
        `SELECT COUNT(*) AS cnt, COALESCE(SUM(current_balance), 0) AS amt
         FROM receivables
         WHERE unit_id = $1 AND status <> 'PAID'`,
        [unitId]
      ),
      query<{ id: string; name: string; stock_quantity: number; min_stock_quantity: number }>(
        `SELECT id, name, stock_quantity, min_stock_quantity
         FROM products
         WHERE unit_id = $1 AND is_active = TRUE AND stock_quantity <= min_stock_quantity
         ORDER BY stock_quantity ASC
         LIMIT 30`,
        [unitId]
      ),
    ]);

    const rev = Number(cashRes.rows[0]?.revenue || 0);
    const exp = Number(cashRes.rows[0]?.expenses || 0);

    return {
      total_revenue: rev.toFixed(2),
      total_expenses: exp.toFixed(2),
      net_profit: (rev - exp).toFixed(2),
      open_work_orders: Number(woRes.rows[0]?.open_count || 0),
      completed_work_orders: Number(woRes.rows[0]?.completed_count || 0),
      pending_receivables_count: Number(recRes.rows[0]?.cnt || 0),
      pending_receivables_amount: Number(recRes.rows[0]?.amt || 0).toFixed(2),
      low_stock_count: stockRes.rows.length,
      low_stock_items: stockRes.rows,
    };
  }
}
