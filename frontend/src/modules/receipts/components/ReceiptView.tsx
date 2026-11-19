import React from 'react';
import { Button } from '../../../design-system';
import { formatCurrencyBRL } from '../../../utils/format';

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
  notes,
}) => {
  return (
    <div
      data-testid="receipt-container"
      className="mx-auto max-w-[360px] rounded-xl border-2 border-dashed border-border-strong bg-white p-5 font-mono text-xs text-black shadow-md print:border-none print:shadow-none print:p-0"
    >
      {/* Cabeçalho da Oficina */}
      <div className="text-center border-b border-dashed border-gray-400 pb-3 space-y-1">
        <h2 className="text-sm font-bold uppercase tracking-wider">{unitName}</h2>
        {unitCnpj && <p className="text-[10px]">CNPJ: {unitCnpj}</p>}
        {unitPhone && <p className="text-[10px]">Tel: {unitPhone}</p>}
        <div className="pt-1 text-[11px] font-bold">
          COMPROVANTE DE PAGAMENTO / RECIBO
        </div>
        <div data-testid="receipt-number" className="font-bold text-xs">
          #{receiptNumber}
        </div>
        <p className="text-[10px] text-gray-600">{dateStr}</p>
      </div>

      {/* Dados do Cliente */}
      <div
        data-testid="receipt-client-info"
        className="py-2.5 border-b border-dashed border-gray-400 space-y-0.5 text-[11px]"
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
        <div className="py-2.5 border-b border-dashed border-gray-400 space-y-1.5">
          <div className="font-bold text-[11px] uppercase">Itens / Serviços:</div>
          <div data-testid="receipt-items-list" className="space-y-1 text-[11px]">
            {items.map((item, idx) => (
              <div key={idx} className="flex justify-between items-start">
                <span className="flex-1 pr-2">
                  {item.quantity}x {item.name}
                </span>
                <span className="font-semibold shrink-0">
                  {formatCurrencyBRL(item.total_price)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Totais e Pagamento */}
      <div className="py-2.5 border-b border-dashed border-gray-400 space-y-1 text-[11px]">
        <div className="flex justify-between text-xs font-bold">
          <span>TOTAL PAGO:</span>
          <span data-testid="receipt-total-amount">
            {formatCurrencyBRL(totalAmount)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Forma de Pagamento:</span>
          <span data-testid="receipt-payment-method" className="font-bold uppercase">
            {paymentMethod}
          </span>
        </div>
        {remainingBalance !== undefined && remainingBalance !== null && (
          <div className="flex justify-between text-gray-700">
            <span>Saldo Devedor Restante:</span>
            <span>{formatCurrencyBRL(remainingBalance)}</span>
          </div>
        )}
      </div>

      {/* Rodapé / Mensagem */}
      <div className="pt-3 text-center space-y-1 text-[10px] text-gray-600">
        {notes && <p className="italic">{notes}</p>}
        <p className="font-bold">Obrigado pela preferência! Volte sempre!</p>
        <p className="text-[8px] text-gray-400">Sistema de Gestão Borracharia & Oficina</p>
      </div>
    </div>
  );
};

export const ReceiptActions: React.FC<{
  onPrint: () => void;
  onWhatsApp: () => void;
}> = ({ onPrint, onWhatsApp }) => {
  return (
    <div className="flex gap-3 print:hidden">
      <Button
        type="button"
        variant="secondary"
        data-testid="receipt-whatsapp-button"
        onClick={onWhatsApp}
        className="flex-1"
      >
        📲 Enviar no WhatsApp
      </Button>

      <Button
        type="button"
        variant="primary"
        data-testid="receipt-print-button"
        onClick={onPrint}
        className="flex-1"
      >
        🖨️ Imprimir Recibo
      </Button>
    </div>
  );
};
