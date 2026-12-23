import type {
  ProductCategory,
  StockMovementType,
  TireCondition,
} from '../../api/schema';
import { parseCurrencyBRLToNumber } from '../../utils/format';

export const CATEGORY_DEFINITIONS: Record<
  ProductCategory,
  { label: string; icon: string; description: string }
> = {
  TIRE: {
    label: 'Pneu',
    icon: '',
    description: 'Pneus novos, remolds e usados',
  },
  PART: {
    label: 'Peça',
    icon: '',
    description: 'Câmaras, pastilhas, correias, cabos',
  },
  FLUID: {
    label: 'Óleo / Fluido',
    icon: '',
    description: 'Óleos de motor, fluidos de freio, graxas',
  },
  ACCESSORY: {
    label: 'Acessório',
    icon: '',
    description: 'Capas, travas, retrovisores, lâmpadas',
  },
  OTHER: {
    label: 'Outro',
    icon: '',
    description: 'Insumos gerais, bicos, remendos e válvulas',
  },
};

export const TIRE_CONDITION_DEFINITIONS: Record<
  TireCondition,
  { label: string; badgeClass: string }
> = {
  NEW: {
    label: 'NOVO',
    badgeClass: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/35',
  },
  USED: {
    label: 'USADO / REMOLD',
    badgeClass: 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-500/35',
  },
};

export const COMMON_TIRE_MEASURES_BORRACHARIA = [
  '175/70 R14',
  '195/55 R15',
  '205/55 R16',
  '185/65 R15',
  '275/80 R22.5',
  '295/80 R22.5',
];

export const COMMON_TIRE_MEASURES_MOTOS = [
  '90/90-18',
  '2.75-18',
  '80/100-14',
  '60/100-17',
  '110/90-17',
  '100/90-18',
];

export const STOCK_MOVEMENT_TYPE_LABELS: Record<
  StockMovementType,
  { label: string; icon: string; isPositive: boolean }
> = {
  PURCHASE_ENTRY: {
    label: 'Entrada de Compra',
    icon: '',
    isPositive: true,
  },
  MANUAL_ADJUSTMENT: {
    label: 'Ajuste Manual',
    icon: '',
    isPositive: true, // depend do sinal do delta
  },
  WORK_ORDER_OUT: {
    label: 'Saída por OS',
    icon: '',
    isPositive: false,
  },
  WORK_ORDER_REVERSAL: {
    label: 'Estorno de OS',
    icon: '↩️',
    isPositive: true,
  },
};

export const ADJUSTMENT_REASON_SUGGESTIONS = [
  { slug: 'physical-count', label: 'Contagem física' },
  { slug: 'damaged-tire', label: 'Pneu avariado / rasgado' },
  { slug: 'internal-use', label: 'Uso interno na oficina' },
  { slug: 'defective-part', label: 'Peça com defeito' },
  { slug: 'supplier-return', label: 'Devolução de fornecedor' },
];

export const PURCHASE_QUICK_QUANTITIES = [5, 10, 20, 50];

/**
 * Calcula margem de lucro monetária e percentual em tempo real
 */
export function calculateProfitAndMargin(
  costStr?: string | number | null,
  saleStr?: string | number | null
): {
  marginAmount: string;
  marginPercent: string;
} {
  const cost = parseCurrencyBRLToNumber(costStr);
  const sale = parseCurrencyBRLToNumber(saleStr);

  if (sale <= 0) {
    return { marginAmount: '0,00', marginPercent: '0,00' };
  }

  const profit = sale - cost;
  const percent = (profit / sale) * 100;

  return {
    marginAmount: profit.toFixed(2).replace('.', ','),
    marginPercent: percent.toFixed(2).replace('.', ','),
  };
}
