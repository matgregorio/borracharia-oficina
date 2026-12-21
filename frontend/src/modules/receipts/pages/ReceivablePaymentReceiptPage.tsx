import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { ReceivablePaymentReceiptResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, SkeletonCard } from '../../../design-system';
import {
  formatCurrencyBRL,
  formatDateTimeBR,
  formatPaymentMethodBR,
} from '../../../utils/format';
import { ReceiptActions, ReceiptView } from '../components/ReceiptView';

export const ReceivablePaymentReceiptPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { activeUnit } = useUnit();

  const [receipt, setReceipt] = useState<ReceivablePaymentReceiptResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchReceipt = useCallback(async () => {
    if (!activeUnit || !id) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.getReceivablePaymentReceipt(activeUnit.id, id);
      setReceipt(res);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Falha ao carregar recibo de pagamento.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, id]);

  useEffect(() => {
    void fetchReceipt();
  }, [fetchReceipt]);

  const handlePrint = () => {
    window.print();
  };

  const handleWhatsApp = () => {
    if (!receipt) return;
    const text = encodeURIComponent(
      `*COMPROVANTE DE PAGAMENTO DE FIADO*\n` +
        `Oficina: ${receipt.unit_name}\n` +
        `Cliente: ${receipt.client_name}\n` +
        `Valor Pago: ${formatCurrencyBRL(receipt.amount_paid)} via ${formatPaymentMethodBR(receipt.payment_method)}\n` +
        `Saldo Devedor Restante: ${formatCurrencyBRL(receipt.remaining_balance)}\n` +
        `Data: ${formatDateTimeBR(receipt.paid_at)}\n\n` +
        `Agradecemos seu pagamento!`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <AppShell
      title="Recibo de Pagamento"
      backTo="/fiado"
      showBottomNav={false}
      bottomAction={
        receipt ? (
          <ReceiptActions onPrint={handlePrint} onWhatsApp={handleWhatsApp} />
        ) : undefined
      }
    >
      <div className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {isLoading ? (
          <div aria-label="Carregando recibo">
            <SkeletonCard />
          </div>
        ) : receipt ? (
          <ReceiptView
            receiptNumber={`PAG-${receipt.payment_id.slice(0, 8).toUpperCase()}`}
            unitName={receipt.unit_name}
            clientName={receipt.client_name}
            dateStr={formatDateTimeBR(receipt.paid_at)}
            totalAmount={receipt.amount_paid}
            paymentMethod={formatPaymentMethodBR(receipt.payment_method)}
            remainingBalance={receipt.remaining_balance}
            notes="Quitação / Amortização de Fiado registrada no sistema."
          />
        ) : null}
      </div>
    </AppShell>
  );
};
