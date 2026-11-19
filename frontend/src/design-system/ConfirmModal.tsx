import React from 'react';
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
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/75 p-0 sm:p-4"
    >
      <div className="w-full max-w-xl rounded-t-2xl sm:rounded-2xl border-2 border-border-strong bg-surface-card p-5 space-y-4 shadow-2xl">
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
    </div>
  );
};
