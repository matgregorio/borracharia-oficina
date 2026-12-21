export type {
  CashRegisterStatus,
  CashMovementType,
  OpenCashRegisterRequest,
  CashMovementResponse,
  CreateCashMovementRequest,
  CloseCashRegisterRequest,
  CashRegisterCloseResponse,
  CashRegisterResponse,
  PaginatedCashRegistersResponse,
} from '../../api/schema';

export interface CashRegisterFilterParams {
  start_date?: string;
  end_date?: string;
  page?: number;
  page_size?: number;
}

export interface CashCategoryBadgeMeta {
  label: string;
  badgeClass: string;
}

const CASH_CATEGORY_MAP: Record<string, CashCategoryBadgeMeta> = {
  SERVICE_PAYMENT: {
    label: 'Pagamento de Serviço',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
  },
  RECEIVABLE_PAYMENT: {
    label: 'Recebimento de Fiado',
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  },
  EXPENSE: {
    label: 'Despesa Operacional',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  COUNTER_SALE: {
    label: 'Venda Balcão',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  WITHDRAWAL: {
    label: 'Sangria de Caixa',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  SANGRIA: {
    label: 'Sangria de Caixa',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  SUPPLY: {
    label: 'Suprimento / Troco',
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-800',
  },
  SUPRIMENTO: {
    label: 'Suprimento / Troco',
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-800',
  },
  OTHER: {
    label: 'Outros',
    badgeClass: 'border-zinc-200 bg-zinc-100 text-zinc-700',
  },
};

const CASH_PAYMENT_METHOD_MAP: Record<string, string> = {
  CASH: 'Dinheiro',
  DINHEIRO: 'Dinheiro',
  PIX: 'Pix',
  DEBIT_CARD: 'Cartão Débito',
  CARTAO_DEBITO: 'Cartão Débito',
  CREDIT_CARD: 'Cartão Crédito',
  CARTAO_CREDITO: 'Cartão Crédito',
  BANK_TRANSFER: 'Transferência',
  TRANSFERENCIA: 'Transferência',
  BOLETO: 'Boleto',
  FIADO: 'Fiado',
  CREDIT: 'Fiado',
};

export function formatCashCategory(
  category?: string | null,
  isInflow = true
): CashCategoryBadgeMeta {
  if (!category || !category.trim()) {
    return isInflow
      ? {
          label: 'Venda / Recebimento',
          badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        }
      : {
          label: 'Despesa',
          badgeClass: 'border-amber-200 bg-amber-50 text-amber-900',
        };
  }

  const normalizedKey = category.trim().toUpperCase().replace(/\s+/g, '_');
  const mapped = CASH_CATEGORY_MAP[normalizedKey];
  if (mapped) {
    return mapped;
  }

  return {
    label: category.trim(),
    badgeClass: 'border-border bg-surface-muted text-ink-primary',
  };
}

export function formatCashPaymentMethod(method?: string | null): string {
  if (!method || !method.trim()) return 'Não informado';
  const normalizedKey = method.trim().toUpperCase().replace(/\s+/g, '_');
  return CASH_PAYMENT_METHOD_MAP[normalizedKey] || method.trim();
}
