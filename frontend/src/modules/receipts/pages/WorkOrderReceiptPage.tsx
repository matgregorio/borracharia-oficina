import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { WorkOrderReceiptResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, SkeletonCard } from '../../../design-system';
import {
  formatCurrencyBRL,
  formatDateBR,
  formatDateTimeBR,
  formatPaymentMethodBR,
} from '../../../utils/format';
import { ReceiptActions, ReceiptView } from '../components/ReceiptView';

export const WorkOrderReceiptPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { activeUnit } = useUnit();

  const [receipt, setReceipt] = useState<WorkOrderReceiptResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchReceipt = useCallback(async () => {
    if (!activeUnit || !id) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.getWorkOrderReceipt(activeUnit.id, id);
      setReceipt(res);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Falha ao carregar recibo da ordem de serviço.'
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
    const phone = receipt.client_phone ? receipt.client_phone.replace(/\D/g, '') : '';
    const fullPhone = phone ? (phone.startsWith('55') ? phone : `55${phone}`) : '';
    const warrantyLine =
      receipt.warranty_days && receipt.warranty_days > 0
        ? `Garantia: ${receipt.warranty_days} dias${
            receipt.warranty_expires_at ? ` (até ${formatDateBR(receipt.warranty_expires_at)})` : ''
          }\n`
        : '';
    const revisionLine = receipt.next_revision_date
      ? `Próxima revisão: ${formatDateBR(receipt.next_revision_date)}${
          receipt.next_revision_note ? ` (${receipt.next_revision_note})` : ''
        }\n`
      : '';
    const text = encodeURIComponent(
      `*RECIBO DE SERVIÇO #${receipt.order_number}*\n` +
        `Oficina: ${receipt.unit_name}\n` +
        `Cliente: ${receipt.client_name}\n` +
        `Veículo: ${receipt.vehicle_model || ''} (${receipt.vehicle_plate})\n` +
        `Total Pago: ${formatCurrencyBRL(receipt.total_amount)} via ${formatPaymentMethodBR(receipt.payment_method)}\n` +
        `Data: ${formatDateTimeBR(receipt.completed_at)}\n` +
        warrantyLine +
        revisionLine +
        `\nAgradecemos a preferência!`
    );
    window.open(
      `https://wa.me/${fullPhone}?text=${text}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <AppShell
      title="Recibo de Serviço"
      backTo="/ordens-servico"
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
            receiptNumber={receipt.order_number}
            unitName={receipt.unit_name}
            unitCnpj={receipt.unit_cnpj}
            unitPhone={receipt.unit_phone}
            clientName={receipt.client_name}
            clientPhone={receipt.client_phone}
            vehiclePlate={receipt.vehicle_plate}
            vehicleModel={receipt.vehicle_model}
            dateStr={formatDateTimeBR(receipt.completed_at)}
            items={receipt.items}
            totalAmount={receipt.total_amount}
            paymentMethod={formatPaymentMethodBR(receipt.payment_method)}
            warrantyDays={receipt.warranty_days}
            warrantyExpiresAt={receipt.warranty_expires_at}
            nextRevisionDate={receipt.next_revision_date}
            nextRevisionNote={receipt.next_revision_note}
          />
        ) : null}
      </div>
    </AppShell>
  );
};
