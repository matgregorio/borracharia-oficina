import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, Button, Card } from '../../../design-system';
import { parseCurrencyBRLToNumber } from '../../../utils/format';

const QUICK_BALANCE_AMOUNTS = [50, 100, 200, 300] as const;

export const OpenCashRegisterPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();
  const [initialBalance, setInitialBalance] = useState<string>('100.00');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleAddQuickAmount = (amount: number) => {
    const current = parseCurrencyBRLToNumber(initialBalance);
    setInitialBalance((current + amount).toFixed(2));
  };

  const handleOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;

    const trimmedBalance = initialBalance.trim();
    if (!trimmedBalance || !/^\d[\d.,]*$/.test(trimmedBalance)) {
      setErrorMessage('Informe um valor de troco inicial válido.');
      return;
    }

    const balanceNum = parseCurrencyBRLToNumber(trimmedBalance);
    if (Number.isNaN(balanceNum) || balanceNum < 0) {
      setErrorMessage('Informe um valor de troco inicial válido.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.openCashRegister(activeUnit.id, {
        initial_balance: balanceNum,
        notes: notes.trim() || undefined,
      });
      navigate('/caixa');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Falha ao abrir caixa.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Abrir Caixa do Dia"
      backTo="/caixa"
      showBottomNav={false}
      bottomAction={
        <Button
          type="button"
          variant="primary"
          fullWidth
          disabled={isSubmitting}
          isLoading={isSubmitting}
          data-testid="cash-open-submit-button"
          onClick={handleOpen}
        >
          CONFIRMAR E ABRIR CAIXA
        </Button>
      }
    >
      <form onSubmit={handleOpen} className="space-y-4">
        <Card className="space-y-4 p-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl" aria-hidden="true"></span>
            <div>
              <h2 className="text-lg font-bold text-ink-primary">Troco Inicial da Gaveta</h2>
              <p className="text-sm text-ink-secondary">
                Informe o valor em dinheiro físico disponível para dar troco aos clientes.
              </p>
            </div>
          </div>

          {errorMessage && (
            <AlertBanner
              variant="danger"
              message={errorMessage}
              onClose={() => setErrorMessage(null)}
            />
          )}

          <div>
            <label
              htmlFor="initial-balance"
              className="block text-sm font-bold text-ink-primary mb-1"
            >
              Fundo de Troco Inicial (R$) *
            </label>
            <input
              id="initial-balance"
              type="text"
              inputMode="decimal"
              data-testid="cash-initial-balance-input"
              value={initialBalance}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInitialBalance(e.target.value)}
              placeholder="0,00"
              required
              className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-ink-secondary mb-2">
              Adicionar valor rápido:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUICK_BALANCE_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  data-testid={`cash-quick-balance-${amount}`}
                  onClick={() => handleAddQuickAmount(amount)}
                  className="min-h-[48px] rounded-xl border border-border-strong bg-surface-card px-2 py-2 text-xs font-bold text-ink-primary hover:bg-brand-light active:scale-95 transition-tactile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  + R$ {amount}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="open-notes"
              className="block text-sm font-bold text-ink-primary mb-1"
            >
              Observações (opcional)
            </label>
            <textarea
              id="open-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Troco retirado do cofre principal..."
              className="w-full rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>
        </Card>
      </form>
    </AppShell>
  );
};
