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
    badgeClass: 'border-zinc-200 bg-zinc-100 text-zinc-700 font-medium',
    icon: '●',
  },
  OPEN: {
    label: 'Na Fila',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800 font-semibold',
    icon: '●',
  },
  IN_PROGRESS: {
    label: 'Em Serviço',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800 font-semibold',
    icon: '●',
  },
  WAITING_PARTS: {
    label: 'Aguardando Peças',
    badgeClass: 'border-orange-200 bg-orange-50 text-orange-800 font-semibold',
    icon: '●',
  },
  COMPLETED: {
    label: 'Concluída',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold',
    icon: '●',
  },
  CANCELED: {
    label: 'Cancelada',
    badgeClass: 'border-red-200 bg-red-50 text-red-800 font-semibold',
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
