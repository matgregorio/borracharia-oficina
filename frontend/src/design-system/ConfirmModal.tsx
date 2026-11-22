import React from 'react';
import { BottomSheetModal } from './BottomSheetModal';
import { Button } from './Button';

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  confirmTestId?: string;
  cancelTestId?: string;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Voltar sem alterar',
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onCancel,
  confirmTestId,
  cancelTestId,
}) => {
  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onCancel}
      ariaLabelledBy="confirm-modal-title"
      preventBackdropClose={isLoading}
      showDragHandle={true}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <h2 id="confirm-modal-title" className="text-xl font-bold text-ink-primary flex items-center gap-2">
            <span aria-hidden="true">{variant === 'danger' ? '⚠️' : '❓'}</span>
            <span>{title}</span>
          </h2>
          <p className="text-base text-ink-secondary">{description}</p>
        </div>

        <div className="flex flex-col gap-3 pt-2">
          <Button
            variant={variant}
            fullWidth
            isLoading={isLoading}
            onClick={onConfirm}
            data-testid={confirmTestId}
          >
            {confirmLabel}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            disabled={isLoading}
            onClick={onCancel}
            data-testid={cancelTestId}
          >
            {cancelLabel}
          </Button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
