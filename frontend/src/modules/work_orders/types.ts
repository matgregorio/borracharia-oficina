import type {
  FuelLevel,
  WorkOrderItemType,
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
    badgeClass: 'border-slate-300 bg-slate-100 text-slate-800',
    icon: '📝',
  },
  OPEN: {
    label: 'Na Fila',
    badgeClass: 'border-amber-400 bg-amber-50 text-amber-900 font-bold',
    icon: '🟡',
  },
  IN_PROGRESS: {
    label: 'Em Serviço',
    badgeClass: 'border-blue-400 bg-blue-50 text-blue-900 font-bold',
    icon: '🔵',
  },
  WAITING_PARTS: {
    label: 'Aguardando Peças',
    badgeClass: 'border-orange-400 bg-orange-50 text-orange-900 font-bold',
    icon: '🟠',
  },
  COMPLETED: {
    label: 'Concluída',
    badgeClass: 'border-emerald-400 bg-emerald-50 text-emerald-900 font-bold',
    icon: '🟢',
  },
  CANCELED: {
    label: 'Cancelada',
    badgeClass: 'border-rose-400 bg-rose-50 text-rose-900 font-bold',
    icon: '🚫',
  },
};

export interface FuelLevelDefinition {
  level: FuelLevel;
  label: string;
  fraction: string;
}

export const FUEL_LEVEL_OPTIONS: FuelLevelDefinition[] = [
  { level: 'EMPTY', label: 'Reserva', fraction: '⛽ Vazio' },
  { level: 'ONE_QUARTER', label: '1/4', fraction: '1/4' },
  { level: 'HALF', label: '1/2', fraction: '1/2' },
  { level: 'THREE_QUARTERS', label: '3/4', fraction: '3/4' },
  { level: 'FULL', label: 'Cheio', fraction: 'Cheio' },
];

export const QUICK_SERVICE_DESCRIPTIONS = [
  'Conserto / Vulcanização de furo no pneu',
  'Troca de 2 pneus e balanceamento',
  'Troca de 4 pneus, alinhamento e balanceamento',
  'Troca de óleo e filtro',
  'Revisão de freios e pastilhas',
  'Alinhamento e cambagem dianteira',
  'Socorro mecânico / Troca de câmara de ar',
];
