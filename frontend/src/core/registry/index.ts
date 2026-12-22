import type React from 'react';
import type { UserRole } from '../../api/schema';
import { isAdminOrOwner } from '../../utils/format';

export type CanonicalModuleCode =
  | 'inventory'
  | 'work_orders'
  | 'quotes'
  | 'whatsapp'
  | 'cash_register'
  | 'receivables'
  | 'receipts'
  | 'reports'
  | 'scheduling'
  | 'fiscal';

export interface FrontendModuleDefinition {
  code: CanonicalModuleCode;
  name: string;
  shortLabel: string;
  employeeLabel?: string;
  employeeSubLabel?: string;
  description: string;
  icon: string;
  route: string;
  phase: number;
  dependsOn: CanonicalModuleCode[];
  ownerOnly: boolean;
  showInHomeShortcut: boolean;
  showInBottomNav?: boolean;
}

export const MODULE_CATALOG: Record<CanonicalModuleCode, FrontendModuleDefinition> = {
  inventory: {
    code: 'inventory',
    name: 'Estoque',
    shortLabel: 'Estoque',
    employeeLabel: 'Consultar Estoque',
    employeeSubLabel: 'Ver peças, pneus e preços',
    description: 'Controle de peças, pneus, preços e alertas de estoque mínimo.',
    icon: 'inventory',
    route: '/estoque',
    phase: 2,
    dependsOn: [],
    ownerOnly: false,
    showInHomeShortcut: true,
    showInBottomNav: true,
  },
  work_orders: {
    code: 'work_orders',
    name: 'Ordens de Serviço',
    shortLabel: 'Ordens de Serviço (OS)',
    employeeLabel: 'Ordens de Serviço (OS)',
    employeeSubLabel: 'Abrir ou atualizar serviço',
    description: 'Abertura, andamento e conclusão de serviços por placa e cliente.',
    icon: 'work_orders',
    route: '/ordens-servico',
    phase: 3,
    dependsOn: ['inventory'],
    ownerOnly: false,
    showInHomeShortcut: true,
    showInBottomNav: true,
  },
  quotes: {
    code: 'quotes',
    name: 'Orçamentos',
    shortLabel: 'Orçamentos',
    employeeLabel: 'Orçamentos',
    employeeSubLabel: 'Criar ou consultar orçamento',
    description: 'Orçamentos rápidos que viram ordem de serviço com 1 toque.',
    icon: 'quotes',
    route: '/orcamentos',
    phase: 3,
    dependsOn: ['inventory', 'work_orders'],
    ownerOnly: false,
    showInHomeShortcut: true,
  },
  whatsapp: {
    code: 'whatsapp',
    name: 'Avisar no WhatsApp',
    shortLabel: 'Avisar no WhatsApp',
    employeeLabel: 'Avisar no WhatsApp',
    employeeSubLabel: 'Mensagens prontas para clientes',
    description: 'Botão para mandar orçamento, aviso de pronto e cobrança no WhatsApp.',
    icon: 'whatsapp',
    route: '/configuracoes/whatsapp',
    phase: 3,
    dependsOn: ['work_orders'],
    ownerOnly: false,
    showInHomeShortcut: false,
  },
  cash_register: {
    code: 'cash_register',
    name: 'Caixa Diário',
    shortLabel: 'Caixa do Dia',
    description: 'Entradas, saídas, despesas e fechamento do dia. (Só Donos)',
    icon: 'cash_register',
    route: '/caixa',
    phase: 4,
    dependsOn: [],
    ownerOnly: true,
    showInHomeShortcut: true,
  },
  receivables: {
    code: 'receivables',
    name: 'Fiado (A Receber)',
    shortLabel: 'Fiado / Receber',
    employeeLabel: 'Fiado (A Receber)',
    employeeSubLabel: 'Consultar ou receber pagamento',
    description: 'Controle de clientes devendo, vencimentos e pagamentos parciais.',
    icon: 'receivables',
    route: '/fiado',
    phase: 4,
    dependsOn: ['work_orders', 'cash_register'],
    ownerOnly: false,
    showInHomeShortcut: true,
  },
  receipts: {
    code: 'receipts',
    name: 'Recibos em PDF',
    shortLabel: 'Recibos em PDF',
    description: 'Geração de comprovante em PDF para ordens de serviço e pagamentos.',
    icon: 'receipts',
    route: '/recibos',
    phase: 4,
    dependsOn: ['work_orders'],
    ownerOnly: false,
    showInHomeShortcut: false,
  },
  reports: {
    code: 'reports',
    name: 'Relatórios e Lucro',
    shortLabel: 'Relatórios e Lucro',
    description: 'Faturamento, custos, lucro e itens mais vendidos. (Só Donos)',
    icon: 'reports',
    route: '/relatorios',
    phase: 4,
    dependsOn: ['inventory', 'work_orders', 'cash_register', 'receivables'],
    ownerOnly: true,
    showInHomeShortcut: true,
  },
  scheduling: {
    code: 'scheduling',
    name: 'Agenda de Serviços',
    shortLabel: 'Agenda',
    employeeLabel: 'Agenda de Serviços',
    employeeSubLabel: 'Horários marcados da unidade',
    description: 'Marcação de horários de atendimento por cliente e veículo.',
    icon: 'scheduling',
    route: '/agendamentos',
    phase: 5,
    dependsOn: [],
    ownerOnly: false,
    showInHomeShortcut: true,
  },
  fiscal: {
    code: 'fiscal',
    name: 'Nota Fiscal',
    shortLabel: 'Nota Fiscal',
    employeeLabel: 'Nota Fiscal',
    employeeSubLabel: 'Emissão manual de notas',
    description: 'Emissão manual de nota fiscal (NFS-e, NFC-e, NF-e). Requer certificado e dados fiscais.',
    icon: 'fiscal',
    route: '/notas-fiscais',
    phase: 6,
    dependsOn: ['inventory', 'work_orders'],
    ownerOnly: false,
    showInHomeShortcut: true,
  },
};

export const MODULE_CODES_ORDER: CanonicalModuleCode[] = [
  'inventory',
  'work_orders',
  'quotes',
  'whatsapp',
  'cash_register',
  'receivables',
  'receipts',
  'reports',
  'scheduling',
  'fiscal',
];

export const MODULE_NAME_MAP: Record<string, string> = Object.fromEntries(
  Object.values(MODULE_CATALOG).map((m) => [m.code, m.name])
);

/**
 * Verifica se um módulo deve ser visível no menu/atalhos para o perfil e estado na unidade.
 */
export function isModuleVisibleForUser(
  moduleCode: string,
  role: UserRole,
  enabledCodes: Set<string>
): boolean {
  const def = MODULE_CATALOG[moduleCode as CanonicalModuleCode];
  if (!def) return false;
  if (def.ownerOnly && !isAdminOrOwner(role)) return false;
  return enabledCodes.has(moduleCode);
}

/**
 * Localiza o módulo correspondente a um caminho de URL (ex: '/estoque' -> 'inventory').
 */
export function findModuleByRoute(pathname: string): FrontendModuleDefinition | undefined {
  return Object.values(MODULE_CATALOG).find(
    (m) => pathname === m.route || pathname.startsWith(`${m.route}/`)
  );
}

/**
 * Contrato de slot no registro central para o componente de seção fiscal na OS,
 * evitando importação direta entre src/modules/work_orders e src/modules/fiscal.
 */
export interface WorkOrderFiscalSlotProps {
  workOrder: {
    id: string;
    unit_id: string;
    number: number;
    status: string;
    client_id?: string;
    client_name: string;
    client_cpf_cnpj?: string | null;
    vehicle_plate: string;
    subtotal_services: string;
    subtotal_products: string;
    discount: string;
    total_amount: string;
    items: {
      id: string;
      item_type: 'SERVICE' | 'PRODUCT';
      product_id?: string | null;
      service_code?: string | null;
      name: string;
      quantity: number;
      unit_price: string;
      total_price: string;
    }[];
  };
}

let workOrderFiscalSectionComponent: React.ComponentType<WorkOrderFiscalSlotProps> | null = null;

export function registerWorkOrderFiscalSection(
  component: React.ComponentType<WorkOrderFiscalSlotProps>
): void {
  workOrderFiscalSectionComponent = component;
}

export function getWorkOrderFiscalSection(): React.ComponentType<WorkOrderFiscalSlotProps> | null {
  return workOrderFiscalSectionComponent;
}
