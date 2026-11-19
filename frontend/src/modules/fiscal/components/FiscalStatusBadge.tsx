import React from 'react';
import type { FiscalDocumentStatus } from '../types';

export interface FiscalStatusBadgeProps {
  status: FiscalDocumentStatus;
  testId?: string;
}

const STATUS_STYLE_MAP: Record<
  FiscalDocumentStatus,
  { label: string; icon: string; className: string }
> = {
  PENDING: {
    label: 'Processando',
    icon: '⏳',
    className: 'bg-status-info-bg border-status-info-border text-status-info-text',
  },
  PROCESSING: {
    label: 'Processando',
    icon: '⏳',
    className: 'bg-status-info-bg border-status-info-border text-status-info-text',
  },
  AUTHORIZED: {
    label: 'Autorizada',
    icon: '✅',
    className: 'bg-status-success-bg border-status-success-border text-status-success-text',
  },
  REJECTED: {
    label: 'Rejeitada',
    icon: '❌',
    className: 'bg-status-danger-bg border-status-danger-border text-status-danger-text',
  },
  ERROR: {
    label: 'Rejeitada',
    icon: '❌',
    className: 'bg-status-danger-bg border-status-danger-border text-status-danger-text',
  },
  CANCELED: {
    label: 'Cancelada',
    icon: '🚫',
    className: 'bg-surface-muted border-border-strong text-ink-secondary',
  },
};

export const FiscalStatusBadge: React.FC<FiscalStatusBadgeProps> = ({ status, testId }) => {
  const def = STATUS_STYLE_MAP[status] || STATUS_STYLE_MAP.ERROR;

  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1 text-xs-safe font-bold ${def.className}`}
    >
      <span aria-hidden="true">{def.icon}</span>
      <span>{def.label}</span>
    </span>
  );
};
