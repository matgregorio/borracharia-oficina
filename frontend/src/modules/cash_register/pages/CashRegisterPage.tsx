import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, apiClient } from '../../../api/client';
import { CashRegisterResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, Button, Card, SkeletonCard } from '../../../design-system';
import { formatCurrencyBRL, formatDateTimeBR } from '../../../utils/format';
import { FinanceAnimatedCharts } from '../components/FinanceAnimatedCharts';
import { formatCashCategory, formatCashPaymentMethod } from '../types';

export const CashRegisterPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [currentCash, setCurrentCash] = useState<CashRegisterResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchCurrentRegister = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.getCurrentCashRegister(activeUnit.id);
      setCurrentCash(res);
    } catch (err: unknown) {
      const isNotFound =
        (err instanceof ApiError && err.status === 404) ||
        (err instanceof Error && err.message.includes('404'));
      if (isNotFound) {
        setCurrentCash(null);
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Falha ao carregar situação do caixa.'
        );
        setCurrentCash(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit]);

  useEffect(() => {
    void fetchCurrentRegister();
  }, [fetchCurrentRegister]);

  const currentBalance = currentCash?.current_balance ?? 0;
  const totalInflows = currentCash?.total_inflows ?? 0;
  const totalOutflows = currentCash?.total_outflows ?? 0;
  const initialBalance = currentCash?.initial_balance ?? 0;
  const movements = currentCash?.movements ?? [];

  return (
    <AppShell title="Caixa Diário" backTo="/" showBottomNav={true}>
      <div className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {isLoading ? (
          <div className="space-y-4" aria-label="Carregando situação do caixa">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : (
          /* Caixa em Operação Contínua (Sempre Aberto) */
          <>
            {/* Header Financeiro */}
            <Card className="p-4 space-y-3 bg-gradient-to-br from-surface-card to-surface-muted/40 border border-brand-primary/40 dark:border-brand-accent/40">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Saldo Atual em Dinheiro no Caixa
                </span>
                <span
                  data-testid="cash-always-open-badge"
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-200"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span>Aberto</span>
                </span>
              </div>
              <div
                data-testid="cash-current-balance"
                className="font-mono text-3xl font-bold text-ink-primary tabular-nums tracking-tight"
              >
                {formatCurrencyBRL(currentBalance)}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-border">
                <div className="rounded-xl border border-emerald-200/70 dark:border-emerald-500/35 bg-emerald-50/80 dark:bg-emerald-500/15 p-2.5 text-center">
                  <span className="block text-xs font-semibold text-emerald-800 dark:text-emerald-300">Entradas</span>
                  <span
                    data-testid="cash-total-inflows"
                    className="font-mono text-sm font-bold text-emerald-900 dark:text-emerald-100 tabular-nums"
                  >
                    {formatCurrencyBRL(totalInflows)}
                  </span>
                </div>

                <div className="rounded-xl border border-rose-200/70 dark:border-rose-500/35 bg-rose-50/80 dark:bg-rose-500/15 p-2.5 text-center">
                  <span className="block text-xs font-semibold text-rose-800 dark:text-rose-300">Saídas</span>
                  <span
                    data-testid="cash-total-outflows"
                    className="font-mono text-sm font-bold text-rose-900 dark:text-rose-100 tabular-nums"
                  >
                    {formatCurrencyBRL(totalOutflows)}
                  </span>
                </div>
              </div>

              <div className="text-xs text-ink-secondary text-right pt-1 font-mono tabular-nums">
                Fundo Inicial: {formatCurrencyBRL(initialBalance)}
              </div>
            </Card>

            {/* Gráficos Interativos Animados (Fluxo & Distribuição por Pagamento) */}
            <FinanceAnimatedCharts
              movements={movements}
              totalInflows={totalInflows}
              totalOutflows={totalOutflows}
              currentBalance={currentBalance}
            />

            {/* Ações Rápidas de Balcão */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                type="button"
                variant="primary"
                data-testid="cash-new-inflow-button"
                onClick={() => navigate('/caixa/movimentacoes/nova?type=INFLOW')}
              >
                + Lançar Entrada
              </Button>

              <Button
                type="button"
                variant="secondary"
                data-testid="cash-new-outflow-button"
                onClick={() => navigate('/caixa/movimentacoes/nova?type=OUTFLOW')}
              >
                - Lançar Saída
              </Button>
            </div>

            {/* Extrato de Movimentações */}
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink-primary tracking-tight">Extrato do Caixa</h3>
                <span className="font-mono text-xs text-ink-secondary tabular-nums">
                  {movements.length} lançamentos
                </span>
              </div>

              <div data-testid="cash-movements-list" className="space-y-2.5">
                {movements.length === 0 ? (
                  <p className="text-sm text-ink-secondary text-center py-4">
                    Nenhuma movimentação registrada ainda neste caixa.
                  </p>
                ) : (
                  movements.map((m) => {
                    const isInflow = m.type === 'INFLOW';
                    const categoryMeta = formatCashCategory(m.category, isInflow);
                    const paymentLabel = formatCashPaymentMethod(m.payment_method);

                    return (
                      <div
                        key={m.id}
                        data-testid={`cash-movement-item-${m.id}`}
                        className="flex items-start justify-between gap-3 rounded-xl border border-border p-3 bg-surface-card shadow-[0_1px_2px_rgba(9,9,11,0.02)]"
                      >
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                isInflow
                                  ? 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                                  : 'border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200'
                              }`}
                            >
                              {isInflow ? 'Entrada' : 'Saída'}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${categoryMeta.badgeClass}`}
                            >
                              {categoryMeta.label}
                            </span>
                          </div>
                          {m.description && (
                            <p className="text-xs font-medium text-ink-primary leading-snug">
                              {m.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-secondary">
                            <span className="tabular-nums">{formatDateTimeBR(m.created_at)}</span>
                            <span aria-hidden="true">•</span>
                            <span className="inline-flex items-center rounded border border-border bg-surface-muted px-1.5 py-0.5 font-medium text-ink-primary">
                              {paymentLabel}
                            </span>
                          </div>
                        </div>

                        <div
                          className={`font-mono text-sm sm:text-base font-bold shrink-0 tabular-nums ${
                            isInflow ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {isInflow ? '+' : '-'} {formatCurrencyBRL(m.amount)}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
};
