import React, { useEffect, useState } from 'react';
import { AlertBanner, BottomSheetModal, Button } from '../../../design-system';

export interface FiscalProductionConfirmModalProps {
  isOpen: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export const FiscalProductionConfirmModal: React.FC<FiscalProductionConfirmModalProps> = ({
  isOpen,
  isLoading,
  errorMessage,
  onConfirm,
  onCancel,
}) => {
  const [confirmedCheck, setConfirmedCheck] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfirmedCheck(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onCancel}
      ariaLabelledBy="fiscal-prod-confirm-title"
      preventBackdropClose={isLoading}
      testId="fiscal-prod-confirm-modal"
      className="space-y-4"
    >
      <div className="space-y-2">
        <h2
          id="fiscal-prod-confirm-title"
          className="text-xl font-bold text-ink-primary flex items-center gap-2"
        >
          <span aria-hidden="true">🏛️</span>
          <span>Mudar para modo PRODUÇÃO (Nota Fiscal real)?</span>
        </h2>
        <p className="text-base text-ink-secondary">
          Atenção: em PRODUÇÃO, toda nota emitida vale oficialmente na Prefeitura e na Receita
          Federal e gera imposto. Só mude depois que o contador conferir os dados e os testes em
          Homologação funcionarem.
        </p>
      </div>

      {errorMessage && (
        <AlertBanner variant="danger" message={errorMessage} />
      )}

      <label
        htmlFor="fiscal-prod-confirm-checkbox"
        className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 border-border-strong bg-surface-bg p-3 text-base font-semibold text-ink-primary"
      >
        <input
          id="fiscal-prod-confirm-checkbox"
          type="checkbox"
          data-testid="fiscal-prod-confirm-checkbox"
          checked={confirmedCheck}
          onChange={(e) => setConfirmedCheck(e.target.checked)}
          disabled={isLoading}
          className="mt-1 h-6 w-6 shrink-0 rounded border-2 border-border-strong accent-brand-primary"
        />
        <span>
          Confirmo que conferi os dados com o contador e quero ativar o modo PRODUÇÃO.
        </span>
      </label>

      <div className="flex flex-col gap-3 pt-1">
        <Button
          type="button"
          variant="danger"
          fullWidth
          disabled={!confirmedCheck}
          isLoading={isLoading}
          loadingText="Ativando modo PRODUÇÃO..."
          data-testid="fiscal-prod-confirm-button"
          onClick={onConfirm}
        >
          Sim, ativar modo PRODUÇÃO
        </Button>
        <Button
          type="button"
          variant="secondary"
          fullWidth
          disabled={isLoading}
          data-testid="fiscal-prod-cancel-button"
          onClick={onCancel}
        >
          Continuar em Homologação (Testes)
        </Button>
      </div>
    </BottomSheetModal>
  );
};
