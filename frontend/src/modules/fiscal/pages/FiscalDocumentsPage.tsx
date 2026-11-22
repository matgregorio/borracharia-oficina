import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../../../api/client';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  Button,
  Card,
  SearchInput,
  SkeletonCard,
} from '../../../design-system';
import {
  formatCurrencyBRL,
  formatDateTimeBR,
  triggerHapticFeedback,
} from '../../../utils/format';
import { fiscalApi, triggerBlobDownload } from '../api';
import { FiscalCancelModal } from '../components/FiscalCancelModal';
import { FiscalHistoryModal } from '../components/FiscalHistoryModal';
import { FiscalStatusBadge } from '../components/FiscalStatusBadge';
import type {
  FiscalDocumentDetailResponse,
  FiscalDocumentResponse,
  FiscalDocumentStatus,
  FiscalDocumentType,
  FiscalEnvironment,
} from '../types';
import { DOC_TYPE_LABELS } from '../types';

type StatusFilter = 'ALL' | 'PROCESSING' | 'AUTHORIZED' | 'REJECTED' | 'CANCELED';
type TypeFilter = 'ALL' | FiscalDocumentType;

export const FiscalDocumentsPage: React.FC = () => {
  const { id: routeDocId } = useParams<{ id: string }>();
  const { user, showToast } = useAuth();
  const { activeUnit } = useUnit();
  const navigate = useNavigate();
  const isOwner = user?.role === 'OWNER';

  const [documents, setDocuments] = useState<FiscalDocumentResponse[]>([]);
  const [unitEnv, setUnitEnv] = useState<FiscalEnvironment>('HOMOLOGATION');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);

  // Cancel Modal
  const [docToCancel, setDocToCancel] = useState<FiscalDocumentResponse | null>(null);
  const [isCanceling, setIsCanceling] = useState(false);
  const [cancelApiError, setCancelApiError] = useState<string | null>(null);

  // History Modal
  const [historyDoc, setHistoryDoc] = useState<FiscalDocumentDetailResponse | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const loadDocuments = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const apiStatus: FiscalDocumentStatus | undefined =
        statusFilter === 'ALL' ? undefined : statusFilter;
      const apiType: FiscalDocumentType | undefined =
        typeFilter === 'ALL' ? undefined : typeFilter;

      const [docsRes, cfgRes] = await Promise.all([
        fiscalApi.listDocuments(activeUnit.id, {
          status: apiStatus,
          doc_type: apiType,
          q: search.trim() || undefined,
          page: 1,
          page_size: 50,
        }),
        isOwner
          ? fiscalApi.getConfig(activeUnit.id).catch(() => null)
          : Promise.resolve(null),
      ]);

      setDocuments(docsRes.items || []);
      if (cfgRes?.environment) {
        setUnitEnv(cfgRes.environment);
      } else if (docsRes.items?.[0]?.environment) {
        setUnitEnv(docsRes.items[0].environment);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar a lista de notas fiscais.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, isOwner, search, statusFilter, typeFilter]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const openHistoryModal = useCallback(
    async (docId: string, fallbackSummary?: FiscalDocumentResponse) => {
      if (!activeUnit) return;
      if (fallbackSummary) {
        setHistoryDoc({
          ...fallbackSummary,
          items_snapshot: [],
          recipient_snapshot: {},
          attempts: [],
        });
      }
      setIsHistoryOpen(true);
      setIsLoadingHistory(true);
      try {
        const detail = await fiscalApi.getDocument(activeUnit.id, docId);
        setHistoryDoc(detail);
      } catch (err) {
        setErrorMessage(
          err instanceof ApiError
            ? err.message
            : 'Não foi possível carregar o histórico da nota.'
        );
      } finally {
        setIsLoadingHistory(false);
      }
    },
    [activeUnit]
  );

  useEffect(() => {
    if (routeDocId && activeUnit) {
      void openHistoryModal(routeDocId);
    }
  }, [activeUnit, openHistoryModal, routeDocId]);

  const handleDownload = async (docId: string, kind: 'pdf' | 'xml') => {
    if (!activeUnit || busyDocId) return;
    setBusyDocId(docId);
    try {
      const { blob, filename } = await fiscalApi.downloadDocumentFile(
        activeUnit.id,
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
    } finally {
      setBusyDocId(null);
    }
  };

  const handleRefreshStatus = async (docId: string) => {
    if (!activeUnit || busyDocId) return;
    setBusyDocId(docId);
    setErrorMessage(null);
    try {
      const updated = await fiscalApi.refreshStatus(activeUnit.id, docId);
      setDocuments((prev) => prev.map((d) => (d.id === docId ? updated : d)));
      if (updated.status === 'AUTHORIZED') {
        triggerHapticFeedback(40);
        showToast('✓ Nota Fiscal autorizada com sucesso!');
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Falha ao consultar status da nota.'
      );
    } finally {
      setBusyDocId(null);
    }
  };

  const handleRetry = async (doc: FiscalDocumentResponse) => {
    if (!activeUnit || busyDocId) return;
    setBusyDocId(doc.id);
    setErrorMessage(null);
    try {
      const updated = await fiscalApi.retryDocument(activeUnit.id, doc.id, {
        doc_type: doc.doc_type,
      });
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
      triggerHapticFeedback(40);
      if (updated.status === 'AUTHORIZED') {
        showToast('✓ Nota Fiscal autorizada com sucesso!');
      } else if (updated.status === 'PROCESSING') {
        showToast('⏳ Nota reenviada para processamento em segundo plano.');
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Não foi possível reenviar a nota.'
      );
    } finally {
      setBusyDocId(null);
    }
  };

  const handleConfirmCancel = async (reason: string) => {
    if (!activeUnit || !docToCancel || isCanceling) return;
    setIsCanceling(true);
    setCancelApiError(null);
    try {
      const updated = await fiscalApi.cancelDocument(activeUnit.id, docToCancel.id, {
        reason,
      });
      setDocuments((prev) => prev.map((d) => (d.id === docToCancel.id ? updated : d)));
      setDocToCancel(null);
      triggerHapticFeedback(40);
      showToast('✓ Nota Fiscal cancelada.');
    } catch (err) {
      setCancelApiError(
        err instanceof ApiError ? err.message : 'Não foi possível cancelar a nota fiscal.'
      );
    } finally {
      setIsCanceling(false);
    }
  };

  return (
    <AppShell title="Notas Fiscais" backTo="/" showBottomNav={true}>
      <div className="space-y-4">
        {/* Banner de Ambiente + Atalho Config (OWNER) */}
        <div
          data-testid="fiscal-env-banner"
          className={`rounded-xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
            unitEnv === 'PRODUCTION'
              ? 'border-status-info-border bg-status-info-bg text-status-info-text'
              : 'border-status-warning-border bg-status-warning-bg text-status-warning-text'
          }`}
        >
          <span className="text-base font-bold">
            {unitEnv === 'PRODUCTION'
              ? '🏛️ Ambiente atual: Produção (Notas Fiscais oficiais)'
              : '🧪 Ambiente atual: Homologação (Testes — notas sem valor fiscal)'}
          </span>

          {isOwner && (
            <Button
              type="button"
              variant="secondary"
              size="default"
              data-testid="fiscal-settings-shortcut"
              onClick={() => navigate('/configuracoes/fiscal')}
            >
              ⚙️ Config. Fiscal
            </Button>
          )}
        </div>

        {/* Busca Rápida */}
        <SearchInput
          value={search}
          onChange={setSearch}
          onClear={() => setSearch('')}
          placeholder="Nº da nota, OS, placa ou cliente..."
          inputTestId="fiscal-search-input"
          clearTestId="fiscal-search-clear"
        />

        {/* Filtros de Status */}
        <div className="flex flex-wrap gap-3">
          {(
            [
              { key: 'ALL', label: 'Todas' },
              { key: 'PROCESSING', label: '⏳ Processando' },
              { key: 'AUTHORIZED', label: '✅ Autorizadas' },
              { key: 'REJECTED', label: '❌ Rejeitadas' },
              { key: 'CANCELED', label: '🚫 Canceladas' },
            ] as { key: StatusFilter; label: string }[]
          ).map((st) => {
            const active = statusFilter === st.key;
            return (
              <button
                key={st.key}
                type="button"
                aria-pressed={active}
                data-testid={`fiscal-filter-status-${st.key}`}
                onClick={() => setStatusFilter(st.key)}
                className={`min-h-[48px] rounded-xl border-2 px-3.5 py-2 text-xs-safe font-bold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 touch-manipulation ${
                  active
                    ? 'border-brand-primary bg-brand-light text-brand-primary'
                    : 'border-border-strong bg-surface-card text-ink-primary'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>

        {/* Filtros de Tipo */}
        <div className="flex flex-wrap gap-3">
          {(
            [
              { key: 'ALL', label: 'Todos os tipos' },
              { key: 'NFSE', label: 'NFS-e' },
              { key: 'NFCE', label: 'NFC-e' },
              { key: 'NFE', label: 'NF-e' },
            ] as { key: TypeFilter; label: string }[]
          ).map((tp) => {
            const active = typeFilter === tp.key;
            return (
              <button
                key={tp.key}
                type="button"
                aria-pressed={active}
                data-testid={`fiscal-filter-type-${tp.key}`}
                onClick={() => setTypeFilter(tp.key)}
                className={`min-h-[48px] rounded-xl border-2 px-3.5 py-2 text-xs-safe font-bold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 touch-manipulation ${
                  active
                    ? 'border-brand-primary bg-brand-light text-brand-primary'
                    : 'border-border-strong bg-surface-card text-ink-primary'
                }`}
              >
                {tp.label}
              </button>
            );
          })}
        </div>

        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Lista de Cartões */}
        <div data-testid="fiscal-invoices-list" className="space-y-3">
          {isLoading ? (
            <div
              className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4"
              aria-busy="true"
            >
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : documents.length === 0 ? (
            <Card
              data-testid="fiscal-empty-state"
              className="p-6 text-center space-y-3 border-2 border-dashed border-border"
            >
              <span className="text-4xl block" aria-hidden="true">
                🏛️
              </span>
              <h3 className="text-xl font-bold text-ink-primary">
                Nenhuma nota fiscal emitida nesta unidade ainda
              </h3>
              <p className="text-base text-ink-secondary">
                Para emitir uma nota, abra uma Ordem de Serviço e toque no botão &apos;Emitir
                Nota&apos;.
              </p>
              <Button
                type="button"
                variant="primary"
                fullWidth
                onClick={() => navigate('/ordens-servico')}
              >
                Ir para Ordens de Serviço
              </Button>
            </Card>
          ) : (
            <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
              {documents.map((doc) => {
                const typeLabel = DOC_TYPE_LABELS[doc.doc_type]?.short || doc.doc_type;
                const isBusy = busyDocId === doc.id;
                const isRejectedOrError = doc.status === 'REJECTED' || doc.status === 'ERROR';
                const isProcessing = doc.status === 'PROCESSING' || doc.status === 'PENDING';

                return (
                  <Card
                    key={doc.id}
                    data-testid="fiscal-invoice-card"
                    data-fiscal-id={doc.id}
                    className="p-4 space-y-3 border-2 border-border-strong"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-2.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            data-testid="fiscal-card-type"
                            className="text-lg font-black text-ink-primary"
                          >
                            {typeLabel}
                          </span>
                          <span
                            data-testid="fiscal-card-number"
                            className="text-lg font-bold text-ink-secondary"
                          >
                            {doc.number
                              ? `Nº ${String(doc.number).padStart(6, '0')} (Série ${doc.series})`
                              : 'Aguardando número'}
                          </span>
                        </div>
                        {doc.environment === 'HOMOLOGATION' && (
                          <span
                            data-testid="fiscal-card-env"
                            className="mt-1 inline-block rounded-lg border border-status-warning-border bg-status-warning-bg px-2.5 py-0.5 text-xs-safe font-bold text-status-warning-text"
                          >
                            🧪 Homologação
                          </span>
                        )}
                      </div>

                      <FiscalStatusBadge status={doc.status} testId="fiscal-card-status" />
                    </div>

                    <div className="space-y-1 text-base">
                      <p className="font-bold text-ink-primary">
                        👤 {doc.client_name || 'Consumidor Final'}
                      </p>
                      <p className="text-xs-safe font-medium text-ink-secondary">
                        🛠️ OS #{String(doc.work_order_number || 0).padStart(4, '0')}
                        {doc.vehicle_plate ? ` • Placa: ${doc.vehicle_plate}` : ''}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-xs-safe font-medium text-ink-secondary">
                          📅 {formatDateTimeBR(doc.created_at)}
                        </span>
                        <span
                          data-testid="fiscal-card-amount"
                          className="text-xl font-black text-ink-primary"
                        >
                          {formatCurrencyBRL(doc.total_amount)}
                        </span>
                      </div>
                    </div>

                    {isRejectedOrError && doc.last_error_message && (
                      <div
                        role="alert"
                        data-testid="fiscal-card-error"
                        className="rounded-xl border-2 border-status-danger-border bg-status-danger-bg p-3 text-base font-semibold text-status-danger-text"
                      >
                        {doc.last_error_message}
                      </div>
                    )}

                    {isProcessing && (
                      <p className="text-xs-safe font-semibold text-status-info-text">
                        Aguardando resposta do provedor fiscal...
                      </p>
                    )}

                    {doc.status === 'CANCELED' && doc.cancellation_reason && (
                      <p className="text-xs-safe font-medium text-ink-secondary">
                        Motivo: {doc.cancellation_reason}
                      </p>
                    )}

                    {/* Botões de Ação (>= 48px, gap-3) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {doc.status === 'AUTHORIZED' && doc.has_pdf && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="default"
                          disabled={isBusy}
                          data-testid="fiscal-download-pdf-button"
                          onClick={() => void handleDownload(doc.id, 'pdf')}
                        >
                          📄 Baixar PDF
                        </Button>
                      )}

                      {(doc.status === 'AUTHORIZED' || doc.status === 'CANCELED') &&
                        doc.has_xml && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="default"
                            disabled={isBusy}
                            data-testid="fiscal-download-xml-button"
                            onClick={() => void handleDownload(doc.id, 'xml')}
                          >
                            📋 Baixar XML
                          </Button>
                        )}

                      {isProcessing && (
                        <Button
                          type="button"
                          variant="primary"
                          size="default"
                          isLoading={isBusy}
                          loadingText="Consultando..."
                          data-testid="fiscal-refresh-status-button"
                          onClick={() => void handleRefreshStatus(doc.id)}
                        >
                          🔄 Atualizar Status
                        </Button>
                      )}

                      {isRejectedOrError && (
                        <Button
                          type="button"
                          variant="primary"
                          size="default"
                          isLoading={isBusy}
                          loadingText="Reenviando..."
                          data-testid="fiscal-retry-button"
                          onClick={() => void handleRetry(doc)}
                        >
                          🔄 Reenviar Nota
                        </Button>
                      )}

                      {doc.status === 'AUTHORIZED' && isOwner && (
                        <Button
                          type="button"
                          variant="danger"
                          size="default"
                          disabled={isBusy}
                          data-testid="fiscal-cancel-button"
                          onClick={() => {
                            setCancelApiError(null);
                            setDocToCancel(doc);
                          }}
                        >
                          🚫 Cancelar Nota
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="secondary"
                        size="default"
                        data-testid="fiscal-history-button"
                        onClick={() => void openHistoryModal(doc.id, doc)}
                      >
                        📜 Histórico
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <FiscalCancelModal
        document={docToCancel}
        isOpen={Boolean(docToCancel)}
        isLoading={isCanceling}
        apiError={cancelApiError}
        onConfirm={(reason) => void handleConfirmCancel(reason)}
        onClose={() => {
          setDocToCancel(null);
          setCancelApiError(null);
        }}
      />

      <FiscalHistoryModal
        document={historyDoc}
        isOpen={isHistoryOpen}
        isLoadingDetails={isLoadingHistory}
        onClose={() => {
          setIsHistoryOpen(false);
          if (routeDocId) {
            navigate('/notas-fiscais');
          }
        }}
      />
    </AppShell>
  );
};
