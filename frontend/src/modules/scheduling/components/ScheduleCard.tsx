import React from 'react';
import type { ScheduleResponse, ScheduleStatus } from '../../../api/schema';
import { Button, SystemIcon } from '../../../design-system';

interface ScheduleCardProps {
  schedule: ScheduleResponse;
  unitName?: string;
  showDate?: boolean;
  onConvert: (schedule: ScheduleResponse) => void;
  onEdit?: (schedule: ScheduleResponse) => void;
}

const STATUS_CONFIG: Record<
  ScheduleStatus,
  { label: string; badgeClass: string }
> = {
  SCHEDULED: {
    label: 'Marcado',
    badgeClass: 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-200 border-blue-200/90 dark:border-blue-500/35',
  },
  CONFIRMED: {
    label: 'Confirmado',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-200/90 dark:border-emerald-500/35',
  },
  IN_ATTENDANCE: {
    label: 'No Pátio / Em Atendimento',
    badgeClass: 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-200/90 dark:border-amber-500/35',
  },
  COMPLETED: {
    label: 'Finalizado',
    badgeClass: 'bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-200 border-teal-200/90 dark:border-teal-500/35',
  },
  CANCELED: {
    label: 'Cancelado',
    badgeClass: 'bg-surface-muted text-ink-secondary border-border',
  },
  NO_SHOW: {
    label: 'Não Compareceu',
    badgeClass: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-200 border-rose-200/90 dark:border-rose-500/35',
  },
};

function formatShortDateDDMM(isoDate?: string | null): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function formatDateDDMMYYYY(isoDate?: string | null): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const ScheduleCard: React.FC<ScheduleCardProps> = ({
  schedule,
  unitName = 'oficina',
  showDate = false,
  onConvert,
  onEdit,
}) => {
  const statusInfo = STATUS_CONFIG[schedule.status] || {
    label: schedule.status,
    badgeClass: 'bg-surface-muted text-ink-secondary border-border',
  };

  const formattedShortDate = showDate ? formatShortDateDDMM(schedule.scheduled_date) : '';
  const isWorkshopPickup = schedule.pickup_mode === 'WORKSHOP_PICKUP';

  const handleWhatsApp = () => {
    const cleanPhone = schedule.client_phone ? schedule.client_phone.replace(/\D/g, '') : '';
    const datePart = schedule.scheduled_date
      ? `${formatDateDDMMYYYY(schedule.scheduled_date)} às `
      : '';
    const logisticsLine = isWorkshopPickup
      ? `Retirada: Nossa equipe vai buscar o veículo${
          schedule.pickup_address ? ` (${schedule.pickup_address})` : ''
        }\n`
      : 'Entrega: Cliente leva o veículo até a oficina\n';
    const message = encodeURIComponent(
      `Olá, ${schedule.client_name}! Lembrando do seu agendamento na ${unitName}:\n` +
        `Horário marcado: ${datePart}${schedule.scheduled_time}\n` +
        `Veículo: ${schedule.vehicle_model || 'Atendimento avulso'}${
          schedule.vehicle_plate ? ` (${schedule.vehicle_plate})` : ''
        }\n` +
        logisticsLine +
        `Serviço: ${schedule.service_description}\n\n` +
        `Nossa equipe já está preparada para atendê-lo!`
    );
    window.open(
      `https://wa.me/${cleanPhone ? `55${cleanPhone}` : ''}?text=${message}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const canConvert =
    schedule.status !== 'COMPLETED' &&
    schedule.status !== 'CANCELED' &&
    !schedule.work_order_id;

  return (
    <div
      data-testid="schedule-card"
      className="rounded-2xl border border-border bg-surface-card p-4 shadow-xs space-y-3 transition-tactile hover:border-border-strong"
    >
      {/* Horário, Data opcional e Badge de Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
        <div
          data-testid="schedule-card-time"
          className="text-base font-bold text-ink-primary flex flex-wrap items-center gap-1.5 tabular-nums tracking-tight"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 text-ink-secondary shrink-0"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15 14" />
          </svg>
          {formattedShortDate && (
            <span
              data-testid="schedule-card-date"
              className="inline-flex items-center rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[11px] font-semibold text-ink-primary tabular-nums"
            >
              {formattedShortDate}
            </span>
          )}
          <span>
            {schedule.scheduled_time}{' '}
            <span className="text-xs font-medium text-ink-secondary">
              ({schedule.estimated_duration_minutes} min)
            </span>
          </span>
        </div>

        <span
          data-testid="schedule-card-status"
          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${statusInfo.badgeClass}`}
        >
          {statusInfo.label}
        </span>
      </div>

      {/* Dados do Veículo e Cliente */}
      <div className="space-y-1.5 text-sm">
        <div
          data-testid="schedule-card-vehicle"
          className="font-semibold text-ink-primary flex flex-wrap items-center gap-1.5 min-w-0"
        >
          <span className="break-words">
            {schedule.vehicle_model || 'Veículo avulso'}
          </span>
          {schedule.vehicle_plate && (
            <span className="inline-flex items-center rounded-md border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-primary tabular-nums">
              Placa: {schedule.vehicle_plate}
            </span>
          )}
        </div>

        <div
          data-testid="schedule-card-client"
          className="text-xs text-ink-secondary flex flex-wrap items-center gap-x-2 gap-y-0.5"
        >
          <span className="font-medium text-ink-primary/90">{schedule.client_name}</span>
          {schedule.client_phone && (
            <span className="tabular-nums">{schedule.client_phone}</span>
          )}
        </div>

        <p
          data-testid="schedule-card-service"
          className="text-xs text-ink-primary font-medium pt-0.5 leading-relaxed break-words"
        >
          {schedule.service_description}
        </p>

        {/* Logística: Buscar veículo vs Cliente leva */}
        <div className="pt-1 space-y-1">
          <span
            data-testid="schedule-card-pickup-badge"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
              isWorkshopPickup
                ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200'
                : 'border-border bg-surface-muted text-ink-secondary'
            }`}
          >
            <span>{isWorkshopPickup ? 'Oficina busca o veículo' : 'Cliente leva à oficina'}</span>
          </span>
          {isWorkshopPickup && schedule.pickup_address && (
            <p
              data-testid="schedule-card-pickup-address"
              className="text-[11px] font-medium text-amber-900 dark:text-amber-200 break-words"
            >
              Retirar em: {schedule.pickup_address}
            </p>
          )}
        </div>

        {schedule.notes && (
          <p className="text-[11px] text-ink-secondary italic pt-0.5 break-words">
            Obs.: {schedule.notes}
          </p>
        )}
      </div>

      {/* Botões de Ação com gap-2.5 */}
      <div className="pt-2.5 border-t border-border flex flex-wrap gap-2.5">
        {canConvert && (
          <Button
            type="button"
            variant="primary"
            data-testid="schedule-convert-os-button"
            onClick={() => onConvert(schedule)}
            className="flex-1 min-h-[48px] touch-manipulation"
          >
            Abrir OS
          </Button>
        )}

        <Button
          type="button"
          variant="secondary"
          data-testid="schedule-whatsapp-button"
          onClick={handleWhatsApp}
          className="flex-1 min-h-[48px] touch-manipulation"
        >
          <span className="inline-flex items-center justify-center gap-1.5">
            <SystemIcon name="whatsapp" className="h-4 w-4 text-whatsapp" />
            <span>WhatsApp</span>
          </span>
        </Button>

        {onEdit && (
          <Button
            type="button"
            variant="secondary"
            aria-label="Editar agendamento"
            data-testid="schedule-edit-button"
            onClick={() => onEdit(schedule)}
            className="min-h-[48px] min-w-[48px] px-3 shrink-0 touch-manipulation"
          >
            <SystemIcon name="sliders" className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
};
