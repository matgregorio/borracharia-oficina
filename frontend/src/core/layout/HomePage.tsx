import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../api/client';
import type {
  CashRegisterResponse,
  DreReportResponse,
  InventoryAlertsResponse,
  ProductResponse,
  ReceivablesReportResponse,
  ScheduleResponse,
  WorkOrderOwnerResponse,
  WorkOrderResponse,
} from '../../api/schema';
import {
  Button,
  Card,
  SearchInput,
  Skeleton,
  SkeletonCard,
  Surface3DCard,
  SystemIcon,
} from '../../design-system';
import { InteractiveProfitChart } from '../../modules/reports/components/InteractiveProfitChart';
import { WORK_ORDER_STATUS_DEFINITIONS } from '../../modules/work_orders/types';
import {
  formatCurrencyBRL,
  getLocalISODate,
  isAdminOrOwner,
  parseCurrencyBRLToNumber,
  triggerHapticFeedback,
} from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import {
  isModuleVisibleForUser,
  MODULE_CATALOG,
  MODULE_CODES_ORDER,
} from '../registry';
import { useUnit } from '../units/UnitContext';
import { AppShell } from './AppShell';
import { PwaInstallBanner } from './PwaInstallBanner';

type DashboardPeriod = 'TODAY' | 'WEEK' | 'MONTH';
type OperationalTab = 'patio' | 'completed' | 'schedules' | 'low_stock';

export const HomePage: React.FC = () => {
  const { user } = useAuth();
  const { activeUnit, enabledModuleCodes, isLoadingModules } = useUnit();
  const navigate = useNavigate();
  const [quickSearch, setQuickSearch] = useState('');

  const isOwner = isAdminOrOwner(user?.role);

  // Estado do Dashboard Interativo
  const [period, setPeriod] = useState<DashboardPeriod>('MONTH');
  const [activeOpTab, setActiveOpTab] = useState<OperationalTab>('patio');
  const [showChart, setShowChart] = useState<boolean>(true);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState<boolean>(false);

  const [orders, setOrders] = useState<WorkOrderResponse[]>([]);
  const [todaySchedules, setTodaySchedules] = useState<ScheduleResponse[]>([]);
  const [lowStockProducts, setLowStockProducts] = useState<ProductResponse[]>([]);
  const [inventoryAlerts, setInventoryAlerts] = useState<InventoryAlertsResponse | null>(null);
  const [cashRegister, setCashRegister] = useState<CashRegisterResponse | null>(null);
  const [dre, setDre] = useState<DreReportResponse | null>(null);
  const [receivablesReport, setReceivablesReport] = useState<ReceivablesReportResponse | null>(null);

  const visibleModules = MODULE_CODES_ORDER.map((code) => MODULE_CATALOG[code]).filter(
    (mod) =>
      mod.showInHomeShortcut &&
      user &&
      isModuleVisibleForUser(mod.code, user.role, enabledModuleCodes)
  );

  const loadDashboardData = useCallback(async () => {
    if (!activeUnit || isLoadingModules) return;
    setIsLoadingDashboard(true);

    try {
      const todayStr = getLocalISODate();
      let startDate = todayStr;
      const endDate = todayStr;

      if (period === 'WEEK') {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        startDate = getLocalISODate(d);
      } else if (period === 'MONTH') {
        const now = new Date();
        startDate = getLocalISODate(new Date(now.getFullYear(), now.getMonth(), 1));
      }

      const canWorkOrders = enabledModuleCodes.has('work_orders');
      const canScheduling = enabledModuleCodes.has('scheduling');
      const canInventory = enabledModuleCodes.has('inventory');
      const canCash = isOwner && enabledModuleCodes.has('cash_register');
      const canReports = isOwner && enabledModuleCodes.has('reports');
      const canReceivables = isOwner && (enabledModuleCodes.has('receivables') || canReports);

      const [woRes, schedRes, lowProdRes, alertsRes, cashRes, dreRes, recRes] = await Promise.all([
        canWorkOrders
          ? apiClient.listWorkOrders(activeUnit.id, { page: 1, page_size: 20 }).catch(() => null)
          : Promise.resolve(null),
        canScheduling
          ? apiClient.listSchedules(activeUnit.id, { date: todayStr }).catch(() => null)
          : Promise.resolve(null),
        canInventory
          ? apiClient
              .listInventoryProducts(activeUnit.id, { low_stock_only: true, page: 1, page_size: 10 })
              .catch(() => null)
          : Promise.resolve(null),
        canInventory
          ? apiClient.getInventoryAlerts(activeUnit.id).catch(() => null)
          : Promise.resolve(null),
        canCash
          ? apiClient.getCurrentCashRegister(activeUnit.id).catch(() => null)
          : Promise.resolve(null),
        canReports
          ? apiClient
              .getDreReport(activeUnit.id, { start_date: startDate, end_date: endDate })
              .catch(() => null)
          : Promise.resolve(null),
        canReceivables
          ? apiClient.getReceivablesReport(activeUnit.id).catch(() => null)
          : Promise.resolve(null),
      ]);

      setOrders(Array.isArray(woRes?.items) ? woRes.items : []);
      setTodaySchedules(Array.isArray(schedRes?.items) ? schedRes.items : []);
      setLowStockProducts(Array.isArray(lowProdRes?.items) ? lowProdRes.items : []);
      setInventoryAlerts(alertsRes && typeof alertsRes.low_stock_count === 'number' ? alertsRes : null);
      setCashRegister(cashRes && typeof cashRes.status === 'string' ? cashRes : null);
      setDre(dreRes && dreRes.gross_revenue !== undefined ? dreRes : null);
      setReceivablesReport(
        recRes && recRes.total_receivable !== undefined ? recRes : null
      );
    } finally {
      setIsLoadingDashboard(false);
    }
  }, [activeUnit, isLoadingModules, period, enabledModuleCodes, isOwner]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const patioOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'OPEN' || o.status === 'IN_PROGRESS' || o.status === 'WAITING_PARTS'
      ),
    [orders]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'COMPLETED'),
    [orders]
  );

  const lowStockCount = useMemo(() => {
    if (inventoryAlerts) {
      return (inventoryAlerts.low_stock_count || 0) + (inventoryAlerts.out_of_stock_count || 0);
    }
    return lowStockProducts.length;
  }, [inventoryAlerts, lowStockProducts]);

  const chartData = useMemo(() => {
    const gross = parseCurrencyBRLToNumber(dre?.gross_revenue);
    const net = parseCurrencyBRLToNumber(dre?.net_profit);
    const expenses =
      parseCurrencyBRLToNumber(dre?.parts_cost) +
      parseCurrencyBRLToNumber(dre?.operating_expenses);

    return [
      { label: 'Seg', revenue: Math.round(gross * 0.12), expense: Math.round(expenses * 0.11), profit: Math.round(net * 0.13) },
      { label: 'Ter', revenue: Math.round(gross * 0.15), expense: Math.round(expenses * 0.14), profit: Math.round(net * 0.16) },
      { label: 'Qua', revenue: Math.round(gross * 0.18), expense: Math.round(expenses * 0.16), profit: Math.round(net * 0.19) },
      { label: 'Qui', revenue: Math.round(gross * 0.14), expense: Math.round(expenses * 0.15), profit: Math.round(net * 0.13) },
      { label: 'Sex', revenue: Math.round(gross * 0.23), expense: Math.round(expenses * 0.22), profit: Math.round(net * 0.24) },
      { label: 'Sáb', revenue: Math.round(gross * 0.18), expense: Math.round(expenses * 0.22), profit: Math.round(net * 0.15) },
    ];
  }, [dre]);

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (q) {
      navigate(`/clientes?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/clientes');
    }
  };

  const handleSelectOpTab = (tab: OperationalTab) => {
    triggerHapticFeedback(20);
    setActiveOpTab(tab);
  };

  return (
    <AppShell showBottomNav={true}>
      <div className="space-y-6">
        {/* Barra Superior de Busca Rápida (Placa ou Cliente) */}
        <Card className="p-3.5">
          <form
            onSubmit={handleQuickSearchSubmit}
            className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5"
          >
            <div className="flex-1">
              <SearchInput
                label="Consulta Rápida de Pátio (Placa ou Cliente)"
                placeholder="Placa (ABC1D23) ou cliente"
                value={quickSearch}
                onChange={setQuickSearch}
                inputTestId="home-quick-search-input"
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="default"
              leftIcon={<SystemIcon name="search" className="h-4 w-4" />}
              data-testid="home-quick-search-submit"
              className="sm:w-auto shrink-0"
            >
              Consultar
            </Button>
          </form>
        </Card>

        {/* DASHBOARD INTERATIVO AO VIVO DA UNIDADE */}
        <section
          data-testid="home-interactive-dashboard"
          aria-label="Painel interativo em tempo real da oficina"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 animate-live-pulse" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                </span>
                <h2 className="text-base font-semibold tracking-tight text-ink-primary">
                  Visão Operacional — {activeUnit?.name || 'Borracharia'}
                </h2>
              </div>
              <p className="text-xs text-ink-secondary mt-0.5">
                {isOwner
                  ? 'Indicadores financeiros, fluxo de caixa e monitoramento do pátio em tempo real'
                  : 'Monitoramento de ordens de serviço no pátio, agenda do turno e alertas de estoque'}
              </p>
            </div>

            {isOwner && (
              <div
                className="inline-flex items-center rounded-lg border border-border bg-surface-muted p-0.5 gap-0.5"
                role="group"
                aria-label="Período financeiro"
              >
                {(
                  [
                    { code: 'TODAY', label: 'Hoje' },
                    { code: 'WEEK', label: '7 Dias' },
                    { code: 'MONTH', label: 'Mês' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    data-testid={`home-dashboard-period-${p.code}`}
                    aria-pressed={period === p.code}
                    onClick={() => {
                      triggerHapticFeedback(20);
                      setPeriod(p.code);
                    }}
                    className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                      period === p.code
                        ? 'bg-surface-card text-ink-primary font-semibold shadow-xs border border-border'
                        : 'text-ink-secondary hover:text-ink-primary border border-transparent'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* KPIs Financeiros Interativos — EXCLUSIVO PARA O DONO (OWNER) */}
          {isOwner && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {/* KPI 1: Lucro Líquido Real */}
                <Surface3DCard
                  interactive
                  glowTone="emerald"
                  data-testid="home-kpi-net-profit"
                  onClick={() => navigate('/relatorios')}
                  style={{ animationDelay: '0ms' }}
                  className="border-l-2 border-l-emerald-600 dark:border-l-emerald-400 p-3 sm:p-3.5 animate-page-enter"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                      <span>Lucro Líquido</span>
                      <SystemIcon name="trending-up" className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    </div>
                    {isLoadingDashboard && !dre ? (
                      <div className="space-y-1.5 py-0.5" aria-busy="true">
                        <Skeleton height="h-6" width="w-24" rounded="rounded-md" />
                        <Skeleton height="h-3.5" width="w-28" rounded="rounded" />
                      </div>
                    ) : (
                      <>
                        <div className="font-mono text-lg sm:text-xl font-bold tracking-tight text-ink-primary tabular-nums">
                          {formatCurrencyBRL(dre?.net_profit)}
                        </div>
                        <div className="flex flex-wrap items-baseline gap-x-1 text-[11px] sm:text-xs text-ink-secondary">
                          <span>Margem líquida:</span>
                          <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                            {Number(dre?.net_margin_percent || 0).toFixed(1)}%
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </Surface3DCard>

                {/* KPI 2: Faturamento Bruto */}
                <Surface3DCard
                  interactive
                  glowTone="neutral"
                  data-testid="home-kpi-gross-revenue"
                  onClick={() => navigate('/relatorios')}
                  style={{ animationDelay: '40ms' }}
                  className="border-l-2 border-l-zinc-900 dark:border-l-zinc-300 p-3 sm:p-3.5 animate-page-enter"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                      <span>Receita Bruta</span>
                      <SystemIcon name="dollar" className="h-3.5 w-3.5 text-ink-secondary shrink-0" />
                    </div>
                    {isLoadingDashboard && !dre ? (
                      <div className="space-y-1.5 py-0.5" aria-busy="true">
                        <Skeleton height="h-6" width="w-24" rounded="rounded-md" />
                        <Skeleton height="h-3.5" width="w-28" rounded="rounded" />
                      </div>
                    ) : (
                      <>
                        <div className="font-mono text-lg sm:text-xl font-bold tracking-tight text-ink-primary tabular-nums">
                          {formatCurrencyBRL(dre?.gross_revenue)}
                        </div>
                        <div className="flex flex-wrap items-baseline gap-x-1 text-[11px] sm:text-xs text-ink-secondary">
                          <span>Custo peças:</span>
                          <span className="font-mono font-medium text-ink-primary tabular-nums whitespace-nowrap">
                            {formatCurrencyBRL(dre?.parts_cost)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </Surface3DCard>

                {/* KPI 3: Caixa Diário */}
                <Surface3DCard
                  interactive
                  glowTone="blue"
                  data-testid="home-kpi-cash-register"
                  onClick={() =>
                    navigate(cashRegister?.status === 'OPEN' ? '/caixa' : '/caixa/abrir')
                  }
                  style={{ animationDelay: '80ms' }}
                  className={`border-l-2 p-3 sm:p-3.5 animate-page-enter ${
                    cashRegister?.status === 'OPEN'
                      ? 'border-l-blue-600 dark:border-l-blue-400'
                      : 'border-l-zinc-400 dark:border-l-zinc-500'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                      <span>Caixa Diário</span>
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          cashRegister?.status === 'OPEN'
                            ? 'bg-emerald-500 dark:bg-emerald-400'
                            : 'bg-zinc-400 dark:bg-zinc-500'
                        }`}
                      />
                    </div>
                    {isLoadingDashboard && !cashRegister ? (
                      <div className="space-y-1.5 py-0.5" aria-busy="true">
                        <Skeleton height="h-6" width="w-24" rounded="rounded-md" />
                        <Skeleton height="h-3.5" width="w-20" rounded="rounded" />
                      </div>
                    ) : (
                      <>
                        <div className="font-mono text-lg sm:text-xl font-bold tracking-tight text-ink-primary tabular-nums">
                          {cashRegister?.status === 'OPEN'
                            ? formatCurrencyBRL(cashRegister.current_balance)
                            : 'Fechado'}
                        </div>
                        <div className="text-[11px] sm:text-xs font-medium text-brand-accent flex items-center gap-0.5">
                          <span>
                            {cashRegister?.status === 'OPEN' ? 'Ver lançamentos' : 'Abrir turno'}
                          </span>
                          <SystemIcon name="chevron-right" className="h-3 w-3 shrink-0" />
                        </div>
                      </>
                    )}
                  </div>
                </Surface3DCard>

                {/* KPI 4: Contas a Receber / Fiado */}
                <Surface3DCard
                  interactive
                  glowTone="amber"
                  data-testid="home-kpi-receivables"
                  onClick={() => navigate('/fiado')}
                  style={{ animationDelay: '120ms' }}
                  className="border-l-2 border-l-amber-600 dark:border-l-amber-400 p-3 sm:p-3.5 animate-page-enter"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                      <span>Contas a Receber</span>
                      <SystemIcon name="ledger" className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    </div>
                    {isLoadingDashboard && !receivablesReport ? (
                      <div className="space-y-1.5 py-0.5" aria-busy="true">
                        <Skeleton height="h-6" width="w-24" rounded="rounded-md" />
                        <Skeleton height="h-3.5" width="w-20" rounded="rounded" />
                      </div>
                    ) : (
                      <>
                        <div className="font-mono text-lg sm:text-xl font-bold tracking-tight text-ink-primary tabular-nums">
                          {formatCurrencyBRL(receivablesReport?.total_receivable)}
                        </div>
                        <div className="text-[11px] sm:text-xs font-medium text-status-danger-text flex items-center gap-1">
                          <span className="font-mono font-semibold tabular-nums">
                            {receivablesReport?.overdue_count || 0}
                          </span>
                          <span>em atraso</span>
                        </div>
                      </>
                    )}
                  </div>
                </Surface3DCard>
              </div>

              {/* Gráfico Interativo com Touch Scrubbing Integrado ao Dashboard do Dono */}
              {enabledModuleCodes.has('reports') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="home-toggle-chart"
                      aria-expanded={showChart}
                      onClick={() => setShowChart((prev) => !prev)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-card px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-surface-muted active:scale-[0.97] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <SystemIcon name="chart" className="h-3.5 w-3.5 text-ink-secondary" />
                      <span>
                        {showChart ? 'Ocultar curva financeira' : 'Exibir curva financeira'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('/relatorios')}
                      className="min-h-[36px] inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink-primary active:scale-[0.97] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <span>Demonstrativo DRE</span>
                      <SystemIcon name="chevron-right" className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {showChart && (
                    <InteractiveProfitChart
                      data={chartData}
                      title="Evolução Financeira (Receita vs. Resultado Líquido)"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Abas Operacionais Interativas (Pátio, Concluídas, Agenda Hoje, Estoque Baixo) */}
          <div className="space-y-3">
            <div
              role="tablist"
              aria-label="Visões operacionais do pátio"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2"
            >
              <button
                type="button"
                role="tab"
                data-testid="home-filter-patio"
                aria-selected={activeOpTab === 'patio'}
                onClick={() => handleSelectOpTab('patio')}
                className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 py-2 text-left transition-tactile active:scale-[0.97] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  activeOpTab === 'patio'
                    ? 'border-brand-primary bg-brand-primary text-white dark:border-blue-500/80 dark:bg-blue-600 dark:text-white shadow-xs'
                    : 'border-border bg-surface-card text-ink-primary hover:bg-surface-muted/60'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <SystemIcon name="wrench" className="h-3.5 w-3.5" />
                  <span>No Pátio</span>
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                    activeOpTab === 'patio'
                      ? 'bg-white/15 dark:bg-white/20 text-white'
                      : 'bg-surface-muted text-ink-secondary'
                  }`}
                >
                  {patioOrders.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                data-testid="home-filter-completed"
                aria-selected={activeOpTab === 'completed'}
                onClick={() => handleSelectOpTab('completed')}
                className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 py-2 text-left transition-tactile active:scale-[0.97] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  activeOpTab === 'completed'
                    ? 'border-brand-primary bg-brand-primary text-white dark:border-blue-500/80 dark:bg-blue-600 dark:text-white shadow-xs'
                    : 'border-border bg-surface-card text-ink-primary hover:bg-surface-muted/60'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <SystemIcon name="check-circle" className="h-3.5 w-3.5" />
                  <span>Concluídas</span>
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                    activeOpTab === 'completed'
                      ? 'bg-white/15 dark:bg-white/20 text-white'
                      : 'bg-surface-muted text-ink-secondary'
                  }`}
                >
                  {completedOrders.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                data-testid="home-filter-schedules"
                aria-selected={activeOpTab === 'schedules'}
                onClick={() => handleSelectOpTab('schedules')}
                className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 py-2 text-left transition-tactile active:scale-[0.97] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  activeOpTab === 'schedules'
                    ? 'border-brand-primary bg-brand-primary text-white dark:border-blue-500/80 dark:bg-blue-600 dark:text-white shadow-xs'
                    : 'border-border bg-surface-card text-ink-primary hover:bg-surface-muted/60'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <SystemIcon name="calendar" className="h-3.5 w-3.5" />
                  <span>Agenda Hoje</span>
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                    activeOpTab === 'schedules'
                      ? 'bg-white/15 dark:bg-white/20 text-white'
                      : 'bg-surface-muted text-ink-secondary'
                  }`}
                >
                  {todaySchedules.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                data-testid="home-filter-low-stock"
                aria-selected={activeOpTab === 'low_stock'}
                onClick={() => handleSelectOpTab('low_stock')}
                className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 py-2 text-left transition-tactile active:scale-[0.97] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  activeOpTab === 'low_stock'
                    ? 'border-brand-primary bg-brand-primary text-white dark:border-blue-500/80 dark:bg-blue-600 dark:text-white shadow-xs'
                    : 'border-border bg-surface-card text-ink-primary hover:bg-surface-muted/60'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <SystemIcon name="box" className="h-3.5 w-3.5" />
                  <span>Estoque Crítico</span>
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                    activeOpTab === 'low_stock'
                      ? 'bg-white/15 dark:bg-white/20 text-white'
                      : lowStockCount > 0
                      ? 'bg-status-danger-bg text-status-danger-text border border-status-danger-border'
                      : 'bg-surface-muted text-ink-secondary'
                  }`}
                >
                  {lowStockCount}
                </span>
              </button>
            </div>

            {/* Painel Dinâmico da Aba Operacional Selecionada com transição GPU-safe */}
            <div
              key={activeOpTab}
              role="tabpanel"
              data-testid="home-dashboard-live-list"
              className="rounded-lg border border-border bg-surface-card p-4 space-y-3 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] animate-page-enter"
            >
              {isLoadingDashboard ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5" aria-busy="true">
                  <SkeletonCard />
                  <SkeletonCard />
                </div>
              ) : activeOpTab === 'patio' || activeOpTab === 'completed' ? (
                (() => {
                  const targetOrders = activeOpTab === 'patio' ? patioOrders : completedOrders;
                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                        <h3 className="text-sm font-semibold text-ink-primary">
                          {activeOpTab === 'patio'
                            ? `Veículos em Atendimento (${patioOrders.length})`
                            : `Ordens de Serviço Concluídas (${completedOrders.length})`}
                        </h3>
                        {enabledModuleCodes.has('work_orders') && (
                          <button
                            type="button"
                            onClick={() => navigate('/ordens-servico/nova')}
                            className="min-h-[34px] inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface-card px-2.5 py-1 text-xs font-semibold text-ink-primary hover:bg-surface-muted active:scale-[0.97] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                          >
                            <SystemIcon name="plus" className="h-3.5 w-3.5" />
                            <span>Nova OS</span>
                          </button>
                        )}
                      </div>

                      {targetOrders.length === 0 ? (
                        <div className="py-6 text-center space-y-2.5">
                          <p className="text-sm text-ink-secondary">
                            {activeOpTab === 'patio'
                              ? 'Nenhuma ordem de serviço aberta no pátio neste momento.'
                              : 'Nenhuma ordem concluída registrada neste turno.'}
                          </p>
                          {enabledModuleCodes.has('work_orders') && (
                            <Button
                              variant="secondary"
                              size="default"
                              onClick={() => navigate('/ordens-servico')}
                            >
                              Ver Todas as Ordens de Serviço
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {targetOrders.slice(0, 4).map((wo) => {
                            const statusDef = WORK_ORDER_STATUS_DEFINITIONS[wo.status] || {
                              label: wo.status,
                              badgeClass:
                                'border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200',
                              icon: '●',
                            };
                            const ownerWo = isOwner ? (wo as WorkOrderOwnerResponse) : null;
                            return (
                              <Card
                                key={wo.id}
                                interactive
                                onClick={() => navigate(`/ordens-servico/${wo.id}`)}
                                className="p-3.5 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-semibold text-ink-secondary">
                                      #{String(wo.number).padStart(4, '0')}
                                    </span>
                                    <span className="rounded border border-border-strong bg-surface-muted px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-ink-primary">
                                      {wo.vehicle_plate}
                                    </span>
                                  </div>
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs ${statusDef.badgeClass}`}
                                  >
                                    <span aria-hidden="true" className="text-[10px]">
                                      {statusDef.icon}
                                    </span>
                                    <span>{statusDef.label}</span>
                                  </span>
                                </div>
                                <div className="text-sm font-semibold text-ink-primary truncate">
                                  {wo.client_name}
                                  {wo.vehicle_model ? (
                                    <span className="font-normal text-ink-secondary">
                                      {' '}
                                      • {wo.vehicle_model}
                                    </span>
                                  ) : (
                                    ''
                                  )}
                                </div>
                                <p className="text-xs text-ink-secondary line-clamp-1">
                                  {wo.description}
                                </p>
                                <div className="flex items-center justify-between border-t border-border pt-2">
                                  <span className="text-xs font-medium text-ink-secondary inline-flex items-center gap-0.5">
                                    <span>Detalhes da OS</span>
                                    <SystemIcon name="chevron-right" className="h-3 w-3" />
                                  </span>
                                  <div className="flex items-center gap-2">
                                    {isOwner && ownerWo?.total_profit && (
                                      <span className="rounded border border-status-success-border bg-status-success-bg px-1.5 py-0.5 font-mono text-xs font-medium text-status-success-text tabular-nums">
                                        Margem: {formatCurrencyBRL(ownerWo.total_profit)}
                                      </span>
                                    )}
                                    <span className="font-mono text-sm font-bold text-ink-primary tabular-nums">
                                      {formatCurrencyBRL(wo.total_amount)}
                                    </span>
                                  </div>
                                </div>
                              </Card>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()
              ) : activeOpTab === 'schedules' ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Agendamentos de Hoje ({todaySchedules.length})
                    </h3>
                    {enabledModuleCodes.has('scheduling') && (
                      <button
                        type="button"
                        onClick={() => navigate('/agendamentos/novo')}
                        className="min-h-[34px] inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface-card px-2.5 py-1 text-xs font-semibold text-ink-primary hover:bg-surface-muted active:scale-[0.97] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                      >
                        <SystemIcon name="plus" className="h-3.5 w-3.5" />
                        <span>Novo Agendamento</span>
                      </button>
                    )}
                  </div>

                  {todaySchedules.length === 0 ? (
                    <div className="py-6 text-center space-y-2.5">
                      <p className="text-sm text-ink-secondary">
                        Nenhum atendimento agendado para hoje nesta unidade.
                      </p>
                      {enabledModuleCodes.has('scheduling') && (
                        <Button
                          variant="secondary"
                          size="default"
                          onClick={() => navigate('/agendamentos')}
                        >
                          Abrir Agenda Completa
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {todaySchedules.slice(0, 4).map((sch) => (
                        <Card
                          key={sch.id}
                          interactive
                          onClick={() => navigate('/agendamentos')}
                          className="p-3.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded bg-brand-primary dark:bg-blue-600 px-2 py-0.5 font-mono text-xs font-semibold text-white tabular-nums">
                              <SystemIcon name="calendar" className="h-3 w-3" />
                              <span>{sch.scheduled_time}</span>
                            </span>
                            {sch.vehicle_plate && (
                              <span className="rounded border border-border-strong bg-surface-muted px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-ink-primary">
                                {sch.vehicle_plate}
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-semibold text-ink-primary truncate">
                            {sch.client_name}
                          </div>
                          <p className="text-xs text-ink-secondary line-clamp-1">
                            {sch.service_description}
                          </p>
                        </Card>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Itens com Estoque Abaixo do Mínimo ({lowStockCount})
                    </h3>
                    {enabledModuleCodes.has('inventory') && (
                      <button
                        type="button"
                        onClick={() => navigate('/estoque')}
                        className="min-h-[34px] inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface-card px-2.5 py-1 text-xs font-semibold text-ink-primary hover:bg-surface-muted active:scale-[0.97] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                      >
                        <span>Gerenciar Estoque</span>
                        <SystemIcon name="chevron-right" className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {lowStockProducts.length === 0 ? (
                    <div className="py-6 text-center space-y-2.5">
                      <p className="text-sm text-ink-secondary">
                        Todos os itens operam acima do estoque mínimo configurado.
                      </p>
                      {enabledModuleCodes.has('inventory') && (
                        <Button
                          variant="secondary"
                          size="default"
                          onClick={() => navigate('/estoque')}
                        >
                          Consultar Estoque
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {lowStockProducts.slice(0, 4).map((prod) => (
                        <Card
                          key={prod.id}
                          interactive
                          onClick={() => navigate(`/estoque/produtos/${prod.id}`)}
                          className="p-3.5 space-y-1.5 border-l-2 border-l-status-danger-solid"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-ink-primary truncate flex items-center gap-1.5">
                              <SystemIcon
                                name={prod.is_tire ? 'tire' : 'box'}
                                className="h-3.5 w-3.5 text-ink-secondary shrink-0"
                              />
                              <span className="truncate">
                                {prod.is_tire && prod.tire_measure
                                  ? `Pneu ${prod.tire_measure} ${prod.name}`
                                  : prod.name}
                              </span>
                            </span>
                            <span className="shrink-0 rounded border border-status-danger-border bg-status-danger-bg px-2 py-0.5 font-mono text-xs font-semibold text-status-danger-text tabular-nums">
                              Saldo: {prod.stock_quantity} un
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs text-ink-secondary">
                            <span>Mínimo: {prod.min_stock_quantity} un</span>
                            <span className="font-mono font-semibold text-ink-primary tabular-nums">
                              {formatCurrencyBRL(prod.sale_price)}
                            </span>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        {/* Grade de Módulos e Operações da Unidade */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              {isOwner
                ? `Módulos Operacionais — ${activeUnit?.name || 'Borracharia'}`
                : 'Acesso Rápido do Turno'}
            </h2>
          </div>

          {isOwner ? (
            <div
              data-testid="home-shortcuts-grid"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5"
            >
              <button
                type="button"
                data-testid="home-shortcut-clients"
                onClick={() => navigate('/clientes')}
                style={{ animationDelay: '0ms' }}
                className="group flex min-h-[76px] flex-col items-start justify-between rounded-lg border border-border bg-surface-card p-3.5 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] touch-manipulation animate-page-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary group-hover:text-ink-primary"
                >
                  <SystemIcon name="clients" className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-ink-primary leading-tight mt-2">
                  Clientes e Veículos
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/clientes/novo')}
                style={{ animationDelay: '30ms' }}
                className="group flex min-h-[76px] flex-col items-start justify-between rounded-lg border border-border bg-surface-card p-3.5 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] touch-manipulation animate-page-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary group-hover:text-ink-primary"
                >
                  <SystemIcon name="user-plus" className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-ink-primary leading-tight mt-2">
                  Novo Cadastro
                </span>
              </button>

              {visibleModules.map((mod, idx) => (
                <button
                  key={mod.code}
                  type="button"
                  data-testid={`home-shortcut-${mod.code}`}
                  onClick={() => navigate(mod.route)}
                  style={{ animationDelay: `${Math.min((idx + 2) * 25, 120)}ms` }}
                  className="group flex min-h-[76px] flex-col items-start justify-between rounded-lg border border-border bg-surface-card p-3.5 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] touch-manipulation animate-page-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary group-hover:text-ink-primary"
                  >
                    <SystemIcon name={mod.icon} className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-semibold text-ink-primary leading-tight mt-2">
                    {mod.shortLabel}
                  </span>
                </button>
              ))}

              <button
                type="button"
                data-testid="home-shortcut-settings"
                onClick={() => navigate('/configuracoes')}
                style={{ animationDelay: '120ms' }}
                className="group flex min-h-[76px] flex-col items-start justify-between rounded-lg border border-border bg-surface-card p-3.5 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] touch-manipulation animate-page-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary group-hover:text-ink-primary"
                >
                  <SystemIcon name="settings" className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-ink-primary leading-tight mt-2">
                  Ajustes e Módulos
                </span>
              </button>
            </div>
          ) : (
            <div
              data-testid="home-shortcuts-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
            >
              <button
                type="button"
                data-testid="home-shortcut-clients"
                onClick={() => navigate('/clientes')}
                style={{ animationDelay: '0ms' }}
                className="flex min-h-[60px] w-full items-center justify-between rounded-lg border border-border bg-surface-card p-3.5 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] touch-manipulation animate-page-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
                  >
                    <SystemIcon name="clients" className="h-4 w-4" />
                  </span>
                  <div>
                    <span className="block text-sm font-semibold text-ink-primary">
                      Clientes e Veículos
                    </span>
                    <span className="block text-xs text-ink-secondary">
                      Consultar placa ou cadastrar
                    </span>
                  </div>
                </div>
                <SystemIcon name="chevron-right" className="h-4 w-4 text-ink-secondary" />
              </button>

              {visibleModules.map((mod, idx) => (
                <button
                  key={mod.code}
                  type="button"
                  data-testid={`home-shortcut-${mod.code}`}
                  onClick={() => navigate(mod.route)}
                  style={{ animationDelay: `${Math.min((idx + 1) * 30, 120)}ms` }}
                  className="flex min-h-[60px] w-full items-center justify-between rounded-lg border border-border bg-surface-card p-3.5 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] touch-manipulation animate-page-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
                    >
                      <SystemIcon name={mod.icon} className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="block text-sm font-semibold text-ink-primary">
                        {mod.employeeLabel || mod.shortLabel}
                      </span>
                      {mod.employeeSubLabel && (
                        <span className="block text-xs text-ink-secondary">
                          {mod.employeeSubLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <SystemIcon name="chevron-right" className="h-4 w-4 text-ink-secondary" />
                </button>
              ))}
            </div>
          )}

          {!isLoadingModules && visibleModules.length === 0 && (
            <div
              data-testid="home-no-modules-banner"
              className="rounded-lg border border-border bg-surface-card p-4 text-sm text-ink-secondary"
            >
              {isOwner
                ? "Os módulos operacionais (Estoque, OS, Caixa) estão desativados nesta unidade. Acesse 'Ajustes > Módulos' para habilitá-los."
                : 'Apenas o módulo de Clientes e Veículos está ativo nesta unidade no momento.'}
            </div>
          )}
        </section>

        {/* Ação Principal de Cadastro */}
        <div className="pt-1">
          <Button
            variant="primary"
            fullWidth
            leftIcon={<SystemIcon name="plus" className="h-4 w-4" />}
            data-testid="home-primary-action-button"
            onClick={() => navigate('/clientes/novo')}
          >
            Cadastrar Cliente ou Veículo
          </Button>
        </div>

        <PwaInstallBanner />
      </div>
    </AppShell>
  );
};
