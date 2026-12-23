import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type { QuoteResponse } from '../../../api/schema';
import { AppShell } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmModal,
  SkeletonCard,
} from '../../../design-system';
import {
  formatCurrencyBRL,
  formatDateBR,
  triggerHapticFeedback,
} from '../../../utils/format';
import { WhatsAppModal } from '../../work_orders/components/WhatsAppModal';
import { QUOTE_STATUS_DEFINITIONS } from './QuotesListPage';

export const QuoteDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Conversão de orçamento em OS
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
  const [isConverting, setIsConverting] = useState(false);

  // WhatsApp modal
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [whatsAppText, setWhatsAppText] = useState('');

  const loadQuote = useCallback(async () => {
    if (!activeUnit || !id) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await apiClient.getQuote(activeUnit.id, id);
      setQuote(res);
    } catch (err) {
      setLoadError(
        err instanceof ApiError ? err.message : 'Não foi possível carregar o orçamento.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, id]);

  useEffect(() => {
    void loadQuote();
  }, [loadQuote]);

  const handleConvertToWorkOrder = async () => {
    if (!activeUnit || !id) return;
    setIsConverting(true);
    setActionError(null);
    try {
      const createdWo = await apiClient.convertQuoteToWorkOrder(activeUnit.id, id);
      triggerHapticFeedback(40);
      setIsConvertModalOpen(false);
      navigate(`/ordens-servico/${createdWo.id}`, { replace: true });
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Não foi possível converter o orçamento em OS.'
      );
      setIsConvertModalOpen(false);
    } finally {
      setIsConverting(false);
    }
  };

  const handleOpenWhatsApp = () => {
    if (!quote) return;
    const unitName = activeUnit?.name || 'Borracharia';
    const itemsList = quote.items
      .map((it) => `• ${it.quantity}x ${it.name}: ${formatCurrencyBRL(it.total_price)}`)
      .join('\n');

    const msg = `Olá, ${quote.client_name}! Aqui é da ${unitName}.\nPreparamos o orçamento para o seu veículo ${quote.vehicle_plate}:\n\n*Orçamento #ORC-${String(quote.number).padStart(4, '0')}*\n${itemsList}\n\n*Valor Total: ${formatCurrencyBRL(quote.total_amount)}*${quote.valid_until ? `\nVálido até: ${formatDateBR(quote.valid_until)}` : ''}\n\nPodemos aprovar para iniciar o serviço? Basta nos responder por aqui!`;

    setWhatsAppText(msg);
    setIsWhatsAppOpen(true);
  };

  if (isLoading) {
    return (
      <AppShell title="Orçamento" backTo="/orcamentos" showBottomNav={false}>
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </AppShell>
    );
  }

  if (!quote || loadError) {
    return (
      <AppShell title="Orçamento" backTo="/orcamentos" showBottomNav={false}>
        <div className="space-y-4">
          <AlertBanner
            variant="danger"
            message={loadError || 'Orçamento não encontrado nesta unidade.'}
          />
          <Button variant="primary" fullWidth onClick={() => navigate('/orcamentos')}>
            Voltar para Orçamentos
          </Button>
        </div>
      </AppShell>
    );
  }

  const statusDef = QUOTE_STATUS_DEFINITIONS[quote.status] || {
    label: quote.status,
    badgeClass: 'border-border-strong bg-surface-muted text-ink-secondary',
    icon: '●',
  };
  const formattedNumber = `ORC-${String(quote.number).padStart(4, '0')}`;
  const isConverted = quote.status === 'CONVERTED';

  return (
    <AppShell
      title={`Orçamento ${formattedNumber}`}
      backTo="/orcamentos"
      showBottomNav={false}
      bottomAction={
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="secondary"
            size="default"
            data-testid="quote-whatsapp-button"
            onClick={handleOpenWhatsApp}
          >
            WhatsApp
          </Button>

          {!isConverted ? (
            <Button
              type="button"
              variant="primary"
              size="default"
              data-testid="quote-convert-button"
              onClick={() => setIsConvertModalOpen(true)}
            >
              Converter em OS
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="default"
              onClick={() => {
                if (quote.converted_work_order_id) {
                  navigate(`/ordens-servico/${quote.converted_work_order_id}`);
                } else {
                  navigate('/ordens-servico');
                }
              }}
            >
              Ver OS Gerada
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {actionError && (
          <AlertBanner
            variant="danger"
            message={actionError}
            onClose={() => setActionError(null)}
          />
        )}

        {/* Identificação Principal do Orçamento */}
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold text-ink-primary">
                  {formattedNumber}
                </span>
                <span className="rounded-lg border border-border-strong bg-surface-muted px-2.5 py-1 text-sm font-bold uppercase text-ink-primary">
                  {quote.vehicle_plate}
                </span>
              </div>

              <h1 className="text-xl font-bold text-ink-primary mt-1">
                {quote.client_name}
                {quote.client_phone ? ` • ${quote.client_phone}` : ''}
              </h1>
              {quote.vehicle_model && (
                <p className="text-sm text-ink-secondary">
                  Modelo: {quote.vehicle_model}
                </p>
              )}
            </div>

            <div
              data-testid="quote-detail-status-badge"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs-safe font-bold ${statusDef.badgeClass}`}
            >
              <span>{statusDef.icon}</span>
              <span>{statusDef.label}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-border">
            <span className="block text-xs-safe font-bold uppercase text-ink-secondary">
              Descrição da Proposta:
            </span>
            <p className="text-base font-medium text-ink-primary">
              {quote.description}
            </p>
          </div>
        </Card>

        {/* Itens do Orçamento */}
        <Card className="p-4 space-y-3">
          <h2 className="text-lg font-bold text-ink-primary">
            Itens Orçados ({quote.items.length})
          </h2>

          <div className="space-y-2">
            {quote.items.map((it) => (
              <div
                key={it.id}
                className="flex items-start justify-between p-2.5 rounded-xl border border-border bg-surface-bg"
              >
                <div>
                  <span className="text-base font-bold text-ink-primary">
                    {it.item_type === 'SERVICE' ? '' : ''} {it.name}
                  </span>
                  <p className="text-xs-safe text-ink-secondary">
                    {it.quantity}x a {formatCurrencyBRL(it.unit_price)}
                  </p>
                </div>
                <span className="text-base font-bold text-ink-primary">
                  {formatCurrencyBRL(it.total_price)}
                </span>
              </div>
            ))}
          </div>

          {/* Subtotais e Valor Previsto */}
          <div className="pt-3 border-t border-border space-y-1.5 text-base">
            <div className="flex justify-between text-ink-secondary">
              <span>Mão de Obra / Serviços:</span>
              <span className="font-bold">{formatCurrencyBRL(quote.subtotal_services)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Peças e Pneus:</span>
              <span className="font-bold">{formatCurrencyBRL(quote.subtotal_products)}</span>
            </div>
            {parseFloat(quote.discount || '0') > 0 && (
              <div className="flex justify-between text-rose-600 dark:text-rose-400 font-bold tabular-nums">
                <span>Desconto previsto:</span>
                <span>- {formatCurrencyBRL(quote.discount)}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-2 border-t border-border-strong text-xl font-bold text-ink-primary">
              <span>Total Orçado:</span>
              <span className="text-2xl text-brand-primary dark:text-blue-300 tabular-nums">
                {formatCurrencyBRL(quote.total_amount)}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Modal Confirmação de Conversão em OS */}
      <ConfirmModal
        isOpen={isConvertModalOpen}
        title="Converter Orçamento em Ordem de Serviço?"
        description="Ao converter, uma Ordem de Serviço aberta será criada imediatamente com todos os itens, cliente e veículo deste orçamento."
        confirmLabel="Sim, converter em OS agora"
        cancelLabel="Voltar"
        variant="primary"
        confirmTestId="quote-convert-confirm-button"
        isLoading={isConverting}
        onConfirm={() => void handleConvertToWorkOrder()}
        onCancel={() => setIsConvertModalOpen(false)}
      />

      {/* Modal WhatsApp */}
      <WhatsAppModal
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        phone={quote.client_phone || ''}
        clientName={quote.client_name}
        messageText={whatsAppText}
      />
    </AppShell>
  );
};
