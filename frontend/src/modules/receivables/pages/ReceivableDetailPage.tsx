import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { ClientResponse, ReceivableResponse } from '../../../api/schema';
import { useAuth } from '../../../core/auth/AuthContext';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { Button, Card } from '../../../design-system';
import { formatCurrencyBRL, formatDateBR } from '../../../utils/format';
import { DebtPaymentModal } from '../components/DebtPaymentModal';

export const ReceivableDetailPage: React.FC = () => {
  const { clientId } = useParams<{ clientId: string }>();
  const { user } = useAuth();
  const { activeUnit } = useUnit();

  const [client, setClient] = useState<ClientResponse | null>(null);
  const [receivables, setReceivables] = useState<ReceivableResponse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [creditOverrideAllowed, setCreditOverrideAllowed] = useState<boolean>(false);

  const isOwner = user?.role === 'OWNER';

  const fetchData = useCallback(async () => {
    if (!activeUnit || !clientId) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      // Carrega cliente e lista de fiados deste cliente
      const [clientData, receivablesData] = await Promise.all([
        apiClient.getClient(clientId).catch(() => null),
        apiClient.listReceivables(activeUnit.id, { client_id: clientId }),
      ]);

      setClient(clientData);
      setReceivables(receivablesData.items || []);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao carregar conta do cliente.');
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, clientId]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const totalDebt = receivables.reduce((sum, r) => sum + (r.current_balance || 0), 0);
  const activeReceivable = receivables.find((r) => r.current_balance > 0) || receivables[0];

  // Limite de crédito do cliente (padrão 500 se não configurado)
  const creditLimit = client?.credit_limit ? parseFloat(String(client.credit_limit)) : 500.0;
  const isCreditExceeded = totalDebt > creditLimit;
  const creditUsedPercent = Math.min(100, Math.round((totalDebt / (creditLimit || 1)) * 100));

  const handleWhatsAppCharge = () => {
    if (!client?.phone) return;
    const cleanPhone = client.phone.replace(/\D/g, '');
    const message = encodeURIComponent(
      `Olá, ${client.full_name}! Tudo bem? Passando para lembrar sobre seu saldo pendente de ${formatCurrencyBRL(
        totalDebt
      )} na ${activeUnit?.name || 'oficina'}. Qualquer dúvida estamos à disposição!`
    );
    window.open(`https://wa.me/55${cleanPhone}?text=${message}`, '_blank');
  };

  return (
    <AppShell
      title="Conta do Cliente"
      backTo="/fiado"
      showBottomNav={false}
      bottomAction={
        totalDebt > 0 && activeReceivable ? (
          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              data-testid="client-debt-whatsapp-button"
              onClick={handleWhatsAppCharge}
              className="flex-1"
            >
              📲 Cobrar no WhatsApp
            </Button>
            <Button
              type="button"
              variant="primary"
              data-testid="client-debt-pay-button"
              onClick={() => setIsPaymentModalOpen(true)}
              className="flex-1"
            >
              💰 RECEBER PAGAMENTO
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {errorMessage && (
          <div className="rounded-xl bg-status-danger/10 p-3 text-sm font-semibold text-status-danger">
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center p-8 text-ink-secondary">
            Carregando conta do cliente...
          </div>
        ) : (
          <>
            {/* Ficha do Cliente e Limite de Crédito */}
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-ink-primary">
                    {client?.full_name || activeReceivable?.client_name || 'Cliente'}
                  </h2>
                  <p className="text-xs text-ink-secondary">
                    {client?.phone || 'Telefone não cadastrado'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-semibold text-ink-secondary block">
                    Saldo Total Devedor:
                  </span>
                  <span
                    data-testid="client-total-debt-amount"
                    className="text-2xl font-black text-status-danger"
                  >
                    {formatCurrencyBRL(totalDebt)}
                  </span>
                </div>
              </div>

              {/* Barra de Limite de Crédito */}
              <div className="space-y-1.5 pt-2 border-t border-border">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-ink-secondary">Limite de Crédito Fiado:</span>
                  <span className="text-ink-primary font-bold">
                    {formatCurrencyBRL(totalDebt)} de {formatCurrencyBRL(creditLimit)}
                  </span>
                </div>
                <div
                  data-testid="client-credit-limit-bar"
                  className="h-3 w-full rounded-full bg-surface-muted overflow-hidden"
                >
                  <div
                    className={`h-full transition-all ${
                      isCreditExceeded ? 'bg-status-danger' : 'bg-brand-primary'
                    }`}
                    style={{ width: `${creditUsedPercent}%` }}
                  />
                </div>
              </div>

              {/* Banner de Limite Estourado */}
              {isCreditExceeded && (
                <div
                  data-testid="client-credit-limit-exceeded-alert"
                  className="rounded-xl bg-status-danger/10 border border-status-danger/30 p-3 space-y-2"
                >
                  <div className="flex items-center gap-2 text-status-danger font-bold text-xs uppercase">
                    <span>⚠️</span>
                    <span>Limite de Crédito Excedido</span>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Limite do cliente: {formatCurrencyBRL(creditLimit)} | Dívida atual:{' '}
                    {formatCurrencyBRL(totalDebt)} (Excede em{' '}
                    {formatCurrencyBRL(totalDebt - creditLimit)})
                  </p>

                  {isOwner ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="default"
                      data-testid="credit-limit-override-button"
                      onClick={() => setCreditOverrideAllowed(true)}
                    >
                      {creditOverrideAllowed
                        ? '✓ Exceção Autorizada pelo Dono'
                        : '🔓 Liberar Exceção e Confirmar Fiado'}
                    </Button>
                  ) : (
                    <p className="text-xs font-semibold text-status-danger">
                      Consulte o dono para liberar novos serviços no fiado para este cliente.
                    </p>
                  )}
                </div>
              )}
            </Card>

            {/* Lista de Títulos / Movimentações em Aberto */}
            <Card className="p-4 space-y-3">
              <h3 className="text-base font-bold text-ink-primary">Títulos e Compras a Prazo</h3>

              <div className="space-y-2">
                {receivables.length === 0 ? (
                  <p className="text-sm text-ink-secondary text-center py-4">
                    Nenhum título pendente para este cliente.
                  </p>
                ) : (
                  receivables.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-border p-3 bg-surface-card space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-ink-primary">
                            {rec.work_order_id ? `OS #${rec.work_order_id.slice(0, 8)}` : 'Serviço Avulso'}
                          </span>
                          <span className="block text-xs text-ink-secondary">
                            Vencimento: {formatDateBR(rec.due_date)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="block text-xs text-ink-secondary">Restante:</span>
                          <span className="text-base font-bold text-status-danger">
                            {formatCurrencyBRL(rec.current_balance)}
                          </span>
                        </div>
                      </div>

                      <div className="flex justify-between text-xs text-ink-secondary pt-1 border-t border-border">
                        <span>Original: {formatCurrencyBRL(rec.original_amount)}</span>
                        <span>
                          Status:{' '}
                          <strong
                            className={
                              rec.status === 'PAID'
                                ? 'text-emerald-700'
                                : rec.status === 'PARTIALLY_PAID'
                                ? 'text-blue-700'
                                : 'text-amber-700'
                            }
                          >
                            {rec.status === 'PAID'
                              ? 'Quitado'
                              : rec.status === 'PARTIALLY_PAID'
                              ? 'Parcial'
                              : 'Pendente'}
                          </strong>
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </>
        )}
      </div>

      {activeReceivable && (
        <DebtPaymentModal
          receivableId={activeReceivable.id}
          totalDebt={totalDebt}
          clientName={client?.full_name || activeReceivable.client_name}
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          onSuccess={() => {
            void fetchData();
          }}
        />
      )}
    </AppShell>
  );
};
