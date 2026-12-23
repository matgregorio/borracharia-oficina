import React from 'react';
import { BottomSheetModal } from './BottomSheetModal';
import { Button } from './Button';
import { SystemIcon } from './Icons';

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
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                variant === 'danger'
                  ? 'border-status-danger-border bg-status-danger-bg text-status-danger-text'
                  : 'border-border bg-surface-muted text-ink-primary'
              }`}
            >
              <SystemIcon
                name={variant === 'danger' ? 'alert-triangle' : 'info'}
                className="h-4 w-4"
              />
            </span>
            <h2 id="confirm-modal-title" className="text-lg font-semibold text-ink-primary tracking-tight">
              {title}
            </h2>
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">{description}</p>
        </div>

        <div className="flex flex-col sm:flex-row-reverse gap-2.5 pt-2">
          <Button
            variant={variant}
            fullWidth
            size="default"
            isLoading={isLoading}
            onClick={onConfirm}
            data-testid={confirmTestId}
          >
            {confirmLabel}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            size="default"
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
