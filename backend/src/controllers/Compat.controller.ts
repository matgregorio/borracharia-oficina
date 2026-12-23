import { Response } from 'express';
import { query } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { CashRegisterModel } from '../models/CashRegister.model';
import { ProductModel } from '../models/Product.model';
import { ReportModel } from '../models/Report.model';
import { WorkOrderModel } from '../models/WorkOrder.model';
import { env } from '../config/env';

export class CompatController {
  // GET /units/:unitId/inventory/alerts
  static async inventoryAlerts(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const rows = await ProductModel.listByUnit(unitId, { lowStockOnly: true });
    const outOfStock = rows.filter((p) => p.stock_quantity <= 0).length;
    const lowStock = rows.filter((p) => p.stock_quantity > 0).length;
    res.json({
      low_stock_count: lowStock,
      out_of_stock_count: outOfStock,
      total_alerts: rows.length,
      items: rows,
    });
  }

  // GET /units/:unitId/inventory/products/:id
  static async getProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId, id } = req.params;
    const all = await ProductModel.listByUnit(unitId, {});
    const found = all.find((p) => p.id === id);
    if (!found) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Produto não encontrado.' });
      return;
    }
    res.json({
      ...found,
      is_low_stock: found.stock_quantity <= found.min_stock_quantity,
    });
  }

  // GET /units/:unitId/inventory/products/:id/price-history
  static async priceHistory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId, id } = req.params;
    const r = await query(
      `SELECT id, product_id, old_cost_price, new_cost_price, old_sale_price, new_sale_price,
              reason, changed_at, changed_by
       FROM product_price_history
       WHERE unit_id = $1 AND product_id = $2
       ORDER BY changed_at DESC
       LIMIT 50`,
      [unitId, id]
    ).catch(() => ({ rows: [] }));
    res.json(r.rows);
  }

  // GET /units/:unitId/inventory/suppliers
  static async suppliers(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const r = await query(
      `SELECT id, unit_id, name, contact_name, phone, email, cnpj, notes, is_active
       FROM suppliers
       WHERE unit_id = $1 AND is_active = TRUE
       ORDER BY name ASC`,
      [unitId]
    ).catch(() => ({ rows: [] }));
    res.json(r.rows);
  }

  // GET /units/:unitId/inventory/movements
  static async stockMovements(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const r = await query(
      `SELECT id, unit_id, product_id, movement_type, quantity, previous_stock, new_stock,
              unit_cost, reason, created_at
       FROM stock_movements
       WHERE unit_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [unitId]
    ).catch(() => ({ rows: [] }));
    res.json({ items: r.rows, total: r.rows.length, page: 1, page_size: 100 });
  }

  // GET /units/:unitId/cash-registers/current
  static async currentCashRegister(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const { unitId } = req.params;
    const summary = await CashRegisterModel.getSummary(unitId, req.user.id);
    const movements = summary.movements.map((m) => ({
      id: m.id,
      cash_register_id: m.cash_register_id,
      unit_id: m.unit_id,
      type:
        m.movement_type === 'OUTFLOW' ||
        m.movement_type === 'EXPENSE' ||
        m.movement_type === 'WITHDRAWAL'
          ? 'OUTFLOW'
          : 'INFLOW',
      movement_type: m.movement_type,
      category: m.category,
      payment_method: m.payment_method,
      amount: Number(m.amount),
      description: m.description,
      reference_type: m.reference_type,
      reference_id: m.reference_id,
      created_at: m.created_at,
    }));

    res.json({
      id: summary.register_id,
      unit_id: unitId,
      status: 'OPEN',
      initial_balance: 0,
      opening_balance: 0,
      total_inflows: Number(summary.total_inflows),
      total_outflows: Number(summary.total_outflows),
      current_balance: Number(summary.current_balance),
      expected_balance: Number(summary.current_balance),
      movements,
    });
  }

  // POST /units/:unitId/cash-registers/movements
  static async addCashMovementCompat(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const b = req.body as {
      type?: string;
      movement_type?: string;
      category?: string;
      payment_method?: string;
      amount?: number | string;
      description?: string;
    };
    const rawType = String(b.type || b.movement_type || 'INFLOW').toUpperCase();
    const movement_type: 'INFLOW' | 'OUTFLOW' = rawType === 'OUTFLOW' ? 'OUTFLOW' : 'INFLOW';
    const amount = Number(String(b.amount || 0).replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Informe um valor positivo.' });
      return;
    }
    const created = await CashRegisterModel.addMovement(req.params.unitId, req.user.id, {
      movement_type,
      category: b.category || (movement_type === 'INFLOW' ? 'SALE' : 'EXPENSE'),
      payment_method: b.payment_method || 'CASH',
      amount,
      description: b.description || (movement_type === 'INFLOW' ? 'Entrada manual' : 'Saída manual'),
    });
    res.status(201).json({
      ...created,
      type: movement_type,
      amount: Number(created.amount),
    });
  }

  // GET /units/:unitId/reports/dre
  static async dreReport(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const summary = await ReportModel.getSummary(unitId);
    const gross = Number(summary.total_revenue);
    const expenses = Number(summary.total_expenses);
    const net = Number(summary.net_profit);
    const margin = gross > 0 ? (net / gross) * 100 : 0;

    res.json({
      period_start: req.query.start_date || null,
      period_end: req.query.end_date || null,
      gross_revenue: gross.toFixed(2),
      parts_cost: '0.00',
      operating_expenses: expenses.toFixed(2),
      discounts: '0.00',
      net_profit: net.toFixed(2),
      net_margin_percent: margin.toFixed(2),
      services_revenue: '0.00',
      products_revenue: gross.toFixed(2),
      completed_work_orders: summary.completed_work_orders,
    });
  }

  // GET /units/:unitId/reports/receivables
  static async receivablesReport(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { unitId } = req.params;
    const today = new Date().toISOString().slice(0, 10);
    const r = await query<{
      total_receivable: string;
      pending_count: string;
      overdue_count: string;
      overdue_amount: string;
    }>(
      `SELECT
         COALESCE(SUM(current_balance), 0) AS total_receivable,
         COUNT(*) AS pending_count,
         COUNT(*) FILTER (WHERE due_date < $2) AS overdue_count,
         COALESCE(SUM(CASE WHEN due_date < $2 THEN current_balance ELSE 0 END), 0) AS overdue_amount
       FROM receivables
       WHERE unit_id = $1 AND status <> 'PAID'`,
      [unitId, today]
    );
    const row = r.rows[0];
    res.json({
      total_receivable: Number(row?.total_receivable || 0).toFixed(2),
      pending_count: Number(row?.pending_count || 0),
      overdue_count: Number(row?.overdue_count || 0),
      overdue_amount: Number(row?.overdue_amount || 0).toFixed(2),
    });
  }

  // GET /units/:unitId/reports/cash-summary
  static async cashSummaryReport(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Não autenticado.' });
      return;
    }
    const summary = await CashRegisterModel.getSummary(req.params.unitId, req.user.id);
    const byMethod = new Map<string, number>();
    for (const m of summary.movements) {
      if (m.movement_type === 'OUTFLOW') continue;
      const key = m.payment_method || 'OTHER';
      byMethod.set(key, (byMethod.get(key) || 0) + Number(m.amount));
    }
    res.json({
      total_inflows: summary.total_inflows,
      total_outflows: summary.total_outflows,
      net_balance: summary.current_balance,
      by_payment_method: Array.from(byMethod.entries()).map(([payment_method, total]) => ({
        payment_method,
        total: total.toFixed(2),
      })),
    });
  }

  // GET /payment-methods
  static async paymentMethods(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const r = await query(
      `SELECT id, code, name, is_active FROM payment_methods WHERE is_active = TRUE ORDER BY name ASC`
    );
    res.json(r.rows);
  }

  // GET /units/:unitId/work-orders/:id
  static async getWorkOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const wo = await WorkOrderModel.findById(req.params.unitId, req.params.id);
    if (!wo) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Ordem de serviço não encontrada.' });
      return;
    }
    res.json(wo);
  }

  // POST /units/:unitId/ai/interpret
  static async aiInterpret(req: AuthenticatedRequest, res: Response): Promise<void> {
    const body = (req.body || {}) as { text?: string; message?: string; screen_context?: string };
    const text = String(body.text || body.message || '').trim();
    const screen = String(body.screen_context || 'home');

    if (!env.geminiApiKey) {
      res.json({
        intent: 'GENERAL_HELP',
        confidence: 0.9,
        summary: 'GEMINI_API_KEY não configurada no servidor.',
        message: 'Configure GEMINI_API_KEY nas variáveis de ambiente para ativar a IA Gemini.',
        screen_context: screen,
        suggested_fields: {},
        requires_confirmation: false,
      });
      return;
    }

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        env.geminiModel
      )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
      const gRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: `Você é a IA assistente da MG Motos. Tela atual: ${screen}. Responda em PT-BR curto e objetivo.`,
              },
            ],
          },
          contents: [{ role: 'user', parts: [{ text: text || 'Olá' }] }],
          generationConfig: { temperature: 0.25, maxOutputTokens: 500 },
        }),
      });
      const json = (await gRes.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const reply = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'Entendido.';
      res.json({
        intent: 'GENERAL_HELP',
        confidence: 0.92,
        summary: reply,
        message: reply,
        screen_context: screen,
        suggested_fields: {},
        requires_confirmation: false,
      });
    } catch (err) {
      res.status(502).json({
        code: 'GEMINI_ERROR',
        message: err instanceof Error ? err.message : 'Erro ao consultar Gemini.',
      });
    }
  }
}
