import type {
  FuelLevel,
  WorkOrderStatus,
} from '../../api/schema';

export interface StatusDefinition {
  label: string;
  badgeClass: string;
  icon: string;
}

export const WORK_ORDER_STATUS_DEFINITIONS: Record<WorkOrderStatus, StatusDefinition> = {
  DRAFT: {
    label: 'Rascunho',
    badgeClass: 'border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium',
    icon: '●',
  },
  OPEN: {
    label: 'Na Fila',
    badgeClass: 'border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 font-semibold',
    icon: '●',
  },
  IN_PROGRESS: {
    label: 'Em Serviço',
    badgeClass: 'border-blue-200 dark:border-blue-500/35 bg-blue-50 dark:bg-blue-500/15 text-blue-800 dark:text-blue-200 font-semibold',
    icon: '●',
  },
  WAITING_PARTS: {
    label: 'Aguardando Peças',
    badgeClass: 'border-orange-200 dark:border-orange-500/35 bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-200 font-semibold',
    icon: '●',
  },
  COMPLETED: {
    label: 'Concluída',
    badgeClass: 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 font-semibold',
    icon: '●',
  },
  CANCELED: {
    label: 'Cancelada',
    badgeClass: 'border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 text-red-800 dark:text-red-200 font-semibold',
    icon: '●',
  },
};

export interface FuelLevelDefinition {
  level: FuelLevel;
  label: string;
  detailLabel: string;
  fraction: string;
}

export const FUEL_LEVEL_OPTIONS: FuelLevelDefinition[] = [
  { level: 'EMPTY', label: 'Reserva', detailLabel: 'Vazio / Reserva', fraction: '0%' },
  { level: 'ONE_QUARTER', label: '1/4', detailLabel: '1/4', fraction: '1/4' },
  { level: 'HALF', label: '1/2', detailLabel: 'Meio tanque (1/2)', fraction: '1/2' },
  { level: 'THREE_QUARTERS', label: '3/4', detailLabel: '3/4', fraction: '3/4' },
  { level: 'FULL', label: 'Cheio', detailLabel: 'Cheio', fraction: 'Cheio' },
];

export function formatFuelLevel(level?: FuelLevel | string | null): string {
  if (!level) return 'Não informado';
  const normalized = String(level).trim().toUpperCase();
  const match = FUEL_LEVEL_OPTIONS.find((opt) => opt.level === normalized);
  return match ? match.detailLabel : String(level);
}

export const QUICK_SERVICE_DESCRIPTIONS = [
  'Conserto / Vulcanização de furo no pneu',
  'Troca de 2 pneus e balanceamento',
  'Troca de 4 pneus, alinhamento e balanceamento',
  'Troca de óleo e filtro',
  'Revisão de freios e pastilhas',
  'Alinhamento e cambagem dianteira',
  'Socorro mecânico / Troca de câmara de ar',
];
