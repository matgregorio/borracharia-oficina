import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { CashRegisterCloseResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, BottomSheetModal, Button, Card } from '../../../design-system';
import { formatCurrencyBRL, parseCurrencyBRLToNumber } from '../../../utils/format';

export const CloseCashRegisterPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [countedCash, setCountedCash] = useState<string>('');
  const [countedPix, setCountedPix] = useState<string>('');
  const [countedCards, setCountedCards] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [closeResult, setCloseResult] = useState<CashRegisterCloseResponse | null>(null);

  const handleClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;

    const trimmedCash = countedCash.trim();
    if (!trimmedCash || !/^\d[\d.,]*$/.test(trimmedCash)) {
      setErrorMessage('Informe o valor de dinheiro físico contado na gaveta.');
      return;
    }

    const cashNum = parseCurrencyBRLToNumber(trimmedCash);
    if (Number.isNaN(cashNum) || cashNum < 0) {
      setErrorMessage('Informe o valor de dinheiro físico contado na gaveta.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.closeCashRegister(activeUnit.id, {
        counted_cash: cashNum,
        counted_pix: countedPix.trim() ? parseCurrencyBRLToNumber(countedPix) : undefined,
        counted_cards: countedCards.trim() ? parseCurrencyBRLToNumber(countedCards) : undefined,
        notes: notes.trim() || undefined,
      });
      setCloseResult(res);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Falha ao fechar o caixa.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const getDifferenceBadge = (diff: number | string, status: string) => {
    const numericDiff = parseCurrencyBRLToNumber(diff);
    if (status === 'EXACT' || numericDiff === 0) {
      return (
        <span
          data-testid="cash-close-difference-badge"
          className="inline-flex items-center rounded-xl bg-emerald-100 px-3 py-1.5 text-sm font-bold text-emerald-800"
        >
          ✓ Sem diferença (Exato)
        </span>
      );
    }
    if (numericDiff < 0 || status === 'SHORTAGE') {
      return (
        <span
          data-testid="cash-close-difference-badge"
          className="inline-flex items-center rounded-xl bg-rose-100 px-3 py-1.5 text-sm font-bold text-rose-800"
        >
          Quebra de Caixa: - {formatCurrencyBRL(Math.abs(numericDiff))}
        </span>
      );
    }
    return (
      <span
        data-testid="cash-close-difference-badge"
        className="inline-flex items-center rounded-xl bg-blue-100 px-3 py-1.5 text-sm font-bold text-blue-800"
      >
        ● Sobra de Caixa: + {formatCurrencyBRL(numericDiff)}
      </span>
    );
  };

  return (
    <AppShell
      title="Fechar Caixa do Dia"
      backTo="/caixa"
      showBottomNav={false}
      bottomAction={
        !closeResult ? (
          <Button
            type="button"
            variant="danger"
            fullWidth
            disabled={isSubmitting}
            isLoading={isSubmitting}
            data-testid="cash-close-submit-button"
            onClick={handleClose}
          >
            CONFERIR E ENCERRAR CAIXA
          </Button>
        ) : undefined
      }
    >
      <form onSubmit={handleClose} className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        <Card className="space-y-4 p-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl" aria-hidden="true"></span>
            <div>
              <h2 className="text-lg font-bold text-ink-primary">Conferência Cega do Caixa</h2>
              <p className="text-sm text-ink-secondary">
                Conte o dinheiro físico que está na gaveta e digite abaixo. O sistema fará a
                conferência após o encerramento.
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="closing-cash"
              className="block text-sm font-bold text-ink-primary mb-1"
            >
              Dinheiro Contado na Gaveta (R$) *
            </label>
            <input
              id="closing-cash"
              type="text"
              inputMode="decimal"
              data-testid="cash-closing-cash-input"
              value={countedCash}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCountedCash(e.target.value)}
              placeholder="0,00"
              required
              className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="closing-pix"
                className="block text-xs font-semibold text-ink-secondary mb-1"
              >
                Total Pix conferido (R$)
              </label>
              <input
                id="closing-pix"
                type="text"
                inputMode="decimal"
                value={countedPix}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCountedPix(e.target.value)}
                placeholder="0,00 (opcional)"
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            </div>

            <div>
              <label
                htmlFor="closing-cards"
                className="block text-xs font-semibold text-ink-secondary mb-1"
              >
                Total Cartões conferido (R$)
              </label>
              <input
                id="closing-cards"
                type="text"
                inputMode="decimal"
                value={countedCards}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCountedCards(e.target.value)}
                placeholder="0,00 (opcional)"
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="closing-notes"
              className="block text-sm font-bold text-ink-primary mb-1"
            >
              Observações do Fechamento
            </label>
            <textarea
              id="closing-notes"
              data-testid="cash-closing-notes-input"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Troco restante guardado no cofre..."
              className="w-full rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>
        </Card>
      </form>

      {/* Modal de Resumo e Diferença pós-fechamento */}
      <BottomSheetModal
        isOpen={Boolean(closeResult)}
        onClose={() => navigate('/caixa')}
        ariaLabelledBy="cash-close-success-title"
        preventBackdropClose={true}
        testId="cash-close-summary-modal"
        className="max-w-sm"
      >
        {closeResult && (
          <div className="space-y-4 text-center">
            <span className="text-4xl" aria-hidden="true"></span>
            <h3 id="cash-close-success-title" className="text-xl font-bold text-ink-primary">
              Caixa Encerrado com Sucesso!
            </h3>

            <div className="space-y-2 rounded-xl bg-surface-bg p-4 text-left">
              <div className="flex justify-between text-sm gap-2">
                <span className="text-ink-secondary">Saldo Esperado (Sistema):</span>
                <span className="font-bold text-ink-primary">
                  {formatCurrencyBRL(closeResult.expected_balance)}
                </span>
              </div>
              <div className="flex justify-between text-sm gap-2">
                <span className="text-ink-secondary">Dinheiro Contado:</span>
                <span className="font-bold text-ink-primary">
                  {formatCurrencyBRL(closeResult.counted_cash)}
                </span>
              </div>
              <div className="pt-2 border-t border-border flex flex-wrap justify-between items-center gap-2">
                <span className="text-xs font-semibold text-ink-secondary">Resultado:</span>
                <div>{getDifferenceBadge(closeResult.difference, closeResult.status)}</div>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              fullWidth
              data-testid="cash-close-confirm-button"
              onClick={() => navigate('/caixa')}
            >
              OK, Concluir Fechamento
            </Button>
          </div>
        )}
      </BottomSheetModal>
    </AppShell>
  );
};
