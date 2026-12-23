import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type {
  StockMovementResponse,
  StockMovementType,
} from '../../../api/schema';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import { AlertBanner, Card, EmptyState, SkeletonCard } from '../../../design-system';
import {
  formatCurrencyBRL,
  formatDateBR,
  isAdminOrOwner,
} from '../../../utils/format';
import { STOCK_MOVEMENT_TYPE_LABELS } from '../types';

type MovementFilterTab = 'ALL' | StockMovementType;

export const StockMovementsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const filterProductId = searchParams.get('product_id') || undefined;

  const { user } = useAuth();
  const { activeUnit } = useUnit();
  const isOwner = isAdminOrOwner(user?.role);

  const [movements, setMovements] = useState<StockMovementResponse[]>([]);
  const [totalMovements, setTotalMovements] = useState(0);
  const [activeTab, setActiveTab] = useState<MovementFilterTab>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadMovements = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const typeParam = activeTab === 'ALL' ? undefined : activeTab;
      const res = await apiClient.listInventoryMovements(activeUnit.id, {
        product_id: filterProductId,
        movement_type: typeParam,
        page: 1,
        page_size: 50,
      });

      setMovements(res.items);
      setTotalMovements(res.total);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar as movimentações.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, filterProductId, activeTab]);

  useEffect(() => {
    void loadMovements();
  }, [loadMovements]);

  return (
    <AppShell title="Histórico de Movimentações" backTo="/estoque" showBottomNav={false}>
      <div className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Filtros por Tipo de Movimentação */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={activeTab === 'ALL'}
            data-testid="movements-filter-type-ALL"
            onClick={() => setActiveTab('ALL')}
            className={`min-h-[48px] rounded-xl border px-3.5 py-1.5 text-xs-safe font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
              activeTab === 'ALL'
                ? 'border-brand-primary bg-brand-primary text-white dark:border-brand-accent dark:bg-brand-accent dark:text-white'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            Todas ({totalMovements}) {activeTab === 'ALL' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'PURCHASE_ENTRY'}
            data-testid="movements-filter-type-PURCHASE_ENTRY"
            onClick={() => setActiveTab('PURCHASE_ENTRY')}
            className={`min-h-[48px] rounded-xl border px-3.5 py-1.5 text-xs-safe font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
              activeTab === 'PURCHASE_ENTRY'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            Compras {activeTab === 'PURCHASE_ENTRY' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'WORK_ORDER_OUT'}
            data-testid="movements-filter-type-WORK_ORDER_OUT"
            onClick={() => setActiveTab('WORK_ORDER_OUT')}
            className={`min-h-[48px] rounded-xl border px-3.5 py-1.5 text-xs-safe font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
              activeTab === 'WORK_ORDER_OUT'
                ? 'border-brand-primary bg-brand-primary text-white dark:border-brand-accent dark:bg-brand-accent dark:text-white'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            Saídas OS {activeTab === 'WORK_ORDER_OUT' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'MANUAL_ADJUSTMENT'}
            data-testid="movements-filter-type-MANUAL_ADJUSTMENT"
            onClick={() => setActiveTab('MANUAL_ADJUSTMENT')}
            className={`min-h-[48px] rounded-xl border px-3.5 py-1.5 text-xs-safe font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
              activeTab === 'MANUAL_ADJUSTMENT'
                ? 'border-status-warning-border bg-status-warning-solid text-white'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            Ajustes {activeTab === 'MANUAL_ADJUSTMENT' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'WORK_ORDER_REVERSAL'}
            data-testid="movements-filter-type-WORK_ORDER_REVERSAL"
            onClick={() => setActiveTab('WORK_ORDER_REVERSAL')}
            className={`min-h-[48px] rounded-xl border px-3.5 py-1.5 text-xs-safe font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
              activeTab === 'WORK_ORDER_REVERSAL'
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            ↩️ Estornos {activeTab === 'WORK_ORDER_REVERSAL' ? '✓' : ''}
          </button>
        </div>

        {/* Lista de Movimentações */}
        <section className="space-y-3 pt-1">
          {isLoading ? (
            <div
              className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4"
              aria-busy="true"
            >
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : movements.length === 0 ? (
            <EmptyState
              icon=""
              title="Nenhuma movimentação registrada"
              description="Quando você der entrada de compra, usar peças em uma OS ou fizer ajustes, o histórico detalhado aparecerá aqui."
            />
          ) : (
            <div
              data-testid="stock-movements-list"
              className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4"
            >
              {movements.map((m) => {
                const typeDef = STOCK_MOVEMENT_TYPE_LABELS[m.movement_type];
                const isPositive = m.quantity_delta > 0;
                const ownerCost = isOwner && 'unit_cost' in m && m.unit_cost ? m.unit_cost : null;

                return (
                  <Card
                    key={m.id}
                    data-testid={`stock-movement-card-${m.id}`}
                    className="p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span aria-hidden="true" className="text-xl">
                            {typeDef?.icon || ''}
                          </span>
                          <span className="text-xs-safe font-bold uppercase tracking-wider text-ink-secondary">
                            {typeDef?.label || m.movement_type}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-ink-primary leading-tight mt-0.5">
                          {m.product_name}
                        </h3>
                      </div>

                      <div className="text-right">
                        <span
                          className={`text-2xl font-bold ${
                            isPositive
                              ? 'text-emerald-700'
                              : 'text-status-danger-text'
                          }`}
                        >
                          {isPositive ? `+${m.quantity_delta}` : m.quantity_delta}
                        </span>
                        <span className="block text-xs-safe text-ink-secondary font-medium">
                          Saldo: {m.previous_quantity} → {m.new_quantity}
                        </span>
                      </div>
                    </div>

                    <div className="text-base text-ink-secondary space-y-0.5">
                      <p>
                        <span className="font-semibold text-ink-primary">Motivo:</span>{' '}
                        {m.reason}
                      </p>
                      {m.supplier_name && (
                        <p>
                          <span className="font-semibold text-ink-primary">
                            Fornecedor:
                          </span>{' '}
                          {m.supplier_name}
                          {m.invoice_number ? ` (NF: ${m.invoice_number})` : ''}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-border flex items-center justify-between text-xs-safe text-ink-secondary font-medium">
                      <span>
                        Por: {m.created_by_name} • {formatDateBR(m.created_at)}
                      </span>

                      {/* Custo unitário — EXCLUSIVO PARA OWNER */}
                      {isOwner && ownerCost && (
                        <span className="font-bold text-ink-primary">
                          Custo unit.: {formatCurrencyBRL(ownerCost)}
                        </span>
                      )}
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
