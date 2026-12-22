import type { UserRole, VehicleType } from '../api/schema';

/**
 * Formata valor decimal em string ("150.00", "1.200,00") ou número para moeda R$ 150,00.
 */
export function formatCurrencyBRL(value?: string | number | null): string {
  if (value === undefined || value === null || value === '') {
    return 'R$ 0,00';
  }
  const num = parseCurrencyBRLToNumber(value);
  if (!Number.isFinite(num)) {
    return 'R$ 0,00';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Converte entrada digitada pelo usuário ("300,50", "300.5", "300") em string decimal com 2 casas ("300.50") para envio à API.
 */
export function toApiDecimalString(input?: string | number | null): string {
  if (input === undefined || input === null) {
    return '0.00';
  }
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) {
      return '0.00';
    }
    return input.toFixed(2);
  }
  const trimmed = input.trim();
  if (!trimmed) return '0.00';

  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return '0.00';
  }
  return parsed.toFixed(2);
}

/**
 * Converte valor digitado ou retornado pela API em número float para cálculos.
 */
export function parseCurrencyBRLToNumber(input?: string | number | null): number {
  if (input === undefined || input === null || input === '') return 0;
  if (typeof input === 'number') return Number.isFinite(input) ? input : 0;
  const trimmed = input.trim();
  if (!trimmed) return 0;
  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Retorna data no formato YYYY-MM-DD respeitando o fuso horário local do dispositivo.
 */
export function getLocalISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formata ISO date-time UTC para dd/mm/aaaa no fuso America/Sao_Paulo.
 */
export function formatDateBR(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/**
 * Formata ISO date-time UTC para dd/mm/aaaa às HH:mm no fuso America/Sao_Paulo.
 */
export function formatDateTimeBR(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  const datePart = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${datePart} às ${timePart}`;
}

/**
 * Normaliza placa de veículo: maiúsculas, apenas letras e números (sem hífen ou espaço).
 */
export function normalizeLicensePlate(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

/**
 * Formata telefone para exibição amigável (DD) 9XXXX-XXXX.
 */
export function formatPhoneBR(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return phone;
}

export const VEHICLE_TYPE_LABELS: Record<VehicleType, { label: string; icon: string }> = {
  CAR: { label: 'Carro', icon: '' },
  MOTORCYCLE: { label: 'Moto', icon: '' },
  TRUCK_BUS: { label: 'Caminhão / Ônibus', icon: '' },
  TRACTOR_AGRI: { label: 'Trator / Agrícola', icon: '' },
};

export function formatVehicleType(type: VehicleType): string {
  const item = VEHICLE_TYPE_LABELS[type];
  return item ? `${item.icon} ${item.label}` : type;
}

export function isSuperAdmin(role?: string | null): boolean {
  return role === 'SUPER_ADMIN';
}

export function isAdminOrOwner(role?: string | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'OWNER';
}

export function formatUserRole(role: UserRole): string {
  if (role === 'SUPER_ADMIN') return 'SuperAdmin';
  if (role === 'OWNER') return 'Dono';
  return 'Funcionário';
}

const PAYMENT_METHOD_BR_LABELS: Record<string, string> = {
  CASH: 'Dinheiro',
  DINHEIRO: 'Dinheiro',
  PIX: 'PIX',
  DEBIT_CARD: 'Cartão Débito',
  CARTAO_DEBITO: 'Cartão Débito',
  DEBIT: 'Cartão Débito',
  CREDIT_CARD: 'Cartão Crédito',
  CARTAO_CREDITO: 'Cartão Crédito',
  CREDIT: 'Cartão Crédito',
  FIADO: 'Fiado',
  BANK_TRANSFER: 'Transferência',
  TRANSFERENCIA: 'Transferência',
  BOLETO: 'Boleto',
  CHECK: 'Cheque',
  CHEQUE: 'Cheque',
};

/**
 * Formata código/enum de forma de pagamento (ex.: CASH, DINHEIRO, PIX, DEBIT_CARD, CREDIT_CARD, FIADO)
 * para rótulo amigável em PT-BR, preservando textos livres não mapeados.
 */
export function formatPaymentMethodBR(method?: string | null): string {
  if (!method || !method.trim()) return 'Não informado';
  const trimmed = method.trim();
  const normalizedKey = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  return PAYMENT_METHOD_BR_LABELS[normalizedKey] ?? trimmed;
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const fullPhone = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
}

/**
 * Dispara microvibração háptica segura no celular (ex: 40ms) quando suportado pelo dispositivo.
 */
export function triggerHapticFeedback(durationMs = 40): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Ignora se não for suportado ou se houver restrição no navegador
  }
}

