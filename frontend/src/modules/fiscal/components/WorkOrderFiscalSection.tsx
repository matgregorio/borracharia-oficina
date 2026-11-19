import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../api/client';
import { useAuth } from '../../../core/auth/AuthContext';
import { AlertBanner, Button, Card } from '../../../design-system';
import { formatCurrencyBRL } from '../../../utils/format';
import { fiscalApi, triggerBlobDownload } from '../api';
import type {
  FiscalDocumentDetailResponse,
  FiscalDocumentResponse,
  FiscalEnvironment,
  FiscalUnitConfigResponse,
} from '../types';
import { DOC_TYPE_LABELS } from '../types';
import { FiscalEmitModal, type WorkOrderForFiscal } from './FiscalEmitModal';
import { FiscalStatusBadge } from './FiscalStatusBadge';

export interface WorkOrderFiscalSectionProps {
  workOrder: WorkOrderForFiscal;
}

export const WorkOrderFiscalSection: React.FC<WorkOrderFiscalSectionProps> = ({
  workOrder,
}) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isOwner = user?.role === 'OWNER';

  const [docs, setDocs] = useState<FiscalDocumentResponse[]>([]);
  const [unitConfig, setUnitConfig] = useState<FiscalUnitConfigResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEmitModalOpen, setIsEmitModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [docsRes, cfgRes] = await Promise.all([
        fiscalApi.listDocuments(workOrder.unit_id, {
          work_order_id: workOrder.id,
          page_size: 20,
        }),
        isOwner
          ? fiscalApi.getConfig(workOrder.unit_id).catch(() => null)
          : Promise.resolve(null),
      ]);
      setDocs(docsRes.items || []);
      setUnitConfig(cfgRes);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setDocs([]);
      } else {
        setErrorMessage(
          err instanceof ApiError
            ? err.message
            : 'Não foi possível carregar as notas desta OS.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [isOwner, workOrder.id, workOrder.unit_id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleEmitSuccess = (_doc: FiscalDocumentDetailResponse) => {
    void loadData();
  };

  const handleDownload = async (docId: string, kind: 'pdf' | 'xml') => {
    try {
      const { blob, filename } = await fiscalApi.downloadDocumentFile(
        workOrder.unit_id,
        docId,
        kind
      );
      triggerBlobDownload(blob, filename);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : `Não foi possível baixar o ${kind.toUpperCase()}.`
      );
    }
  };

  const isIneligibleStatus =
    workOrder.status === 'DRAFT' || workOrder.status === 'CANCELED';
  const hasNoItems = workOrder.items.length === 0;
  const canEmit = !isIneligibleStatus && !hasNoItems;

  const environment: FiscalEnvironment =
    unitConfig?.environment || docs[0]?.environment || 'HOMOLOGATION';

  return (
    <Card data-testid="work-order-fiscal-section" className="p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-ink-primary">
          🏛️ Nota Fiscal desta OS
        </h2>
        <span
          className={`rounded-lg border px-2.5 py-1 text-xs-safe font-bold ${
            environment === 'PRODUCTION'
              ? 'border-status-info-border bg-status-info-bg text-status-info-text'
              : 'border-status-warning-border bg-status-warning-bg text-status-warning-text'
          }`}
        >
          {environment === 'PRODUCTION' ? '🏛️ Produção' : '🧪 Homologação'}
        </span>
      </div>

      {errorMessage && (
        <AlertBanner
          variant="danger"
          message={errorMessage}
          onClose={() => setErrorMessage(null)}
        />
      )}

      {isLoading ? (
        <p className="text-base font-medium text-ink-secondary">
          Carregando notas fiscais...
        </p>
      ) : docs.length > 0 ? (
        <div data-testid="work-order-fiscal-list" className="space-y-2.5">
          <span className="block text-xs-safe font-bold uppercase text-ink-secondary">
            Notas já emitidas desta OS:
          </span>
          {docs.map((doc) => {
            const typeShort = DOC_TYPE_LABELS[doc.doc_type]?.short || doc.doc_type;
            return (
              <div
                key={doc.id}
                data-testid="work-order-fiscal-doc-card"
                data-fiscal-id={doc.id}
                className="rounded-xl border-2 border-border bg-surface-bg p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-base font-extrabold text-ink-primary">
                      {typeShort}{' '}
                      {doc.number
                        ? `#${String(doc.number).padStart(4, '0')}`
                        : 'S/N'}
                    </span>
                    <span className="ml-2 text-xs-safe font-bold text-ink-secondary">
                      • {formatCurrencyBRL(doc.total_amount)}
                    </span>
                  </div>
                  <FiscalStatusBadge status={doc.status} />
                </div>

                <div className="flex flex-wrap gap-3">
                  {doc.has_pdf && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="default"
                      onClick={() => void handleDownload(doc.id, 'pdf')}
                    >
                      📄 PDF
                    </Button>
                  )}
                  {doc.has_xml && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="default"
                      onClick={() => void handleDownload(doc.id, 'xml')}
                    >
                      📋 XML
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    size="default"
                    onClick={() => navigate(`/notas-fiscais/${doc.id}`)}
                  >
                    🔍 Ver
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-base text-ink-secondary">
          Nenhuma nota fiscal emitida para esta OS ainda.
        </p>
      )}

      {isIneligibleStatus && (
        <p className="text-xs-safe font-semibold text-ink-secondary">
          OS em rascunho ou cancelada não pode gerar nota fiscal.
        </p>
      )}
      {!isIneligibleStatus && hasNoItems && (
        <p className="text-xs-safe font-semibold text-ink-secondary">
          Adicione pelo menos um serviço ou peça antes de emitir a nota.
        </p>
      )}

      <Button
        type="button"
        variant="primary"
        fullWidth
        disabled={!canEmit}
        data-testid="work-order-emit-fiscal-button"
        onClick={() => setIsEmitModalOpen(true)}
      >
        🏛️ Emitir Nota
      </Button>

      <FiscalEmitModal
        isOpen={isEmitModalOpen}
        workOrder={workOrder}
        existingDocs={docs}
        unitConfig={unitConfig}
        environment={environment}
        onClose={() => setIsEmitModalOpen(false)}
        onSuccess={handleEmitSuccess}
      />
    </Card>
  );
};
