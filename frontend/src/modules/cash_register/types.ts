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
    badgeClass: 'border-blue-200 dark:border-blue-500/35 bg-blue-50 dark:bg-blue-500/15 text-blue-800 dark:text-blue-200',
  },
  RECEIVABLE_PAYMENT: {
    label: 'Recebimento de Fiado',
    badgeClass: 'border-indigo-200 dark:border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-200',
  },
  EXPENSE: {
    label: 'Despesa Operacional',
    badgeClass: 'border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200',
  },
  COUNTER_SALE: {
    label: 'Venda Balcão',
    badgeClass: 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
  },
  WITHDRAWAL: {
    label: 'Sangria de Caixa',
    badgeClass: 'border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200',
  },
  SANGRIA: {
    label: 'Sangria de Caixa',
    badgeClass: 'border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200',
  },
  SUPPLY: {
    label: 'Suprimento / Troco',
    badgeClass: 'border-teal-200 dark:border-teal-500/35 bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-200',
  },
  SUPRIMENTO: {
    label: 'Suprimento / Troco',
    badgeClass: 'border-teal-200 dark:border-teal-500/35 bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-200',
  },
  OTHER: {
    label: 'Outros',
    badgeClass: 'border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200',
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
          badgeClass: 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
        }
      : {
          label: 'Despesa',
          badgeClass: 'border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200',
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
