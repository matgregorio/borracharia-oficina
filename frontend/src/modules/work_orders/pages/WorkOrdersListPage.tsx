import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type {
  WorkOrderOwnerResponse,
  WorkOrderResponse,
  WorkOrderStatus,
} from '../../../api/schema';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  SearchInput,
  SkeletonCard,
} from '../../../design-system';
import { formatCurrencyBRL, isAdminOrOwner } from '../../../utils/format';
import { WORK_ORDER_STATUS_DEFINITIONS } from '../types';

type FilterTab = 'ALL' | 'OPEN' | 'IN_PROGRESS' | 'WAITING_PARTS' | 'COMPLETED';

export const WorkOrdersListPage: React.FC = () => {
  const { user } = useAuth();
  const { activeUnit } = useUnit();
  const navigate = useNavigate();
  const isOwner = isAdminOrOwner(user?.role);

  const [orders, setOrders] = useState<WorkOrderResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');

  const loadOrders = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const statusParam: WorkOrderStatus | undefined =
        activeFilter === 'ALL' ? undefined : (activeFilter as WorkOrderStatus);

      const res = await apiClient.listWorkOrders(activeUnit.id, {
        search: searchQuery.trim() || undefined,
        status: statusParam,
        page: 1,
        page_size: 100,
      });

      setOrders(res?.items || []);
    } catch (err) {
      setOrders([]);
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar as ordens de serviço. Tente novamente.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, activeFilter, searchQuery]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openCount = (orders || []).filter((o) => o.status === 'OPEN').length;
  const inProgressCount = (orders || []).filter((o) => o.status === 'IN_PROGRESS').length;
  const waitingPartsCount = (orders || []).filter((o) => o.status === 'WAITING_PARTS').length;
  const completedCount = (orders || []).filter((o) => o.status === 'COMPLETED').length;

  return (
    <AppShell
      title="Ordens de Serviço"
      showBottomNav={true}
    >
      <div className="space-y-4">
        {/* Campo de Busca em Destaque */}
        <SearchInput
          label="Buscar por placa, cliente ou número"
          placeholder="Ex.: ABC-1D23, Marcos, #0012"
          value={searchQuery}
          onChange={setSearchQuery}
          onClear={() => setSearchQuery('')}
          data-testid="work-orders-search-input"
        />

        {/* Chips de Filtro Rápido com scroll-snap suave e scrollbar oculta */}
        <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar snap-x snap-mandatory">
          <button
            type="button"
            aria-pressed={activeFilter === 'ALL'}
            data-testid="work-orders-filter-ALL"
            onClick={() => setActiveFilter('ALL')}
            className={`min-h-[44px] shrink-0 snap-start rounded-xl border px-3.5 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeFilter === 'ALL'
                ? 'border-brand-primary dark:border-brand-accent bg-brand-primary dark:bg-brand-accent text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            Todas ({orders.length}) {activeFilter === 'ALL' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeFilter === 'OPEN'}
            data-testid="work-orders-filter-OPEN"
            onClick={() => setActiveFilter('OPEN')}
            className={`min-h-[44px] shrink-0 snap-start rounded-xl border px-3.5 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeFilter === 'OPEN'
                ? 'border-status-warning-border bg-status-warning-solid text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            ● Na Fila ({openCount}) {activeFilter === 'OPEN' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeFilter === 'IN_PROGRESS'}
            data-testid="work-orders-filter-IN_PROGRESS"
            onClick={() => setActiveFilter('IN_PROGRESS')}
            className={`min-h-[44px] shrink-0 snap-start rounded-xl border px-3.5 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeFilter === 'IN_PROGRESS'
                ? 'border-status-info-border bg-status-info-solid text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            ● Em Serviço ({inProgressCount}) {activeFilter === 'IN_PROGRESS' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeFilter === 'WAITING_PARTS'}
            data-testid="work-orders-filter-WAITING_PARTS"
            onClick={() => setActiveFilter('WAITING_PARTS')}
            className={`min-h-[44px] shrink-0 snap-start rounded-xl border px-3.5 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeFilter === 'WAITING_PARTS'
                ? 'border-unit-mecanica-dark bg-unit-mecanica text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            ● Peças ({waitingPartsCount}) {activeFilter === 'WAITING_PARTS' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeFilter === 'COMPLETED'}
            data-testid="work-orders-filter-COMPLETED"
            onClick={() => setActiveFilter('COMPLETED')}
            className={`min-h-[44px] shrink-0 snap-start rounded-xl border px-3.5 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeFilter === 'COMPLETED'
                ? 'border-status-success-border bg-status-success-solid text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            ● Concluídas ({completedCount}) {activeFilter === 'COMPLETED' ? '✓' : ''}
          </button>
        </div>

        {/* Mensagem de Erro */}
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Ações Principais no Corpo da Página */}
        <div className="space-y-3 pt-1">
          <Button
            variant="primary"
            fullWidth
            data-testid="work-orders-new-button"
            onClick={() => navigate('/ordens-servico/nova')}
          >
            + NOVA ORDEM DE SERVIÇO
          </Button>

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              size="default"
              data-testid="work-orders-quotes-shortcut"
              onClick={() => navigate('/orcamentos')}
            >
              Ver Orçamentos
            </Button>

            <Button
              variant="secondary"
              size="default"
              data-testid="work-orders-new-quote-shortcut"
              onClick={() => navigate('/orcamentos/novo')}
            >
              Novo Orçamento
            </Button>
          </div>
        </div>

        {/* Lista de Ordens de Serviço */}
        <section className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold uppercase tracking-wide text-ink-secondary">
              Ordens de Serviço ({orders.length})
            </h2>
          </div>

          {isLoading ? (
            <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4" aria-busy="true">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : orders.length === 0 ? (
            <div data-testid="work-orders-empty-state">
              <EmptyState
                icon="work_orders"
                title={
                  searchQuery.trim()
                    ? `Nenhuma OS encontrada para "${searchQuery.trim()}"`
                    : 'Nenhuma ordem de serviço nesta unidade'
                }
                description={
                  searchQuery.trim()
                    ? 'Verifique a placa digitada ou alterne o filtro de status acima.'
                    : 'Abra a primeira ordem de serviço da oficina tocando no botão acima.'
                }
                action={
                  !searchQuery.trim() ? (
                    <Button
                      variant="primary"
                      fullWidth
                      onClick={() => navigate('/ordens-servico/nova')}
                    >
                      + Abrir primeira OS
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div data-testid="work-orders-list" className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
              {orders.map((wo) => {
                const statusDef = WORK_ORDER_STATUS_DEFINITIONS[wo.status] || {
                  label: wo.status,
                  badgeClass: 'border-border-strong bg-surface-muted text-ink-secondary',
                  icon: '●',
                };
                const ownerWo = isOwner ? (wo as WorkOrderOwnerResponse) : null;
                const formattedNumber = `#${String(wo.number).padStart(4, '0')}`;

                return (
                  <Card
                    key={wo.id}
                    data-testid="work-order-card"
                    className="p-4 space-y-3 transition-tactile active:border-brand-primary"
                  >
                    <div
                      data-testid={`work-order-card-${wo.id}`}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/ordens-servico/${wo.id}`);
                        }
                      }}
                      onClick={() => navigate(`/ordens-servico/${wo.id}`)}
                      className="cursor-pointer space-y-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent rounded-lg"
                    >
                      {/* Topo do cartão: Número, Placa e Status */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              data-testid={`work-order-card-number-${wo.id}`}
                              className="text-xl font-bold text-ink-primary"
                            >
                              {formattedNumber}
                            </span>
                            <span
                              data-testid={`work-order-card-plate-${wo.id}`}
                              className="rounded-md border border-border-strong bg-surface-muted px-2 py-0.5 text-xs-safe font-bold uppercase tracking-wider text-ink-primary"
                            >
                              {wo.vehicle_plate}
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-ink-primary leading-snug">
                            {wo.client_name}
                            {wo.vehicle_model ? ` • ${wo.vehicle_model}` : ''}
                          </h3>
                        </div>

                        {/* Badge do Status Atual */}
                        <div
                          data-testid={`work-order-card-status-${wo.id}`}
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs-safe font-bold whitespace-nowrap ${statusDef.badgeClass}`}
                        >
                          <span aria-hidden="true">{statusDef.icon}</span>
                          <span>{statusDef.label}</span>
                        </div>
                      </div>

                      {/* Descrição do Serviço */}
                      <p className="text-base text-ink-secondary line-clamp-2">
                        {wo.description}
                      </p>

                      {/* Rodapé: Valor Total Cobrado e Lucro (OWNER) */}
                      <div className="flex items-center justify-between pt-2 border-t border-border">
                        <div className="text-xs-safe text-ink-secondary font-medium">
                          {wo.items?.length || 0} item(ns)
                        </div>

                        <div className="text-right flex flex-wrap items-center justify-end gap-1.5">
                          {/* Lucro previsto EXCLUSIVO para OWNER */}
                          {isOwner && ownerWo?.total_profit && (
                            <span
                              data-testid={`work-order-card-profit-${wo.id}`}
                              className="inline-block px-2 py-0.5 rounded text-xs-safe font-bold bg-emerald-100 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-500/35 tabular-nums"
                            >
                              Lucro: {formatCurrencyBRL(ownerWo.total_profit)}
                            </span>
                          )}

                          <span
                            data-testid={`work-order-card-total-${wo.id}`}
                            className="text-xl font-bold text-ink-primary tabular-nums"
                          >
                            {formatCurrencyBRL(wo.total_amount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};
