import React from 'react';
import type { ScheduleResponse, ScheduleStatus } from '../../../api/schema';
import { Button } from '../../../design-system';

interface ScheduleCardProps {
  schedule: ScheduleResponse;
  unitName?: string;
  onConvert: (schedule: ScheduleResponse) => void;
  onEdit?: (schedule: ScheduleResponse) => void;
}

const STATUS_CONFIG: Record<
  ScheduleStatus,
  { label: string; badgeClass: string }
> = {
  SCHEDULED: {
    label: 'Marcado',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-300',
  },
  CONFIRMED: {
    label: 'Confirmado',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-300',
  },
  IN_ATTENDANCE: {
    label: 'No Pátio / Em Atendimento',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  COMPLETED: {
    label: 'Finalizado',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-300',
  },
  CANCELED: {
    label: 'Cancelado',
    badgeClass: 'bg-gray-100 text-gray-700 border-gray-300',
  },
  NO_SHOW: {
    label: 'Não Compareceu',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-300',
  },
};

export const ScheduleCard: React.FC<ScheduleCardProps> = ({
  schedule,
  unitName = 'oficina',
  onConvert,
  onEdit,
}) => {
  const statusInfo = STATUS_CONFIG[schedule.status] || {
    label: schedule.status,
    badgeClass: 'bg-gray-100 text-gray-700 border-gray-300',
  };

  const handleWhatsApp = () => {
    const cleanPhone = schedule.client_phone ? schedule.client_phone.replace(/\D/g, '') : '';
    const message = encodeURIComponent(
      `Olá, ${schedule.client_name}! Lembrando do seu agendamento na ${unitName}:\n` +
        `⏰ Horário marcado: ${schedule.scheduled_time}\n` +
        `🚗 Veículo: ${schedule.vehicle_model || ''} (${schedule.vehicle_plate || 'veículo'})\n` +
        `🛠️ Serviço: ${schedule.service_description}\n\n` +
        `Nossa equipe e o elevador já estão reservados para recebê-lo. Te aguardamos!`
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
      className="rounded-2xl border-2 border-border-strong bg-surface-card p-4 shadow-sm space-y-3 transition-all hover:border-brand-primary"
    >
      {/* Horário e Badge de Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
        <span
          data-testid="schedule-card-time"
          className="text-base font-black text-ink-primary flex items-center gap-1.5"
        >
          <span aria-hidden="true">⏰</span>
          <span>{schedule.scheduled_time} ({schedule.estimated_duration_minutes} min)</span>
        </span>

        <span
          data-testid="schedule-card-status"
          className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${statusInfo.badgeClass}`}
        >
          {statusInfo.label}
        </span>
      </div>

      {/* Dados do Veículo e Cliente */}
      <div className="space-y-1 text-sm">
        <div data-testid="schedule-card-vehicle" className="font-bold text-ink-primary flex items-center gap-1.5">
          <span aria-hidden="true">🚗</span>
          <span>
            {schedule.vehicle_model || 'Veículo avulso'}
            {schedule.vehicle_plate ? ` (Placa: ${schedule.vehicle_plate})` : ''}
          </span>
        </div>

        <div data-testid="schedule-card-client" className="text-xs text-ink-secondary flex flex-wrap items-center gap-2">
          <span>👤 {schedule.client_name}</span>
          {schedule.client_phone && <span>📞 {schedule.client_phone}</span>}
        </div>

        <p data-testid="schedule-card-service" className="text-xs text-ink-primary font-medium pt-1">
          🛠️ {schedule.service_description}
        </p>

        {schedule.notes && (
          <p className="text-[11px] text-ink-secondary italic pt-0.5">
            Obs.: {schedule.notes}
          </p>
        )}
      </div>

      {/* Botões de Ação com gap-3 */}
      <div className="pt-2 border-t border-border flex flex-wrap gap-3">
        {canConvert && (
          <Button
            type="button"
            variant="primary"
            data-testid="schedule-convert-os-button"
            onClick={() => onConvert(schedule)}
            className="flex-1 min-h-[48px]"
          >
            ⚡ Abrir OS
          </Button>
        )}

        <Button
          type="button"
          variant="secondary"
          data-testid="schedule-whatsapp-button"
          onClick={handleWhatsApp}
          className="flex-1 min-h-[48px]"
        >
          📲 WhatsApp
        </Button>

        {onEdit && (
          <Button
            type="button"
            variant="secondary"
            aria-label="Editar agendamento"
            data-testid="schedule-edit-button"
            onClick={() => onEdit(schedule)}
            className="min-h-[48px] min-w-[48px] px-3 shrink-0"
          >
            ✏️
          </Button>
        )}
      </div>
    </div>
  );
};
