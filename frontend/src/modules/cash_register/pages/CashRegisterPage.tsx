import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, apiClient } from '../../../api/client';
import { CashRegisterResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, Button, Card, SkeletonCard, SystemIcon } from '../../../design-system';
import { formatCurrencyBRL, formatDateTimeBR } from '../../../utils/format';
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

  const isOpen = currentCash && currentCash.status === 'OPEN';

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
        ) : !isOpen ? (
          /* Estado Caixa Fechado */
          <Card className="p-6 text-center space-y-4">
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface-muted text-ink-secondary animate-empty-float"
              aria-hidden="true"
            >
              <SystemIcon name="cash_register" className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-ink-primary tracking-tight">
              Caixa Fechado nesta Unidade
            </h2>
            <p className="text-sm text-ink-secondary">
              Abra o caixa do dia informando o dinheiro inicial para troco antes de registrar entradas
              e saídas.
            </p>
            <Button
              type="button"
              variant="primary"
              fullWidth
              data-testid="cash-open-button"
              onClick={() => navigate('/caixa/abrir')}
            >
              ABRIR CAIXA DO DIA
            </Button>
          </Card>
        ) : (
          /* Estado Caixa Aberto */
          <>
            {/* Header Financeiro */}
            <Card className="p-4 space-y-3 bg-gradient-to-br from-surface-card to-surface-muted/40 border border-brand-primary/40 dark:border-brand-accent/40">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  Saldo Atual em Dinheiro no Caixa
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span>Aberto</span>
                </span>
              </div>
              <div
                data-testid="cash-current-balance"
                className="font-mono text-3xl font-bold text-ink-primary tabular-nums tracking-tight"
              >
                {formatCurrencyBRL(currentCash.current_balance)}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-border">
                <div className="rounded-xl border border-emerald-200/70 dark:border-emerald-500/35 bg-emerald-50/80 dark:bg-emerald-500/15 p-2.5 text-center">
                  <span className="block text-xs font-semibold text-emerald-800 dark:text-emerald-300">Entradas</span>
                  <span
                    data-testid="cash-total-inflows"
                    className="font-mono text-sm font-bold text-emerald-900 dark:text-emerald-100 tabular-nums"
                  >
                    {formatCurrencyBRL(currentCash.total_inflows)}
                  </span>
                </div>

                <div className="rounded-xl border border-rose-200/70 dark:border-rose-500/35 bg-rose-50/80 dark:bg-rose-500/15 p-2.5 text-center">
                  <span className="block text-xs font-semibold text-rose-800 dark:text-rose-300">Saídas</span>
                  <span
                    data-testid="cash-total-outflows"
                    className="font-mono text-sm font-bold text-rose-900 dark:text-rose-100 tabular-nums"
                  >
                    {formatCurrencyBRL(currentCash.total_outflows)}
                  </span>
                </div>
              </div>

              <div className="text-xs text-ink-secondary text-right pt-1 font-mono tabular-nums">
                Fundo Inicial: {formatCurrencyBRL(currentCash.initial_balance)}
              </div>
            </Card>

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
                <h3 className="text-base font-bold text-ink-primary tracking-tight">Extrato do Dia</h3>
                <span className="font-mono text-xs text-ink-secondary tabular-nums">
                  {currentCash.movements?.length || 0} lançamentos
                </span>
              </div>

              <div data-testid="cash-movements-list" className="space-y-2.5">
                {!currentCash.movements || currentCash.movements.length === 0 ? (
                  <p className="text-sm text-ink-secondary text-center py-4">
                    Nenhuma movimentação registrada hoje neste caixa.
                  </p>
                ) : (
                  currentCash.movements.map((m) => {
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

            {/* Botão de Fechamento do Caixa */}
            <div className="pt-2">
              <Button
                type="button"
                variant="danger"
                fullWidth
                data-testid="cash-close-button"
                onClick={() => navigate('/caixa/fechar')}
              >
                FECHAR CAIXA DO DIA
              </Button>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
};
