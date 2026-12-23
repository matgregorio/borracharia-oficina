import React from 'react';
import { Button } from '../../../design-system';
import { formatCurrencyBRL, formatDateBR, formatPaymentMethodBR } from '../../../utils/format';

export interface ReceiptItem {
  name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface ReceiptViewProps {
  receiptNumber: string;
  unitName: string;
  unitCnpj?: string | null;
  unitPhone?: string | null;
  clientName: string;
  clientPhone?: string | null;
  vehiclePlate?: string | null;
  vehicleModel?: string | null;
  dateStr: string;
  items?: ReceiptItem[];
  totalAmount: number;
  paymentMethod: string;
  remainingBalance?: number | null;
  warrantyDays?: number | null;
  warrantyExpiresAt?: string | null;
  nextRevisionDate?: string | null;
  nextRevisionNote?: string | null;
  notes?: string | null;
}

export const ReceiptView: React.FC<ReceiptViewProps> = ({
  receiptNumber,
  unitName,
  unitCnpj,
  unitPhone,
  clientName,
  clientPhone,
  vehiclePlate,
  vehicleModel,
  dateStr,
  items,
  totalAmount,
  paymentMethod,
  remainingBalance,
  warrantyDays,
  warrantyExpiresAt,
  nextRevisionDate,
  nextRevisionNote,
  notes,
}) => {
  return (
    <div
      data-testid="receipt-container"
      className="mx-auto max-w-[360px] rounded-xl border border-dashed border-border bg-surface-card p-5 font-mono text-sm text-ink-primary shadow-md print:bg-white print:text-black print:border-zinc-300 print:shadow-none print:p-0 print:text-xs"
    >
      {/* Cabeçalho da Oficina */}
      <div className="text-center border-b border-dashed border-border print:border-zinc-300 pb-3 space-y-1">
        <h2 className="text-base font-bold uppercase tracking-wider print:text-sm">
          {unitName}
        </h2>
        {unitCnpj && (
          <p className="text-sm text-ink-secondary print:text-[10px] print:text-black">
            CNPJ: {unitCnpj}
          </p>
        )}
        {unitPhone && (
          <p className="text-sm text-ink-secondary print:text-[10px] print:text-black">
            Tel: {unitPhone}
          </p>
        )}
        <div className="pt-1 text-sm font-bold print:text-[11px]">
          COMPROVANTE DE PAGAMENTO / RECIBO
        </div>
        <div data-testid="receipt-number" className="font-bold text-base print:text-xs">
          #{receiptNumber}
        </div>
        <p className="text-sm text-ink-secondary print:text-[10px] print:text-black">
          {dateStr}
        </p>
      </div>

      {/* Dados do Cliente */}
      <div
        data-testid="receipt-client-info"
        className="py-2.5 border-b border-dashed border-border print:border-zinc-300 space-y-1 text-sm print:text-[11px]"
      >
        <p>
          <strong>Cliente:</strong> {clientName}
        </p>
        {clientPhone && (
          <p>
            <strong>Tel:</strong> {clientPhone}
          </p>
        )}
        {vehiclePlate && (
          <p>
            <strong>Veículo:</strong> {vehicleModel || ''} ({vehiclePlate})
          </p>
        )}
      </div>

      {/* Itens */}
      {items && items.length > 0 && (
        <div className="py-2.5 border-b border-dashed border-border print:border-zinc-300 space-y-1.5">
          <div className="font-bold text-sm uppercase print:text-[11px]">
            Itens / Serviços:
          </div>
          <div data-testid="receipt-items-list" className="space-y-1.5 text-sm print:text-[11px]">
            {items.map((item, idx) => (
              <div key={`${item.name}-${idx}`} className="flex justify-between items-start gap-2">
                <span className="flex-1 pr-2">
                  {item.quantity}x {item.name}
                </span>
                <span className="font-semibold shrink-0 tabular-nums">
                  {formatCurrencyBRL(item.total_price)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Totais e Pagamento */}
      <div className="py-2.5 border-b border-dashed border-border print:border-zinc-300 space-y-1.5 text-sm print:text-[11px]">
        <div className="flex justify-between text-base font-bold print:text-xs tabular-nums">
          <span>TOTAL PAGO:</span>
          <span data-testid="receipt-total-amount">
            {formatCurrencyBRL(totalAmount)}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Forma de Pagamento:</span>
          <span data-testid="receipt-payment-method" className="font-bold">
            {formatPaymentMethodBR(paymentMethod)}
          </span>
        </div>
        {remainingBalance !== undefined && remainingBalance !== null && (
          <div className="flex justify-between gap-2 text-ink-secondary print:text-black tabular-nums">
            <span>Saldo Devedor Restante:</span>
            <span className="font-semibold">{formatCurrencyBRL(remainingBalance)}</span>
          </div>
        )}
      </div>

      {/* Garantia e Próxima Revisão (quando informadas) */}
      {(Boolean(warrantyDays && warrantyDays > 0) || Boolean(nextRevisionDate)) && (
        <div
          data-testid="receipt-warranty-section"
          className="py-2 border-b border-dashed border-border print:border-zinc-300 space-y-1 text-xs print:text-[10px]"
        >
          {warrantyDays && warrantyDays > 0 && (
            <p className="font-bold text-ink-primary print:text-black">
              Garantia: {warrantyDays} dias
              {warrantyExpiresAt ? ` (válida até ${formatDateBR(warrantyExpiresAt)})` : ''}
            </p>
          )}
          {nextRevisionDate && (
            <p className="text-ink-secondary print:text-black">
              Próxima revisão recomendada: <strong>{formatDateBR(nextRevisionDate)}</strong>
              {nextRevisionNote ? ` — ${nextRevisionNote}` : ''}
            </p>
          )}
        </div>
      )}

      {/* Rodapé / Mensagem */}
      <div className="pt-3 text-center space-y-1 text-sm text-ink-secondary print:text-[10px] print:text-black">
        {notes && <p className="italic">{notes}</p>}
        <p className="font-bold text-ink-primary print:text-black">
          Obrigado pela preferência! Volte sempre!
        </p>
        <p className="text-xs text-ink-secondary print:text-[8px] print:text-black">
          Sistema de Gestão Borracharia & Oficina
        </p>
      </div>
    </div>
  );
};

export const ReceiptActions: React.FC<{
  onPrint: () => void;
  onWhatsApp: () => void;
}> = ({ onPrint, onWhatsApp }) => {
  return (
    <div className="flex flex-col sm:flex-row gap-3 print:hidden">
      <Button
        type="button"
        variant="secondary"
        data-testid="receipt-whatsapp-button"
        onClick={onWhatsApp}
        className="flex-1"
      >
        Enviar no WhatsApp
      </Button>

      <Button
        type="button"
        variant="primary"
        data-testid="receipt-print-button"
        onClick={onPrint}
        className="flex-1"
      >
        Imprimir Recibo
      </Button>
    </div>
  );
};
