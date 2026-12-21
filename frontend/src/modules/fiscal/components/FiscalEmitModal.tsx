import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, apiClient } from '../../../api/client';
import {
  AlertBanner,
  BottomSheetModal,
  Button,
  TextField,
} from '../../../design-system';
import { formatCurrencyBRL, triggerHapticFeedback } from '../../../utils/format';
import { fiscalApi, triggerBlobDownload } from '../api';
import type {
  FiscalDocumentDetailResponse,
  FiscalDocumentResponse,
  FiscalDocumentType,
  FiscalEnvironment,
  FiscalIeIndicator,
  FiscalUnitConfigResponse,
} from '../types';
import { DOC_TYPE_LABELS } from '../types';

export interface WorkOrderForFiscal {
  id: string;
  unit_id: string;
  number: number;
  status: string;
  client_id?: string;
  client_name: string;
  client_cpf_cnpj?: string | null;
  vehicle_plate: string;
  subtotal_services: string;
  subtotal_products: string;
  discount: string;
  total_amount: string;
  items: {
    id: string;
    item_type: 'SERVICE' | 'PRODUCT';
    product_id?: string | null;
    service_code?: string | null;
    name: string;
    quantity: number;
    unit_price: string;
    total_price: string;
  }[];
}

export interface FiscalEmitModalProps {
  isOpen: boolean;
  workOrder: WorkOrderForFiscal;
  existingDocs: FiscalDocumentResponse[];
  unitConfig: FiscalUnitConfigResponse | null;
  environment: FiscalEnvironment;
  onClose: () => void;
  onSuccess: (doc: FiscalDocumentDetailResponse) => void;
}

export const FiscalEmitModal: React.FC<FiscalEmitModalProps> = ({
  isOpen,
  workOrder,
  existingDocs,
  unitConfig,
  environment,
  onClose,
  onSuccess,
}) => {
  const navigate = useNavigate();

  const serviceItems = useMemo(
    () => workOrder.items.filter((it) => it.item_type === 'SERVICE'),
    [workOrder.items]
  );
  const productItems = useMemo(
    () => workOrder.items.filter((it) => it.item_type === 'PRODUCT'),
    [workOrder.items]
  );
  const hasBothTypes = serviceItems.length > 0 && productItems.length > 0;

  const activeDocByType = useMemo(() => {
    const map: Partial<Record<FiscalDocumentType, FiscalDocumentResponse>> = {};
    for (const doc of existingDocs) {
      if (doc.status !== 'CANCELED') {
        map[doc.doc_type] = doc;
      }
    }
    return map;
  }, [existingDocs]);

  const [selectedType, setSelectedType] = useState<FiscalDocumentType | null>(null);
  const [serviceCodeOverride, setServiceCodeOverride] = useState('');
  const [showRecipientFields, setShowRecipientFields] = useState(false);

  // Destinatário
  const [recCpfCnpj, setRecCpfCnpj] = useState('');
  const [recIeIndicator, setRecIeIndicator] = useState<FiscalIeIndicator>('9');
  const [recCep, setRecCep] = useState('');
  const [recStreet, setRecStreet] = useState('');
  const [recNumber, setRecNumber] = useState('');
  const [recNeighborhood, setRecNeighborhood] = useState('');
  const [recCity, setRecCity] = useState('');
  const [recState, setRecState] = useState('');
  const [recIbge, setRecIbge] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [validationAlert, setValidationAlert] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [emittedDoc, setEmittedDoc] = useState<FiscalDocumentDetailResponse | null>(null);
  const [idemKey, setIdemKey] = useState<string>('');

  const isTypeAvailable = useCallback(
    (docType: FiscalDocumentType): { ok: boolean; reason?: string } => {
      const active = activeDocByType[docType];
      if (active) {
        if (active.status === 'AUTHORIZED') {
          return {
            ok: false,
            reason: `✓ Já emitida (#${String(active.number || 0).padStart(4, '0')})`,
          };
        }
        if (active.status === 'PROCESSING' || active.status === 'PENDING') {
          return { ok: false, reason: '⏳ Em processamento' };
        }
        return { ok: false, reason: '× Já registrada (reenvie em Notas Fiscais)' };
      }

      if (docType === 'NFSE') {
        if (serviceItems.length === 0) return { ok: false, reason: 'Sem serviços na OS' };
        if (unitConfig && !unitConfig.nfse_enabled) {
          return { ok: false, reason: 'NFS-e desligada na config' };
        }
        return { ok: true };
      }

      if (productItems.length === 0) return { ok: false, reason: 'Sem peças/pneus na OS' };
      if (docType === 'NFCE' && unitConfig && !unitConfig.nfce_enabled) {
        return { ok: false, reason: 'NFC-e desligada na config' };
      }
      if (docType === 'NFE' && unitConfig && !unitConfig.nfe_enabled) {
        return { ok: false, reason: 'NF-e desligada na config' };
      }
      return { ok: true };
    },
    [activeDocByType, productItems.length, serviceItems.length, unitConfig]
  );

  const isTypeAvailableRef = useRef(isTypeAvailable);
  isTypeAvailableRef.current = isTypeAvailable;

  useEffect(() => {
    if (!isOpen) return;
    setEmittedDoc(null);
    setValidationAlert(null);
    setErrorBanner(null);
    setServiceCodeOverride('');
    setRecCpfCnpj(workOrder.client_cpf_cnpj || '');
    setRecIeIndicator('9');
    setRecCep('');
    setRecStreet('');
    setRecNumber('');
    setRecNeighborhood('');
    setRecCity('');
    setRecState('');
    setRecIbge('');
    setShowRecipientFields(false);
    setIdemKey(`${workOrder.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

    const candidates: FiscalDocumentType[] = ['NFSE', 'NFCE', 'NFE'];
    const firstValid = candidates.find((t) => isTypeAvailableRef.current(t).ok) || null;
    setSelectedType(firstValid);

    if (!workOrder.client_cpf_cnpj && workOrder.client_id) {
      let active = true;
      void apiClient
        .getClient(workOrder.client_id)
        .then((cli) => {
          if (active && cli?.cpf_cnpj) {
            setRecCpfCnpj(cli.cpf_cnpj);
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }
  }, [isOpen, workOrder.id, workOrder.client_id, workOrder.client_cpf_cnpj]);

  // Polling não-bloqueante quando a nota recém-enviada está em PROCESSING
  useEffect(() => {
    if (!isOpen || !emittedDoc) return;
    if (emittedDoc.status !== 'PROCESSING' && emittedDoc.status !== 'PENDING') return;

    const timer = setInterval(() => {
      void (async () => {
        try {
          const updated = await fiscalApi.refreshStatus(workOrder.unit_id, emittedDoc.id);
          setEmittedDoc(updated);
          if (updated.status === 'AUTHORIZED') {
            onSuccess(updated);
          }
        } catch {
          // Mantém estado atual sem travar a tela
        }
      })();
    }, 2000);

    return () => clearInterval(timer);
  }, [isOpen, emittedDoc, workOrder.unit_id, onSuccess]);

  if (!isOpen) return null;

  const handleSelectType = (docType: FiscalDocumentType) => {
    if (!isTypeAvailable(docType).ok) return;
    setSelectedType(docType);
    setValidationAlert(null);
    setErrorBanner(null);
    setIdemKey(`${workOrder.id}-${docType}-${Date.now()}`);
    if (docType === 'NFE') {
      setShowRecipientFields(true);
    }
  };

  const handleEmit = async () => {
    if (!selectedType || isSubmitting) return;
    setValidationAlert(null);
    setErrorBanner(null);

    const cleanCpfCnpj = recCpfCnpj.replace(/\D/g, '');
    if (selectedType === 'NFE') {
      if (
        (cleanCpfCnpj.length !== 11 && cleanCpfCnpj.length !== 14) ||
        recCep.replace(/\D/g, '').length !== 8 ||
        !recStreet.trim() ||
        !recNumber.trim() ||
        !recNeighborhood.trim() ||
        !recCity.trim() ||
        recState.trim().length !== 2 ||
        recIbge.replace(/\D/g, '').length !== 7
      ) {
        setValidationAlert(
          'Para emitir NF-e, preencha o CPF/CNPJ e o endereço completo do cliente acima (ou escolha NFC-e para cupom simples).'
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const hasRecipientInput =
        Boolean(cleanCpfCnpj) ||
        Boolean(recCep.trim()) ||
        Boolean(recStreet.trim());

      const result = await fiscalApi.emitForWorkOrder(
        workOrder.unit_id,
        workOrder.id,
        {
          doc_type: selectedType,
          service_code_override: serviceCodeOverride.trim() || null,
          recipient_override: hasRecipientInput
            ? {
                full_name: workOrder.client_name,
                cpf_cnpj: cleanCpfCnpj || null,
                ie_indicator: recIeIndicator,
                cep: recCep.replace(/\D/g, '') || null,
                street: recStreet.trim() || null,
                number: recNumber.trim() || null,
                neighborhood: recNeighborhood.trim() || null,
                city: recCity.trim() || null,
                city_ibge_code: recIbge.replace(/\D/g, '') || null,
                state: recState.trim().toUpperCase() || null,
              }
            : null,
        },
        idemKey
      );

      setEmittedDoc(result);
      triggerHapticFeedback(40);
      if (result.status === 'REJECTED' || result.status === 'ERROR') {
        setErrorBanner(
          result.last_error_message ||
            'A nota foi rejeitada pelo provedor. A OS, o estoque e o caixa não foram alterados.'
        );
      } else {
        onSuccess(result);
      }
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível enviar a nota fiscal agora. A OS, o estoque e o caixa não foram alterados.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRefreshInModal = async () => {
    if (!emittedDoc || isRefreshing) return;
    setIsRefreshing(true);
    try {
      const updated = await fiscalApi.refreshStatus(workOrder.unit_id, emittedDoc.id);
      setEmittedDoc(updated);
      if (updated.status === 'AUTHORIZED') {
        triggerHapticFeedback(40);
        onSuccess(updated);
      } else if (updated.status === 'REJECTED' || updated.status === 'ERROR') {
        setErrorBanner(updated.last_error_message || 'Nota rejeitada pelo provedor.');
      }
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível consultar a atualização agora.'
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDownload = async (kind: 'pdf' | 'xml') => {
    if (!emittedDoc) return;
    try {
      const { blob, filename } = await fiscalApi.downloadDocumentFile(
        workOrder.unit_id,
        emittedDoc.id,
        kind
      );
      triggerBlobDownload(blob, filename);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError
          ? err.message
          : `Não foi possível baixar o arquivo ${kind.toUpperCase()}.`
      );
    }
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="fiscal-emit-modal-title"
      preventBackdropClose={isSubmitting}
      testId="fiscal-emit-modal"
      className="max-h-[92vh] max-h-[92dvh] supports-[height:100dvh]:max-h-[92dvh] overflow-y-auto space-y-4"
    >
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 id="fiscal-emit-modal-title" className="text-xl font-bold text-ink-primary">
            Emitir Nota — OS #{String(workOrder.number).padStart(4, '0')}
          </h2>
          <p className="text-xs-safe font-medium text-ink-secondary">
            {workOrder.client_name} • Placa {workOrder.vehicle_plate}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Fechar janela de emissão"
          className="min-h-[48px] min-w-[48px] shrink-0 rounded-xl text-xl font-bold text-ink-secondary hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
        >
          ✕
        </button>
      </div>

      {/* Faixa de Ambiente */}
      <div
        className={`rounded-xl border p-3 text-base font-bold ${
          environment === 'PRODUCTION'
            ? 'border-status-info-border bg-status-info-bg text-status-info-text'
            : 'border-status-warning-border bg-status-warning-bg text-status-warning-text'
        }`}
      >
        {environment === 'PRODUCTION'
          ? 'Modo Produção — esta nota será enviada oficialmente.'
          : 'Modo Testes (Homologação) — esta nota não tem valor fiscal real.'}
      </div>

      {/* Pós-emissão */}
      {emittedDoc ? (
        <div className="space-y-4">
          {emittedDoc.status === 'AUTHORIZED' && (
            <div
              data-testid="fiscal-emit-result-banner"
              className="rounded-xl border border-status-success-border bg-status-success-bg p-4 space-y-3 text-status-success-text"
            >
              <p className="text-lg font-extrabold">
                ✓ Nota Fiscal {DOC_TYPE_LABELS[emittedDoc.doc_type]?.short} #
                {String(emittedDoc.number || 0).padStart(4, '0')} autorizada com sucesso!
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="default"
                    data-testid="fiscal-emit-result-pdf-button"
                    onClick={() => void handleDownload('pdf')}
                  >
                    Baixar PDF
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="default"
                    data-testid="fiscal-emit-result-xml-button"
                    onClick={() => void handleDownload('xml')}
                  >
                    Baixar XML
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="default"
                  fullWidth
                  data-testid="fiscal-emit-result-go-list-button"
                  onClick={() => {
                    onClose();
                    navigate('/notas-fiscais');
                  }}
                >
                  Ver em Notas Fiscais
                </Button>
              </div>
            )}

            {(emittedDoc.status === 'PROCESSING' || emittedDoc.status === 'PENDING') && (
              <div
                data-testid="fiscal-emit-processing-banner"
                className="rounded-xl border border-status-info-border bg-status-info-bg p-4 space-y-3 text-status-info-text"
              >
                <p className="text-base font-bold">
                  ⏳ Nota enviada e sendo processada em segundo plano pela Prefeitura/SEFAZ. Você
                  pode fechar esta janela e continuar trabalhando normalmente.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="default"
                  fullWidth
                  isLoading={isRefreshing}
                  loadingText="Consultando..."
                  data-testid="fiscal-emit-refresh-status-button"
                  onClick={() => void handleRefreshInModal()}
                >
                  Atualizar Status Agora
                </Button>
              </div>
            )}

            {(emittedDoc.status === 'REJECTED' || emittedDoc.status === 'ERROR') && (
              <div data-testid="fiscal-emit-error-banner">
                <AlertBanner
                  variant="danger"
                  message={`× ${
                    emittedDoc.last_error_message ||
                    'Nota rejeitada pelo provedor.'
                  } A OS, o estoque e o caixa NÃO foram alterados. Você pode corrigir o dado e reenviar na tela de Notas Fiscais.`}
                />
              </div>
            )}

            <div className="flex flex-col gap-3">
              <Button
                type="button"
                variant="secondary"
                fullWidth
                data-testid="fiscal-emit-cancel-button"
                onClick={onClose}
              >
                Fechar e Continuar
              </Button>
            </div>
          </div>
        ) : (
          <>
            {hasBothTypes && (
              <AlertBanner
                variant="info"
                testId="fiscal-emit-mixed-alert"
                message="Esta OS tem serviços e peças. Serviços saem na NFS-e e peças saem na NFC-e ou NF-e. Escolha qual nota emitir agora."
              />
            )}

            {/* Separação clara de Serviços vs Produtos */}
            <div
              data-testid="fiscal-emit-services-group"
              className="rounded-xl border border-border bg-surface-bg p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-ink-primary">
                  Serviços / Mão de Obra (NFS-e)
                </h3>
                <span className="text-base font-bold text-ink-primary">
                  {formatCurrencyBRL(workOrder.subtotal_services)}
                </span>
              </div>
              {serviceItems.length === 0 ? (
                <p className="text-xs-safe font-medium text-ink-secondary">
                  Nenhum serviço lançado nesta OS.
                </p>
              ) : (
                <ul className="space-y-1 text-xs-safe text-ink-secondary">
                  {serviceItems.map((it) => (
                    <li key={it.id} className="flex justify-between gap-2">
                      <span>
                        {it.quantity}x {it.name}
                        {it.service_code ? ` [Cód: ${it.service_code}]` : ''}
                      </span>
                      <span className="font-bold text-ink-primary">
                        {formatCurrencyBRL(it.total_price)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div
              data-testid="fiscal-emit-products-group"
              className="rounded-xl border border-border bg-surface-bg p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-ink-primary">
                  Produtos / Peças / Pneus (NFC-e / NF-e)
                </h3>
                <span className="text-base font-bold text-ink-primary">
                  {formatCurrencyBRL(workOrder.subtotal_products)}
                </span>
              </div>
              {productItems.length === 0 ? (
                <p className="text-xs-safe font-medium text-ink-secondary">
                  Nenhuma peça ou pneu lançado nesta OS.
                </p>
              ) : (
                <ul className="space-y-1 text-xs-safe text-ink-secondary">
                  {productItems.map((it) => (
                    <li key={it.id} className="flex justify-between gap-2">
                      <span>
                        {it.quantity}x {it.name}
                      </span>
                      <span className="font-bold text-ink-primary">
                        {formatCurrencyBRL(it.total_price)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Escolha do Tipo de Nota */}
            <div className="space-y-2">
              <span className="block text-lg font-bold text-ink-primary">
                Qual tipo de nota deseja emitir?
              </span>
              <div className="space-y-2.5">
                {(['NFSE', 'NFCE', 'NFE'] as FiscalDocumentType[]).map((docType) => {
                  const def = DOC_TYPE_LABELS[docType];
                  const avail = isTypeAvailable(docType);
                  const isSelected = selectedType === docType;

                  return (
                    <button
                      key={docType}
                      type="button"
                      aria-pressed={isSelected}
                      disabled={!avail.ok || isSubmitting}
                      data-testid={`fiscal-emit-type-${docType}`}
                      onClick={() => handleSelectType(docType)}
                      className={`min-h-[64px] w-full rounded-xl border p-3 text-left transition-tactile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                        !avail.ok
                          ? 'cursor-not-allowed border-border bg-surface-muted text-ink-disabled'
                          : isSelected
                          ? 'border-brand-primary bg-brand-light text-brand-primary'
                          : 'border-border-strong bg-surface-card text-ink-primary'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-extrabold">
                          {def.icon} {def.title} {isSelected ? '✓' : ''}
                        </span>
                      </div>
                      <span className="block text-xs-safe font-medium">
                        {def.subtitle}
                      </span>
                      {!avail.ok && avail.reason && (
                        <span
                          data-testid={`fiscal-emit-type-status-${docType}`}
                          className="mt-1 inline-block text-xs-safe font-bold text-ink-secondary"
                        >
                          {avail.reason}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedType === 'NFSE' && (
              <TextField
                label="Código de Serviço para esta NFS-e"
                optionalLabel="opcional se já houver padrão"
                placeholder="Ex.: 14.01"
                value={serviceCodeOverride}
                onChange={(e) => setServiceCodeOverride(e.target.value)}
                data-testid="fiscal-emit-service-code-input"
              />
            )}

            {/* Dados do Destinatário */}
            {selectedType && selectedType !== 'NFE' && !showRecipientFields && (
              <Button
                type="button"
                variant="secondary"
                size="default"
                fullWidth
                onClick={() => setShowRecipientFields(true)}
              >
                Informar/corrigir CPF ou CNPJ na nota (opcional)
              </Button>
            )}

            {selectedType && (selectedType === 'NFE' || showRecipientFields) && (
              <div
                data-testid="fiscal-emit-recipient-section"
                className="rounded-xl border border-border-strong bg-surface-bg p-3.5 space-y-3"
              >
                <h3 className="text-lg font-bold text-ink-primary">
                  Dados do Destinatário na Nota
                </h3>

                <TextField
                  label={`CPF / CNPJ do cliente ${selectedType === 'NFE' ? '*' : ''}`}
                  inputMode="numeric"
                  placeholder="Somente números"
                  value={recCpfCnpj}
                  onChange={(e) => setRecCpfCnpj(e.target.value)}
                  data-testid="fiscal-emit-recipient-cpfcnpj-input"
                />

                {selectedType === 'NFE' && (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="fiscal-emit-recipient-ie-indicator-select"
                        className="block text-lg font-semibold text-ink-primary"
                      >
                        Indicador de Inscrição Estadual *
                      </label>
                      <select
                        id="fiscal-emit-recipient-ie-indicator-select"
                        data-testid="fiscal-emit-recipient-ie-indicator-select"
                        value={recIeIndicator}
                        onChange={(e) =>
                          setRecIeIndicator(e.target.value as FiscalIeIndicator)
                        }
                        className="min-h-[56px] w-full rounded-xl border border-border bg-surface-card px-4 py-3 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                      >
                        <option value="9">Não contribuinte (Pessoa Física / padrão)</option>
                        <option value="1">Contribuinte ICMS</option>
                        <option value="2">Contribuinte Isento de IE</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <TextField
                        label="CEP *"
                        inputMode="numeric"
                        placeholder="01001000"
                        value={recCep}
                        onChange={(e) => setRecCep(e.target.value)}
                        data-testid="fiscal-emit-recipient-cep-input"
                      />
                      <TextField
                        label="Código IBGE *"
                        inputMode="numeric"
                        placeholder="3550308"
                        value={recIbge}
                        onChange={(e) => setRecIbge(e.target.value)}
                        data-testid="fiscal-emit-recipient-ibge-input"
                      />
                    </div>

                    <TextField
                      label="Logradouro *"
                      placeholder="Ex.: Av. Paulista"
                      value={recStreet}
                      onChange={(e) => setRecStreet(e.target.value)}
                      data-testid="fiscal-emit-recipient-street-input"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <TextField
                        label="Número *"
                        placeholder="1000"
                        value={recNumber}
                        onChange={(e) => setRecNumber(e.target.value)}
                        data-testid="fiscal-emit-recipient-number-input"
                      />
                      <TextField
                        label="Bairro *"
                        placeholder="Centro"
                        value={recNeighborhood}
                        onChange={(e) => setRecNeighborhood(e.target.value)}
                        data-testid="fiscal-emit-recipient-neighborhood-input"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <TextField
                          label="Cidade *"
                          placeholder="São Paulo"
                          value={recCity}
                          onChange={(e) => setRecCity(e.target.value)}
                          data-testid="fiscal-emit-recipient-city-input"
                        />
                      </div>
                      <TextField
                        label="UF *"
                        maxLength={2}
                        placeholder="SP"
                        value={recState}
                        onChange={(e) => setRecState(e.target.value.toUpperCase())}
                        data-testid="fiscal-emit-recipient-state-input"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {validationAlert && (
              <AlertBanner
                variant="warning"
                message={validationAlert}
                testId="fiscal-emit-validation-alert"
              />
            )}

            {errorBanner && (
              <AlertBanner
                variant="danger"
                message={errorBanner}
                testId="fiscal-emit-error-banner"
              />
            )}

            <div className="flex flex-col gap-3 pt-1">
              <Button
                type="button"
                variant="primary"
                fullWidth
                disabled={!selectedType}
                isLoading={isSubmitting}
                loadingText="Enviando para emissão..."
                data-testid="fiscal-emit-confirm-button"
                onClick={() => void handleEmit()}
              >
                Emitir Nota Agora
              </Button>
              <Button
                type="button"
                variant="secondary"
                fullWidth
                disabled={isSubmitting}
                data-testid="fiscal-emit-cancel-button"
                onClick={onClose}
              >
                Cancelar
              </Button>
            </div>
          </>
        )}
    </BottomSheetModal>
  );
};
