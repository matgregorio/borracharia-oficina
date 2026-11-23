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
import { Button, Card, SearchInput, SkeletonCard } from '../../design-system';
import { InteractiveProfitChart } from '../../modules/reports/components/InteractiveProfitChart';
import { WORK_ORDER_STATUS_DEFINITIONS } from '../../modules/work_orders/types';
import {
  formatCurrencyBRL,
  getLocalISODate,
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

  const isOwner = user?.role === 'OWNER';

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
      <div className="space-y-5">
        {/* Bloco de Busca Rápida em Destaque */}
        <Card className="space-y-3 border-border-strong">
          <form onSubmit={handleQuickSearchSubmit} className="space-y-3">
            <SearchInput
              label="BUSCA RÁPIDA (PLACA OU CLIENTE)"
              placeholder="Placa (ABC1D23) ou nome..."
              value={quickSearch}
              onChange={setQuickSearch}
              inputTestId="home-quick-search-input"
            />
            <Button
              type="submit"
              variant="primary"
              size="default"
              fullWidth
              data-testid="home-quick-search-submit"
            >
              🔍 Buscar cliente ou placa
            </Button>
          </form>
        </Card>

        {/* DASHBOARD INTERATIVO AO VIVO DA UNIDADE */}
        <section
          data-testid="home-interactive-dashboard"
          aria-label="Painel interativo em tempo real da oficina"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black uppercase tracking-wide text-ink-primary">
                📊 PAINEL AO VIVO — {(activeUnit?.name || 'BORRACHARIA').toUpperCase()}
              </h2>
              <p className="text-xs-safe text-ink-secondary">
                {isOwner
                  ? 'Toque nos indicadores ou abas abaixo para filtrar o pátio e finanças'
                  : 'Acompanhe as ordens no pátio, agenda de hoje e alertas do turno'}
              </p>
            </div>

            {isOwner && (
              <div className="flex items-center gap-1.5" role="group" aria-label="Período financeiro">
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
                    className={`min-h-[48px] rounded-xl border-2 px-3 py-1.5 text-xs-safe font-bold transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
                      period === p.code
                        ? 'border-brand-primary bg-brand-primary text-white shadow-sm'
                        : 'border-border-strong bg-surface-card text-ink-secondary hover:bg-surface-bg'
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
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {/* KPI 1: Lucro Líquido Real */}
                <Card
                  interactive
                  data-testid="home-kpi-net-profit"
                  onClick={() => navigate('/relatorios')}
                  className="border-2 border-emerald-400 bg-emerald-50/70 p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs-safe font-bold uppercase text-emerald-900">
                    <span>Lucro Líquido</span>
                    <span aria-hidden="true">📈</span>
                  </div>
                  <div className="text-xl font-black text-emerald-800 truncate">
                    {formatCurrencyBRL(dre?.net_profit)}
                  </div>
                  <div className="text-xs-safe font-semibold text-emerald-900">
                    Margem: {Number(dre?.net_margin_percent || 0).toFixed(1)}%
                  </div>
                </Card>

                {/* KPI 2: Faturamento Bruto */}
                <Card
                  interactive
                  data-testid="home-kpi-gross-revenue"
                  onClick={() => navigate('/relatorios')}
                  className="border-2 border-border-strong bg-surface-card p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs-safe font-bold uppercase text-ink-secondary">
                    <span>Faturamento</span>
                    <span aria-hidden="true">💵</span>
                  </div>
                  <div className="text-xl font-black text-brand-primary truncate">
                    {formatCurrencyBRL(dre?.gross_revenue)}
                  </div>
                  <div className="text-xs-safe font-medium text-ink-secondary truncate">
                    Peças: {formatCurrencyBRL(dre?.parts_cost)}
                  </div>
                </Card>

                {/* KPI 3: Caixa Diário */}
                <Card
                  interactive
                  data-testid="home-kpi-cash-register"
                  onClick={() =>
                    navigate(cashRegister?.status === 'OPEN' ? '/caixa' : '/caixa/abrir')
                  }
                  className={`border-2 p-3.5 space-y-1 ${
                    cashRegister?.status === 'OPEN'
                      ? 'border-brand-primary bg-brand-light/30'
                      : 'border-border-strong bg-surface-card'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs-safe font-bold uppercase text-ink-secondary">
                    <span>Caixa Diário</span>
                    <span aria-hidden="true">
                      {cashRegister?.status === 'OPEN' ? '🟢' : '⚪'}
                    </span>
                  </div>
                  <div className="text-xl font-black text-ink-primary truncate">
                    {cashRegister?.status === 'OPEN'
                      ? formatCurrencyBRL(cashRegister.current_balance)
                      : 'Fechado'}
                  </div>
                  <div className="text-xs-safe font-semibold text-brand-primary">
                    {cashRegister?.status === 'OPEN' ? 'Ver movimentações ›' : 'Abrir caixa agora ›'}
                  </div>
                </Card>

                {/* KPI 4: Fiado na Praça */}
                <Card
                  interactive
                  data-testid="home-kpi-receivables"
                  onClick={() => navigate('/fiado')}
                  className="border-2 border-amber-400 bg-amber-50/70 p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs-safe font-bold uppercase text-amber-900">
                    <span>Fiado Aberto</span>
                    <span aria-hidden="true">📒</span>
                  </div>
                  <div className="text-xl font-black text-amber-950 truncate">
                    {formatCurrencyBRL(receivablesReport?.total_receivable)}
                  </div>
                  <div className="text-xs-safe font-bold text-status-danger-text">
                    {receivablesReport?.overdue_count || 0} em atraso ›
                  </div>
                </Card>
              </div>

              {/* Gráfico Interativo com Touch Scrubbing Integrado ao Dashboard do Dono */}
              {enabledModuleCodes.has('reports') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      data-testid="home-toggle-chart"
                      aria-expanded={showChart}
                      onClick={() => setShowChart((prev) => !prev)}
                      className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border-2 border-border-strong bg-surface-card px-3.5 py-1.5 text-xs-safe font-bold text-ink-primary active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                    >
                      <span aria-hidden="true">📊</span>
                      <span>
                        {showChart
                          ? 'Ocultar Gráfico Interativo'
                          : 'Mostrar Gráfico Financeiro Interativo'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('/relatorios')}
                      className="min-h-[48px] rounded-xl px-3 py-1.5 text-xs-safe font-bold text-brand-primary hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                    >
                      Abrir DRE Completo ›
                    </button>
                  </div>

                  {showChart && (
                    <InteractiveProfitChart
                      data={chartData}
                      title="Evolução Financeira (Deslize o dedo para inspecionar)"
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
              className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
            >
              <button
                type="button"
                role="tab"
                data-testid="home-filter-patio"
                aria-selected={activeOpTab === 'patio'}
                onClick={() => handleSelectOpTab('patio')}
                className={`flex min-h-[56px] items-center justify-between rounded-xl border-2 px-3 py-2 text-left transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
                  activeOpTab === 'patio'
                    ? 'border-brand-primary bg-brand-primary text-white shadow-sm'
                    : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-bg'
                }`}
              >
                <span className="text-xs-safe font-bold">🛠️ No Pátio</span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs-safe font-black ${
                    activeOpTab === 'patio'
                      ? 'bg-white text-brand-primary'
                      : 'bg-surface-bg text-ink-primary'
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
                className={`flex min-h-[56px] items-center justify-between rounded-xl border-2 px-3 py-2 text-left transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
                  activeOpTab === 'completed'
                    ? 'border-status-success-border bg-status-success-solid text-white shadow-sm'
                    : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-bg'
                }`}
              >
                <span className="text-xs-safe font-bold">✅ Concluídas</span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs-safe font-black ${
                    activeOpTab === 'completed'
                      ? 'bg-white text-status-success-text'
                      : 'bg-surface-bg text-ink-primary'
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
                className={`flex min-h-[56px] items-center justify-between rounded-xl border-2 px-3 py-2 text-left transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
                  activeOpTab === 'schedules'
                    ? 'border-brand-primary bg-brand-primary text-white shadow-sm'
                    : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-bg'
                }`}
              >
                <span className="text-xs-safe font-bold">📅 Agenda Hoje</span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs-safe font-black ${
                    activeOpTab === 'schedules'
                      ? 'bg-white text-brand-primary'
                      : 'bg-surface-bg text-ink-primary'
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
                className={`flex min-h-[56px] items-center justify-between rounded-xl border-2 px-3 py-2 text-left transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
                  activeOpTab === 'low_stock'
                    ? 'border-status-danger-border bg-status-danger-solid text-white shadow-sm'
                    : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-bg'
                }`}
              >
                <span className="text-xs-safe font-bold">📦 Estoque Baixo</span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs-safe font-black ${
                    activeOpTab === 'low_stock'
                      ? 'bg-white text-status-danger-text'
                      : lowStockCount > 0
                      ? 'bg-status-danger-bg text-status-danger-text'
                      : 'bg-surface-bg text-ink-primary'
                  }`}
                >
                  {lowStockCount}
                </span>
              </button>
            </div>

            {/* Painel Dinâmico da Aba Operacional Selecionada */}
            <div
              data-testid="home-dashboard-live-list"
              className="rounded-2xl border-2 border-border-strong bg-surface-card p-4 space-y-3 shadow-sm animate-spring-fade"
            >
              {isLoadingDashboard ? (
                <div className="space-y-3" aria-busy="true">
                  <SkeletonCard />
                </div>
              ) : activeOpTab === 'patio' || activeOpTab === 'completed' ? (
                (() => {
                  const targetOrders = activeOpTab === 'patio' ? patioOrders : completedOrders;
                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                        <h3 className="text-base font-bold text-ink-primary">
                          {activeOpTab === 'patio'
                            ? `Veículos no Pátio / Em Atendimento (${patioOrders.length})`
                            : `Ordens de Serviço Concluídas (${completedOrders.length})`}
                        </h3>
                        {enabledModuleCodes.has('work_orders') && (
                          <button
                            type="button"
                            onClick={() => navigate('/ordens-servico/nova')}
                            className="min-h-[48px] rounded-xl bg-brand-light px-3 py-1.5 text-xs-safe font-bold text-brand-primary active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                          >
                            + Abrir Nova OS
                          </button>
                        )}
                      </div>

                      {targetOrders.length === 0 ? (
                        <div className="py-4 text-center space-y-2">
                          <p className="text-base font-medium text-ink-secondary">
                            {activeOpTab === 'patio'
                              ? 'Nenhuma ordem aberta no pátio agora.'
                              : 'Nenhuma ordem concluída listada neste turno.'}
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
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {targetOrders.slice(0, 4).map((wo) => {
                            const statusDef = WORK_ORDER_STATUS_DEFINITIONS[wo.status] || {
                              label: wo.status,
                              badgeClass: 'border-slate-300 bg-slate-100 text-slate-800',
                              icon: '⚪',
                            };
                            const ownerWo = isOwner ? (wo as WorkOrderOwnerResponse) : null;
                            return (
                              <Card
                                key={wo.id}
                                interactive
                                onClick={() => navigate(`/ordens-servico/${wo.id}`)}
                                className="p-3.5 space-y-2 border-2 border-border"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-black text-base text-ink-primary">
                                      #{String(wo.number).padStart(4, '0')}
                                    </span>
                                    <span className="rounded-md border-2 border-border-strong bg-surface-bg px-2 py-0.5 font-mono text-xs-safe font-black uppercase text-ink-primary">
                                      {wo.vehicle_plate}
                                    </span>
                                  </div>
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs-safe font-bold ${statusDef.badgeClass}`}
                                  >
                                    <span aria-hidden="true">{statusDef.icon}</span>
                                    <span>{statusDef.label}</span>
                                  </span>
                                </div>
                                <div className="text-base font-bold text-ink-primary truncate">
                                  {wo.client_name}
                                  {wo.vehicle_model ? ` • ${wo.vehicle_model}` : ''}
                                </div>
                                <p className="text-xs-safe text-ink-secondary line-clamp-1">
                                  {wo.description}
                                </p>
                                <div className="flex items-center justify-between border-t border-border pt-2">
                                  <span className="text-xs-safe font-semibold text-brand-primary">
                                    Toque p/ abrir OS ›
                                  </span>
                                  <div className="flex items-center gap-2">
                                    {isOwner && ownerWo?.total_profit && (
                                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs-safe font-bold text-emerald-900">
                                        Lucro: {formatCurrencyBRL(ownerWo.total_profit)}
                                      </span>
                                    )}
                                    <span className="text-base font-black text-ink-primary">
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
                    <h3 className="text-base font-bold text-ink-primary">
                      Agendamentos de Hoje ({todaySchedules.length})
                    </h3>
                    {enabledModuleCodes.has('scheduling') && (
                      <button
                        type="button"
                        onClick={() => navigate('/agendamentos/novo')}
                        className="min-h-[48px] rounded-xl bg-brand-light px-3 py-1.5 text-xs-safe font-bold text-brand-primary active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                      >
                        + Agendar Horário
                      </button>
                    )}
                  </div>

                  {todaySchedules.length === 0 ? (
                    <div className="py-4 text-center space-y-2">
                      <p className="text-base font-medium text-ink-secondary">
                        Nenhum horário agendado para hoje nesta unidade.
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
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {todaySchedules.slice(0, 4).map((sch) => (
                        <Card
                          key={sch.id}
                          interactive
                          onClick={() => navigate('/agendamentos')}
                          className="p-3.5 space-y-1.5 border-2 border-border"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-lg bg-brand-primary px-2.5 py-0.5 text-xs-safe font-black text-white">
                              ⏰ {sch.scheduled_time}
                            </span>
                            {sch.vehicle_plate && (
                              <span className="rounded-md border border-border-strong bg-surface-bg px-2 py-0.5 font-mono text-xs-safe font-bold uppercase text-ink-primary">
                                {sch.vehicle_plate}
                              </span>
                            )}
                          </div>
                          <div className="text-base font-bold text-ink-primary truncate">
                            {sch.client_name}
                          </div>
                          <p className="text-xs-safe text-ink-secondary line-clamp-1">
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
                    <h3 className="text-base font-bold text-ink-primary">
                      Peças e Pneus com Estoque Crítico ({lowStockCount})
                    </h3>
                    {enabledModuleCodes.has('inventory') && (
                      <button
                        type="button"
                        onClick={() => navigate('/estoque')}
                        className="min-h-[48px] rounded-xl bg-brand-light px-3 py-1.5 text-xs-safe font-bold text-brand-primary active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                      >
                        Abrir Estoque ›
                      </button>
                    )}
                  </div>

                  {lowStockProducts.length === 0 ? (
                    <div className="py-4 text-center space-y-2">
                      <p className="text-base font-medium text-ink-secondary">
                        ✅ Nenhum item abaixo do estoque mínimo nesta unidade.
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
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {lowStockProducts.slice(0, 4).map((prod) => (
                        <Card
                          key={prod.id}
                          interactive
                          onClick={() => navigate(`/estoque/produtos/${prod.id}`)}
                          className="p-3.5 space-y-1.5 border-2 border-status-danger-border bg-status-danger-bg/40"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-base font-bold text-ink-primary truncate">
                              {prod.is_tire && prod.tire_measure
                                ? `🛞 Pneu ${prod.tire_measure} ${prod.name}`
                                : prod.name}
                            </span>
                            <span className="shrink-0 rounded-lg bg-status-danger-solid px-2 py-0.5 text-xs-safe font-black text-white">
                              Saldo: {prod.stock_quantity} un
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs-safe text-ink-secondary">
                            <span>Mínimo ideal: {prod.min_stock_quantity} un</span>
                            <span className="font-bold text-ink-primary">
                              Venda: {formatCurrencyBRL(prod.sale_price)}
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

        {/* Grade de Atalhos da Unidade */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold uppercase tracking-wide text-ink-secondary">
            {isOwner
              ? `ATALHOS — ${(activeUnit?.name || 'BORRACHARIA').toUpperCase()}`
              : 'ATALHOS DO SEU TURNO'}
          </h2>

          {isOwner ? (
            <div data-testid="home-shortcuts-grid" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {/* Atalhos fixos do núcleo */}
              <button
                type="button"
                data-testid="home-shortcut-clients"
                onClick={() => navigate('/clientes')}
                className="flex min-h-[88px] flex-col items-start justify-between rounded-xl border-2 border-border-strong bg-surface-card p-3.5 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light active:border-brand-primary touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
              >
                <span aria-hidden="true" className="text-2xl">
                  🚗
                </span>
                <span className="text-base font-bold text-ink-primary leading-tight">
                  Clientes e Veículos
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/clientes/novo')}
                className="flex min-h-[88px] flex-col items-start justify-between rounded-xl border-2 border-border-strong bg-surface-card p-3.5 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light active:border-brand-primary touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
              >
                <span aria-hidden="true" className="text-2xl">
                  👥
                </span>
                <span className="text-base font-bold text-ink-primary leading-tight">
                  Cadastrar Novo Cliente
                </span>
              </button>

              {visibleModules.map((mod) => (
                <button
                  key={mod.code}
                  type="button"
                  data-testid={`home-shortcut-${mod.code}`}
                  onClick={() => navigate(mod.route)}
                  className="flex min-h-[88px] flex-col items-start justify-between rounded-xl border-2 border-border-strong bg-surface-card p-3.5 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light active:border-brand-primary touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                >
                  <span aria-hidden="true" className="text-2xl">
                    {mod.icon}
                  </span>
                  <span className="text-base font-bold text-ink-primary leading-tight">
                    {mod.shortLabel}
                  </span>
                </button>
              ))}

              <button
                type="button"
                data-testid="home-shortcut-settings"
                onClick={() => navigate('/configuracoes')}
                className="flex min-h-[88px] flex-col items-start justify-between rounded-xl border-2 border-border-strong bg-surface-card p-3.5 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light active:border-brand-primary touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
              >
                <span aria-hidden="true" className="text-2xl">
                  ⚙️
                </span>
                <span className="text-base font-bold text-ink-primary leading-tight">
                  Ajustes e Módulos
                </span>
              </button>
            </div>
          ) : (
            <div data-testid="home-shortcuts-grid" className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-3">
              <button
                type="button"
                data-testid="home-shortcut-clients"
                onClick={() => navigate('/clientes')}
                className="flex min-h-[68px] w-full items-center justify-between rounded-xl border-2 border-border-strong bg-surface-card p-4 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
              >
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="text-2xl">
                    🚗
                  </span>
                  <div>
                    <span className="block text-lg font-bold text-ink-primary">
                      Clientes e Veículos
                    </span>
                    <span className="block text-xs-safe text-ink-secondary">
                      Buscar placa ou cadastrar
                    </span>
                  </div>
                </div>
                <span aria-hidden="true" className="text-xl font-bold text-ink-secondary">
                  ›
                </span>
              </button>

              {visibleModules.map((mod) => (
                <button
                  key={mod.code}
                  type="button"
                  data-testid={`home-shortcut-${mod.code}`}
                  onClick={() => navigate(mod.route)}
                  className="flex min-h-[68px] w-full items-center justify-between rounded-xl border-2 border-border bg-surface-card p-4 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400"
                >
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="text-2xl">
                      {mod.icon}
                    </span>
                    <div>
                      <span className="block text-lg font-bold text-ink-primary">
                        {mod.employeeLabel || mod.shortLabel}
                      </span>
                      {mod.employeeSubLabel && (
                        <span className="block text-xs-safe text-ink-secondary">
                          {mod.employeeSubLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <span aria-hidden="true" className="text-xl font-bold text-ink-secondary">
                    ›
                  </span>
                </button>
              ))}
            </div>
          )}

          {!isLoadingModules && visibleModules.length === 0 && (
            <div
              data-testid="home-no-modules-banner"
              className="rounded-xl border-2 border-border bg-surface-card p-4 text-base text-ink-secondary"
            >
              {isOwner
                ? "Os módulos extras (Estoque, OS, Caixa) estão desligados nesta unidade. Toque em 'Ajustes > Módulos' se quiser ligá-los."
                : 'Apenas a consulta de Clientes e Veículos está ativa nesta unidade no momento.'}
            </div>
          )}
        </section>

        {/* Ação Principal no fluxo do conteúdo */}
        <div className="pt-1">
          <Button
            variant="primary"
            fullWidth
            data-testid="home-primary-action-button"
            onClick={() => navigate('/clientes/novo')}
          >
            + CADASTRAR CLIENTE / VEÍCULO
          </Button>
        </div>

        <PwaInstallBanner />
      </div>
    </AppShell>
  );
};
