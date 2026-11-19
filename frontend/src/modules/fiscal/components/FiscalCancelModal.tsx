import React, { useEffect, useState } from 'react';
import { AlertBanner, Button } from '../../../design-system';
import type { FiscalDocumentResponse } from '../types';
import { DOC_TYPE_LABELS } from '../types';

export interface FiscalCancelModalProps {
  document: FiscalDocumentResponse | null;
  isOpen: boolean;
  isLoading: boolean;
  apiError: string | null;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

const QUICK_REASONS = [
  {
    testId: 'fiscal-cancel-reason-chip-erro-itens',
    label: 'Erro nos itens da nota',
    value: 'Erro nos itens ou valores informados na nota fiscal',
  },
  {
    testId: 'fiscal-cancel-reason-chip-dados-cliente',
    label: 'Dados do cliente incorretos',
    value: 'Dados cadastrais do cliente informados incorretamente',
  },
  {
    testId: 'fiscal-cancel-reason-chip-servico-cancelado',
    label: 'Serviço / venda cancelada',
    value: 'Serviço ou venda cancelada antes da entrega ao cliente',
  },
];

export const FiscalCancelModal: React.FC<FiscalCancelModalProps> = ({
  document,
  isOpen,
  isLoading,
  apiError,
  onConfirm,
  onClose,
}) => {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setLocalError(null);
    }
  }, [isOpen, document?.id]);

  if (!isOpen || !document) return null;

  const docLabel = DOC_TYPE_LABELS[document.doc_type]?.short || document.doc_type;
  const numLabel = document.number ? `#${String(document.number).padStart(6, '0')}` : '';

  const handleConfirm = () => {
    const trimmed = reason.trim();
    if (trimmed.length < 15) {
      setLocalError(
        'Escreva o motivo do cancelamento com pelo menos 15 letras (regra da Receita).'
      );
      return;
    }
    setLocalError(null);
    onConfirm(trimmed);
  };

  const displayError = localError || apiError;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fiscal-cancel-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/75 p-0 sm:p-4"
    >
      <div
        data-testid="fiscal-cancel-modal"
        className="w-full max-w-xl rounded-t-2xl sm:rounded-2xl border-2 border-border-strong bg-surface-card p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="space-y-2">
          <h2
            id="fiscal-cancel-modal-title"
            className="text-xl font-bold text-ink-primary flex items-center gap-2"
          >
            <span aria-hidden="true">🚫</span>
            <span>
              Cancelar Nota Fiscal {docLabel} {numLabel}?
            </span>
          </h2>
          <p className="text-base text-ink-secondary">
            O cancelamento envia um pedido oficial para invalidar a nota fiscal e não pode ser
            desfeito. A Ordem de Serviço e o estoque não mudam.
          </p>
        </div>

        <div className="space-y-2">
          <span className="block text-xs-safe font-bold text-ink-secondary">
            Motivos rápidos:
          </span>
          <div className="flex flex-wrap gap-3">
            {QUICK_REASONS.map((chip) => (
              <button
                key={chip.testId}
                type="button"
                data-testid={chip.testId}
                disabled={isLoading}
                onClick={() => {
                  setReason(chip.value);
                  setLocalError(null);
                }}
                className="min-h-[48px] rounded-xl border-2 border-border-strong bg-surface-bg px-3.5 py-2 text-xs-safe font-bold text-ink-primary active:bg-brand-light active:border-brand-primary"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="fiscal-cancel-reason-input"
            className="block text-lg font-semibold text-ink-primary"
          >
            Motivo do cancelamento *
          </label>
          <textarea
            id="fiscal-cancel-reason-input"
            data-testid="fiscal-cancel-reason-input"
            rows={3}
            disabled={isLoading}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (localError && e.target.value.trim().length >= 15) {
                setLocalError(null);
              }
            }}
            placeholder="Descreva o motivo com pelo menos 15 caracteres..."
            className="w-full rounded-xl border-2 border-border bg-surface-card p-3.5 text-base font-medium text-ink-primary placeholder:text-ink-disabled focus:border-brand-primary focus:outline-none focus:ring-4 focus:ring-blue-200"
          />
          <p className="text-xs-safe font-medium text-ink-secondary">
            Mínimo de 15 caracteres ({reason.trim().length}/15).
          </p>
        </div>

        {displayError && (
          <AlertBanner
            variant="danger"
            message={displayError}
            testId="fiscal-cancel-error-banner"
          />
        )}

        <div className="flex flex-col gap-3 pt-1">
          <Button
            type="button"
            variant="danger"
            fullWidth
            isLoading={isLoading}
            loadingText="Cancelando nota..."
            data-testid="fiscal-cancel-confirm-button"
            onClick={handleConfirm}
          >
            Sim, cancelar Nota Fiscal
          </Button>
          <Button
            type="button"
            variant="secondary"
            fullWidth
            disabled={isLoading}
            data-testid="fiscal-cancel-abort-button"
            onClick={onClose}
          >
            Voltar sem cancelar
          </Button>
        </div>
      </div>
    </div>
  );
};
