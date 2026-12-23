import React from 'react';
import { BottomSheetModal, Button, SkeletonCard } from '../../../design-system';
import { formatCurrencyBRL, formatDateTimeBR } from '../../../utils/format';
import type {
  FiscalAttemptOperation,
  FiscalAttemptStatus,
  FiscalDocumentDetailResponse,
} from '../types';
import { DOC_TYPE_LABELS } from '../types';
import { FiscalStatusBadge } from './FiscalStatusBadge';

export interface FiscalHistoryModalProps {
  document: FiscalDocumentDetailResponse | null;
  isOpen: boolean;
  isLoadingDetails?: boolean;
  onClose: () => void;
}

const OPERATION_LABELS: Record<FiscalAttemptOperation, string> = {
  EMIT: 'Emissão',
  RETRY: 'Reenvio',
  STATUS_CHECK: 'Consulta de status',
  CANCEL: 'Cancelamento',
};

const ATTEMPT_STATUS_LABELS: Record<
  FiscalAttemptStatus,
  { label: string; className: string }
> = {
  SUCCESS: {
    label: 'Sucesso / Autorizada',
    className: 'bg-status-success-bg border-status-success-border text-status-success-text',
  },
  PROCESSING: {
    label: 'Em processamento',
    className: 'bg-status-info-bg border-status-info-border text-status-info-text',
  },
  REJECTED: {
    label: 'Rejeitada',
    className: 'bg-status-danger-bg border-status-danger-border text-status-danger-text',
  },
  ERROR: {
    label: 'Erro',
    className: 'bg-status-danger-bg border-status-danger-border text-status-danger-text',
  },
};

export const FiscalHistoryModal: React.FC<FiscalHistoryModalProps> = ({
  document,
  isOpen,
  isLoadingDetails = false,
  onClose,
}) => {
  if (!isOpen || !document) return null;

  const docTypeLabel = DOC_TYPE_LABELS[document.doc_type]?.short || document.doc_type;
  const attempts = document.attempts || [];

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="fiscal-history-modal-title"
      testId="fiscal-history-modal"
      className="max-h-[90vh] max-h-[90dvh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h2
            id="fiscal-history-modal-title"
            className="text-xl font-bold text-ink-primary"
          >
            {docTypeLabel} •{' '}
            {document.number
              ? `Nº ${String(document.number).padStart(6, '0')}`
              : 'Sem número'}
          </h2>
          <p className="text-xs-safe font-medium text-ink-secondary">
            Série {document.series} •{' '}
            {document.work_order_number
              ? `OS #${String(document.work_order_number).padStart(4, '0')}`
              : 'OS vinculada'}{' '}
            •{' '}
            {document.environment === 'PRODUCTION'
              ? 'Produção (Valendo)'
              : 'Homologação (Testes)'}
          </p>
          <div className="pt-1">
            <FiscalStatusBadge status={document.status} />
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar histórico"
          className="min-h-[48px] min-w-[48px] shrink-0 rounded-xl text-xl font-bold text-ink-secondary hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
        >
          ✕
        </button>
      </div>

      <div className="rounded-xl border border-border bg-surface-bg p-3.5 space-y-2 text-base">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-ink-secondary">Valor Total:</span>
          <span className="text-xl font-bold text-ink-primary">
            {formatCurrencyBRL(document.total_amount)}
          </span>
        </div>

        <div>
          <span className="block text-xs-safe font-semibold text-ink-secondary">
            Chave de Acesso / Código Verificador:
          </span>
          <span
            data-testid="fiscal-history-access-key"
            className="block break-all font-mono text-xs-safe font-bold text-ink-primary"
          >
            {document.access_key || 'Ainda não gerada'}
          </span>
        </div>

        {document.protocol_number && (
          <div>
            <span className="block text-xs-safe font-semibold text-ink-secondary">
              Protocolo:
            </span>
            <span className="font-mono text-xs-safe font-bold text-ink-primary">
              {document.protocol_number}
            </span>
          </div>
        )}

        {document.cancellation_reason && (
          <div className="rounded-lg border border-border-strong bg-surface-card p-2.5">
            <span className="block text-xs-safe font-bold text-ink-secondary">
              Motivo do cancelamento:
            </span>
            <span className="text-base text-ink-primary">
              {document.cancellation_reason}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-lg font-bold text-ink-primary">
          Histórico de Tentativas e Retornos
        </h3>

        {isLoadingDetails ? (
          <div aria-busy="true">
            <SkeletonCard />
          </div>
        ) : attempts.length === 0 ? (
          <p className="text-base text-ink-secondary py-2">
            Nenhuma tentativa registrada para este documento.
          </p>
        ) : (
          <div data-testid="fiscal-history-attempts-list" className="space-y-2.5">
            {attempts.map((att) => {
              const st = ATTEMPT_STATUS_LABELS[att.status] || ATTEMPT_STATUS_LABELS.ERROR;
              return (
                <div
                  key={att.id}
                  data-testid="fiscal-history-attempt-item"
                  className="rounded-xl border border-border bg-surface-bg p-3 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-bold text-ink-primary">
                      #{att.attempt_number} •{' '}
                      {OPERATION_LABELS[att.operation] || att.operation}
                    </span>
                    <span
                      className={`rounded-lg border px-2.5 py-0.5 text-xs-safe font-bold ${st.className}`}
                    >
                      {st.label}
                    </span>
                  </div>

                  <p className="text-xs-safe font-medium text-ink-secondary">
                    {formatDateTimeBR(att.created_at)} • Provedor: {att.provider_name}
                    {att.provider_code ? ` • Cód: ${att.provider_code}` : ''}
                  </p>

                  {att.provider_message && (
                    <p className="text-base font-medium text-ink-primary">
                      {att.provider_message}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-1">
        <Button
          type="button"
          variant="secondary"
          fullWidth
          data-testid="fiscal-history-close-button"
          onClick={onClose}
        >
          Fechar Histórico
        </Button>
      </div>
    </BottomSheetModal>
  );
};
