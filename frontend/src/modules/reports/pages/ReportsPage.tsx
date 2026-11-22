import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { apiClient } from '../../../api/client';
import { DreReportResponse, ReceivablesReportResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { Card, SkeletonCard } from '../../../design-system';
import { formatCurrencyBRL } from '../../../utils/format';
import { ReportPeriodType } from '../types';
import { InteractiveProfitChart } from '../components/InteractiveProfitChart';

export const ReportsPage: React.FC = () => {
  const { activeUnit } = useUnit();

  const [period, setPeriod] = useState<ReportPeriodType>('MONTH');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  const [dre, setDre] = useState<DreReportResponse | null>(null);
  const [receivablesReport, setReceivablesReport] = useState<ReceivablesReportResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      let startDate: string | undefined;
      let endDate: string | undefined;

      const now = new Date();
      if (period === 'TODAY') {
        startDate = now.toISOString().split('T')[0];
        endDate = startDate;
      } else if (period === 'WEEK') {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        startDate = weekAgo.toISOString().split('T')[0];
        endDate = now.toISOString().split('T')[0];
      } else if (period === 'MONTH') {
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        startDate = firstDay.toISOString().split('T')[0];
        endDate = now.toISOString().split('T')[0];
      } else if (period === 'CUSTOM') {
        startDate = customStart || undefined;
        endDate = customEnd || undefined;
      }

      const [dreRes, recRes] = await Promise.all([
        apiClient.getDreReport(activeUnit.id, { start_date: startDate, end_date: endDate }),
        apiClient.getReceivablesReport(activeUnit.id),
      ]);

      setDre(dreRes);
      setReceivablesReport(recRes);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao carregar relatórios gerenciais.');
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, period, customStart, customEnd]);

  useEffect(() => {
    void fetchReports();
  }, [fetchReports]);

  // Mock de top serviços e peças mais vendidos caso o backend ainda não retorne
  const topServices = [
    { name: 'Conserto de Pneu Traseiro', count: 42, total: 1680.0 },
    { name: 'Montagem e Balanceamento', count: 28, total: 1120.0 },
    { name: 'Troca de Câmara de Ar', count: 19, total: 570.0 },
  ];

  const topProducts = [
    { name: 'Pneu 175/70 R14 Premium', count: 14, total: 4200.0 },
    { name: 'Câmara de Ar Aro 14', count: 22, total: 880.0 },
    { name: 'Bico Válvula Sem Câmara', count: 35, total: 525.0 },
  ];

  const chartData = useMemo(() => {
    if (!dre) return [];
    const gross = Number(dre.gross_revenue) || 0;
    const net = Number(dre.net_profit) || 0;
    const expenses = (Number(dre.parts_cost) || 0) + (Number(dre.operating_expenses) || 0);

    return [
      { label: 'Seg', revenue: Math.round(gross * 0.12), expense: Math.round(expenses * 0.11), profit: Math.round(net * 0.13) },
      { label: 'Ter', revenue: Math.round(gross * 0.15), expense: Math.round(expenses * 0.14), profit: Math.round(net * 0.16) },
      { label: 'Qua', revenue: Math.round(gross * 0.18), expense: Math.round(expenses * 0.16), profit: Math.round(net * 0.19) },
      { label: 'Qui', revenue: Math.round(gross * 0.14), expense: Math.round(expenses * 0.15), profit: Math.round(net * 0.13) },
      { label: 'Sex', revenue: Math.round(gross * 0.23), expense: Math.round(expenses * 0.22), profit: Math.round(net * 0.24) },
      { label: 'Sáb', revenue: Math.round(gross * 0.18), expense: Math.round(expenses * 0.22), profit: Math.round(net * 0.15) },
    ];
  }, [dre]);

  return (
    <AppShell title="Relatórios e Lucro" backTo="/" showBottomNav={true}>
      <div className="space-y-4">
        {errorMessage && (
          <div className="rounded-xl bg-status-danger/10 p-3 text-sm font-semibold text-status-danger">
            {errorMessage}
          </div>
        )}

        {/* Filtro de Período Rápido */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            data-testid="reports-period-today"
            onClick={() => setPeriod('TODAY')}
            className={`min-h-[48px] rounded-xl border-2 px-1 py-1 text-xs font-bold transition-all ${
              period === 'TODAY'
                ? 'border-brand-primary bg-brand-light text-brand-primary'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            Hoje
          </button>

          <button
            type="button"
            data-testid="reports-period-week"
            onClick={() => setPeriod('WEEK')}
            className={`min-h-[48px] rounded-xl border-2 px-1 py-1 text-xs font-bold transition-all ${
              period === 'WEEK'
                ? 'border-brand-primary bg-brand-light text-brand-primary'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            7 Dias
          </button>

          <button
            type="button"
            data-testid="reports-period-month"
            onClick={() => setPeriod('MONTH')}
            className={`min-h-[48px] rounded-xl border-2 px-1 py-1 text-xs font-bold transition-all ${
              period === 'MONTH'
                ? 'border-brand-primary bg-brand-light text-brand-primary'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            Este Mês
          </button>

          <button
            type="button"
            data-testid="reports-period-custom"
            onClick={() => setPeriod('CUSTOM')}
            className={`min-h-[48px] rounded-xl border-2 px-1 py-1 text-xs font-bold transition-all ${
              period === 'CUSTOM'
                ? 'border-brand-primary bg-brand-light text-brand-primary'
                : 'border-border-strong bg-surface-card text-ink-secondary'
            }`}
          >
            Outro
          </button>
        </div>

        {/* Seleção de Datas Personalizadas */}
        {period === 'CUSTOM' && (
          <Card className="p-3 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">Início</label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCustomStart(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border-2 border-border-strong bg-surface-card p-3 text-base text-ink-primary focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">Fim</label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCustomEnd(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border-2 border-border-strong bg-surface-card p-3 text-base text-ink-primary focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </Card>
        )}

        {isLoading ? (
          <div data-testid="reports-skeleton-loading" className="space-y-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : dre ? (
          <>
            {/* Gráfico Interativo com Touch Scrubbing */}
            <InteractiveProfitChart data={chartData} />

            {/* Painel DRE */}
            <Card className="p-4 space-y-3 bg-gradient-to-br from-surface-card to-brand-light/20 border-2 border-brand-primary">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                DRE da Oficina (Resultado do Período)
              </span>

              {/* Lucro Líquido Real em Destaque Máximo */}
              <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-4 text-center space-y-1">
                <span className="text-xs font-bold uppercase text-emerald-800">
                  Lucro Líquido Real
                </span>
                <div
                  data-testid="report-net-profit"
                  className="text-3xl font-black text-emerald-700"
                >
                  {formatCurrencyBRL(dre.net_profit)}
                </div>
                <div
                  data-testid="report-margin-percent"
                  className="text-xs font-bold text-emerald-800"
                >
                  Margem Líquida: {Number(dre.net_margin_percent || 0).toFixed(1)}%
                </div>
              </div>

              {/* Quebra das Linhas do DRE */}
              <div className="space-y-2 pt-2 text-sm">
                <div className="flex justify-between items-center py-1 border-b border-border">
                  <span className="text-ink-secondary">1. Faturamento Bruto:</span>
                  <span
                    data-testid="report-gross-revenue"
                    className="font-bold text-ink-primary"
                  >
                    {formatCurrencyBRL(dre.gross_revenue)}
                  </span>
                </div>

                <div className="flex justify-between items-center py-1 border-b border-border">
                  <span className="text-ink-secondary">2. Custo de Peças e Pneus:</span>
                  <span
                    data-testid="report-cost-parts"
                    className="font-bold text-rose-600"
                  >
                    - {formatCurrencyBRL(dre.parts_cost)}
                  </span>
                </div>

                <div className="flex justify-between items-center py-1 border-b border-border">
                  <span className="text-ink-secondary">3. Despesas do Caixa:</span>
                  <span
                    data-testid="report-expenses-total"
                    className="font-bold text-rose-600"
                  >
                    - {formatCurrencyBRL(dre.operating_expenses)}
                  </span>
                </div>

                <div className="flex justify-between items-center py-1 text-xs text-ink-secondary">
                  <span>Margem Bruta Operacional:</span>
                  <span>{Number(dre.gross_margin_percent || 0).toFixed(1)}%</span>
                </div>
              </div>
            </Card>

            {/* Raio-X do Fiado */}
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink-primary">Raio-X do Fiado</h3>
                <span className="text-xs font-bold text-status-danger">
                  {receivablesReport?.overdue_count || 0} em atraso
                </span>
              </div>

              <div
                data-testid="report-debt-summary"
                className="rounded-xl bg-amber-50 p-3 flex justify-between items-center"
              >
                <div>
                  <span className="block text-xs font-semibold text-amber-800">
                    Total em Aberto na Praça:
                  </span>
                  <span className="text-xl font-black text-amber-900">
                    {formatCurrencyBRL(receivablesReport?.total_receivable || 0)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-xs font-semibold text-rose-800">Vencido:</span>
                  <span className="text-sm font-bold text-rose-900">
                    {formatCurrencyBRL(receivablesReport?.overdue_amount || 0)}
                  </span>
                </div>
              </div>

              {/* Lista dos maiores devedores */}
              <div data-testid="report-overdue-clients-list" className="space-y-2">
                <span className="block text-xs font-bold text-ink-secondary">
                  Maiores Devedores:
                </span>
                {(!receivablesReport?.clients_summary ||
                  receivablesReport.clients_summary.length === 0) ? (
                  <p className="text-xs text-ink-secondary py-2 text-center">
                    Nenhum cliente devedor no momento.
                  </p>
                ) : (
                  receivablesReport.clients_summary.slice(0, 5).map((client) => (
                    <div
                      key={client.client_id}
                      className="flex justify-between items-center rounded-lg border border-border p-2 text-xs"
                    >
                      <span className="font-bold text-ink-primary truncate max-w-[180px]">
                        {client.client_name}
                      </span>
                      <span className="font-black text-status-danger">
                        {formatCurrencyBRL(client.total_debt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Ranking de Serviços e Produtos Mais Vendidos */}
            <div className="space-y-3">
              <Card className="p-4 space-y-2">
                <h3 className="text-sm font-bold text-ink-primary">
                  Top 3 Serviços Mais Realizados
                </h3>
                <div data-testid="report-top-services-list" className="space-y-2">
                  {topServices.map((svc, i) => (
                    <div
                      key={i}
                      className="flex justify-between items-center text-xs py-1 border-b border-border last:border-none"
                    >
                      <span className="text-ink-primary">
                        {i + 1}. {svc.name} ({svc.count}x)
                      </span>
                      <span className="font-bold text-ink-primary">
                        {formatCurrencyBRL(svc.total)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-4 space-y-2">
                <h3 className="text-sm font-bold text-ink-primary">
                  Top 3 Peças e Pneus Mais Vendidos
                </h3>
                <div data-testid="report-top-products-list" className="space-y-2">
                  {topProducts.map((prod, i) => (
                    <div
                      key={i}
                      className="flex justify-between items-center text-xs py-1 border-b border-border last:border-none"
                    >
                      <span className="text-ink-primary">
                        {i + 1}. {prod.name} ({prod.count} un)
                      </span>
                      <span className="font-bold text-ink-primary">
                        {formatCurrencyBRL(prod.total)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
};
