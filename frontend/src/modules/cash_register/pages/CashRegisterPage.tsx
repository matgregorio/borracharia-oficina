import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, apiClient } from '../../../api/client';
import { CashRegisterResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, Button, Card, SkeletonCard } from '../../../design-system';
import { formatCurrencyBRL, formatDateTimeBR } from '../../../utils/format';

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
            <span className="text-4xl" aria-hidden="true">🔒</span>
            <h2 className="text-xl font-bold text-ink-primary">Caixa Fechado nesta Unidade</h2>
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
              🔓 ABRIR CAIXA DO DIA
            </Button>
          </Card>
        ) : (
          /* Estado Caixa Aberto */
          <>
            {/* Header Financeiro */}
            <Card className="p-4 space-y-3 bg-gradient-to-br from-surface-card to-brand-light/30 border-2 border-brand-primary">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                Saldo Atual em Dinheiro no Caixa
              </span>
              <div
                data-testid="cash-current-balance"
                className="text-3xl font-black text-ink-primary"
              >
                {formatCurrencyBRL(currentCash.current_balance)}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border">
                <div className="rounded-xl bg-emerald-50 p-2.5 text-center">
                  <span className="block text-xs font-bold text-emerald-800">🟢 Entradas</span>
                  <span
                    data-testid="cash-total-inflows"
                    className="text-sm font-black text-emerald-900"
                  >
                    {formatCurrencyBRL(currentCash.total_inflows)}
                  </span>
                </div>

                <div className="rounded-xl bg-rose-50 p-2.5 text-center">
                  <span className="block text-xs font-bold text-rose-800">🔴 Saídas</span>
                  <span
                    data-testid="cash-total-outflows"
                    className="text-sm font-black text-rose-900"
                  >
                    {formatCurrencyBRL(currentCash.total_outflows)}
                  </span>
                </div>
              </div>

              <div className="text-xs text-ink-secondary text-right pt-1">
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
                ➕ Lançar Entrada
              </Button>

              <Button
                type="button"
                variant="secondary"
                data-testid="cash-new-outflow-button"
                onClick={() => navigate('/caixa/movimentacoes/nova?type=OUTFLOW')}
              >
                ➖ Lançar Saída
              </Button>
            </div>

            {/* Extrato de Movimentações */}
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink-primary">Extrato do Dia</h3>
                <span className="text-xs text-ink-secondary">
                  {currentCash.movements?.length || 0} lançamentos
                </span>
              </div>

              <div data-testid="cash-movements-list" className="space-y-2">
                {!currentCash.movements || currentCash.movements.length === 0 ? (
                  <p className="text-sm text-ink-secondary text-center py-4">
                    Nenhuma movimentação registrada hoje neste caixa.
                  </p>
                ) : (
                  currentCash.movements.map((m) => {
                    const isInflow = m.type === 'INFLOW';
                    return (
                      <div
                        key={m.id}
                        data-testid={`cash-movement-item-${m.id}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border p-3 bg-surface-card"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                                isInflow
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {isInflow ? 'Entrada' : 'Saída'}
                            </span>
                            <span className="text-sm font-bold text-ink-primary">
                              {m.category || (isInflow ? 'Venda/Recebimento' : 'Despesa')}
                            </span>
                          </div>
                          {m.description && (
                            <p className="text-xs text-ink-secondary">{m.description}</p>
                          )}
                          <div className="text-xs text-ink-secondary">
                            {formatDateTimeBR(m.created_at)} • {m.payment_method}
                          </div>
                        </div>

                        <div
                          className={`text-base font-black shrink-0 ${
                            isInflow ? 'text-emerald-700' : 'text-rose-700'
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
                🔒 FECHAR CAIXA DO DIA
              </Button>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
};
