import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { ReceivablePaymentResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AlertBanner, BottomSheetModal, Button } from '../../../design-system';
import { formatCurrencyBRL, parseCurrencyBRLToNumber } from '../../../utils/format';

interface DebtPaymentModalProps {
  receivableId: string;
  totalDebt: number | string;
  clientName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (payment: ReceivablePaymentResponse) => void;
}

const PAYMENT_METHODS = [
  { id: 'CASH', testId: 'debt-payment-method-CASH', label: 'Dinheiro' },
  { id: 'PIX', testId: 'debt-payment-method-PIX', label: 'Pix' },
  {
    id: 'DEBIT_CARD',
    testId: 'debt-payment-method-DEBIT_CARD',
    label: 'Cartão Débito',
  },
  {
    id: 'CREDIT_CARD',
    testId: 'debt-payment-method-CREDIT_CARD',
    label: 'Cartão Crédito',
  },
] as const;

export const DebtPaymentModal: React.FC<DebtPaymentModalProps> = ({
  receivableId,
  totalDebt,
  clientName,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const numericTotalDebt = parseCurrencyBRLToNumber(totalDebt);
  const roundedTotalDebt = Number(numericTotalDebt.toFixed(2));

  const [paymentType, setPaymentType] = useState<'FULL' | 'PARTIAL'>('FULL');
  const [amount, setAmount] = useState<string>(numericTotalDebt.toFixed(2));
  const [paymentMethod, setPaymentMethod] = useState<string>('CASH');
  const [syncWithCash, setSyncWithCash] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completedPayment, setCompletedPayment] = useState<ReceivablePaymentResponse | null>(null);

  const wasOpenRef = useRef<boolean>(false);
  const hasCompletedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      hasCompletedRef.current = false;
      return;
    }

    const justOpened = !wasOpenRef.current;
    wasOpenRef.current = true;

    if (justOpened) {
      hasCompletedRef.current = false;
      setPaymentType('FULL');
      setAmount(numericTotalDebt.toFixed(2));
      setCompletedPayment(null);
      setErrorMessage(null);
      setNotes('');
    } else if (!hasCompletedRef.current) {
      setPaymentType('FULL');
      setAmount(numericTotalDebt.toFixed(2));
      setErrorMessage(null);
    }
  }, [isOpen, numericTotalDebt]);

  const currentAmountNum = parseCurrencyBRLToNumber(amount);
  const remainingAfterPayment = Math.max(0, numericTotalDebt - currentAmountNum);

  const handleSelectFull = () => {
    setPaymentType('FULL');
    setAmount(numericTotalDebt.toFixed(2));
  };

  const handleSelectPartial = () => {
    setPaymentType('PARTIAL');
    if (parseCurrencyBRLToNumber(amount) >= numericTotalDebt) {
      setAmount((numericTotalDebt / 2).toFixed(2));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    if (currentAmountNum <= 0) {
      setErrorMessage('Informe um valor de recebimento maior que zero.');
      return;
    }
    if (currentAmountNum > roundedTotalDebt) {
      setErrorMessage('O valor não pode ser maior que o saldo devedor.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const paymentRes = await apiClient.createReceivablePayment(activeUnit.id, receivableId, {
        amount: currentAmountNum,
        payment_method: paymentMethod,
        notes: notes.trim() || undefined,
      });

      // Se solicitado, sincroniza também no caixa aberto
      if (syncWithCash) {
        try {
          await apiClient.createCashMovement(activeUnit.id, {
            type: 'INFLOW',
            amount: currentAmountNum,
            payment_method: paymentMethod,
            category: 'Recebimento de Fiado',
            description: `Recebimento fiado cliente ${clientName}`,
          });
        } catch (cashErr: unknown) {
          // Não impede a conclusão se caixa não estiver aberto
          console.warn('Não foi possível registrar no caixa diário:', cashErr);
        }
      }

      hasCompletedRef.current = true;
      setCompletedPayment(paymentRes);
      onSuccess(paymentRes);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Falha ao processar recebimento.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      ariaLabelledBy="debt-payment-modal-title"
      preventBackdropClose={isSubmitting}
      testId="debt-payment-modal"
      className="max-w-md max-h-[90vh] max-h-[90dvh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto"
    >
      {completedPayment ? (
        <div className="space-y-4 text-center py-2">
          <span className="text-4xl" aria-hidden="true"></span>
          <h3 id="debt-payment-modal-title" className="text-xl font-bold text-ink-primary">
            Recebimento Confirmado!
          </h3>
          <p className="text-sm text-ink-secondary">
            O pagamento de{' '}
            <strong className="text-ink-primary">
              {formatCurrencyBRL(completedPayment.amount)}
            </strong>{' '}
            do cliente <strong>{clientName}</strong> foi registrado com sucesso.
          </p>

          <div className="pt-2 space-y-2">
            <Button
              type="button"
              variant="primary"
              fullWidth
              data-testid="debt-payment-receipt-button"
              onClick={() => {
                onClose();
                navigate(`/recibos/pagamentos/${completedPayment.id}`);
              }}
            >
              Imprimir / Ver Recibo
            </Button>

            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={onClose}
            >
              Fechar
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h3 id="debt-payment-modal-title" className="text-lg font-bold text-ink-primary">
              Receber Pagamento de Fiado
            </h3>
            <button
              type="button"
              aria-label="Fechar modal de pagamento"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-h-[48px] min-w-[48px] -mr-2 flex items-center justify-center rounded-xl text-ink-secondary hover:bg-surface-bg hover:text-ink-primary text-xl font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent active:scale-95 transition-tactile disabled:opacity-50"
            >
              ✕
            </button>
          </div>

          {errorMessage && (
            <AlertBanner
              variant="danger"
              message={errorMessage}
              onClose={() => setErrorMessage(null)}
            />
          )}

          <div className="rounded-xl bg-surface-bg p-3">
            <div className="flex justify-between text-sm">
              <span className="text-ink-secondary">Cliente:</span>
              <span className="font-bold text-ink-primary">{clientName}</span>
            </div>
            <div className="flex justify-between text-sm mt-1">
              <span className="text-ink-secondary">Dívida Total:</span>
              <span className="font-bold text-status-danger-text">
                {formatCurrencyBRL(numericTotalDebt)}
              </span>
            </div>
          </div>

          {/* Alternância Quitação Total vs Parcial */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={paymentType === 'FULL'}
              data-testid="debt-pay-full-chip"
              onClick={handleSelectFull}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                paymentType === 'FULL'
                  ? 'border-brand-primary bg-brand-light text-brand-primary'
                  : 'border-border-strong bg-surface-card text-ink-secondary'
              }`}
            >
              ✓ Pagar Total ({formatCurrencyBRL(numericTotalDebt)})
            </button>

            <button
              type="button"
              aria-pressed={paymentType === 'PARTIAL'}
              data-testid="debt-pay-partial-chip"
              onClick={handleSelectPartial}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                paymentType === 'PARTIAL'
                  ? 'border-brand-primary bg-brand-light text-brand-primary'
                  : 'border-border-strong bg-surface-card text-ink-secondary'
              }`}
            >
              Outro Valor (Parcial)
            </button>
          </div>

          <div>
            <label
              htmlFor="payment-amount"
              className="block text-sm font-bold text-ink-primary mb-1"
            >
              Valor Recebido (R$) *
            </label>
            <input
              id="payment-amount"
              type="text"
              inputMode="decimal"
              data-testid="debt-payment-amount-input"
              value={amount}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAmount(e.target.value)}
              placeholder="0,00"
              required
              className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
            <span className="block text-xs text-ink-secondary mt-1">
              Novo saldo devedor será: <strong>{formatCurrencyBRL(remainingAfterPayment)}</strong>
            </span>
          </div>

          {/* Formas de Pagamento */}
          <div>
            <span className="block text-xs font-bold text-ink-primary mb-1.5">
              Forma de Pagamento:
            </span>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={paymentMethod === item.id}
                  data-testid={item.testId}
                  onClick={() => setPaymentMethod(item.id)}
                  className={`min-h-[48px] rounded-xl border px-2 py-2 text-xs font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                    paymentMethod === item.id
                      ? 'border-brand-primary bg-brand-light text-brand-primary'
                      : 'border-border-strong bg-surface-card text-ink-secondary'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Integração ao Caixa */}
          <label className="flex min-h-[48px] items-center gap-3 cursor-pointer text-sm text-ink-primary pt-1">
            <input
              type="checkbox"
              data-testid="debt-payment-sync-cash-checkbox"
              checked={syncWithCash}
              onChange={(e) => setSyncWithCash(e.target.checked)}
              className="h-5 w-5 shrink-0 rounded border-border-strong text-brand-primary focus:ring-2 focus:ring-brand-primary/15"
            />
            <span>Lançar automaticamente no Caixa do Dia</span>
          </label>

          <div>
            <label
              htmlFor="payment-notes"
              className="block text-xs font-semibold text-ink-secondary mb-1"
            >
              Observações (opcional)
            </label>
            <input
              id="payment-notes"
              type="text"
              value={notes}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNotes(e.target.value)}
              placeholder="Ex.: Pago pelo filho do cliente..."
              className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1"
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              isLoading={isSubmitting}
              data-testid="debt-payment-submit-button"
              className="flex-1"
            >
              CONFIRMAR RECEBIMENTO
            </Button>
          </div>
        </form>
      )}
    </BottomSheetModal>
  );
};
