import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { ScheduleResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { Button } from '../../../design-system';

interface ScheduleConvertModalProps {
  schedule: ScheduleResponse | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ScheduleConvertModal: React.FC<ScheduleConvertModalProps> = ({
  schedule,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !schedule) return null;

  const handleConvert = async () => {
    if (!activeUnit) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.convertScheduleToWorkOrder(activeUnit.id, schedule.id);
      onClose();
      onSuccess?.();
      navigate(`/ordens-servico/${res.work_order_id}`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao converter agendamento em Ordem de Serviço.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      data-testid="schedule-convert-confirm-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-surface-card p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <div className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden="true">⚡</span>
            <h3 className="text-lg font-bold text-ink-primary">
              Dar Entrada no Veículo e Abrir OS?
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-secondary hover:text-ink-primary text-xl font-bold"
          >
            ✕
          </button>
        </div>

        {errorMessage && (
          <div className="rounded-xl bg-status-danger/10 p-3 text-sm font-semibold text-status-danger">
            {errorMessage}
          </div>
        )}

        <div className="rounded-xl bg-surface-bg p-3.5 space-y-2 text-sm">
          <div>
            <span className="text-ink-secondary text-xs block">Cliente:</span>
            <strong className="text-ink-primary">{schedule.client_name}</strong>
          </div>
          <div>
            <span className="text-ink-secondary text-xs block">Veículo:</span>
            <strong className="text-ink-primary">
              {schedule.vehicle_model || 'Veículo avulso'}
              {schedule.vehicle_plate ? ` (${schedule.vehicle_plate})` : ''}
            </strong>
          </div>
          <div>
            <span className="text-ink-secondary text-xs block">Serviço Solicitado:</span>
            <p className="text-ink-primary font-medium">{schedule.service_description}</p>
          </div>
        </div>

        <p className="text-xs text-ink-secondary">
          Uma nova Ordem de Serviço será gerada herdando automaticamente os dados do cliente e
          do veículo, e o agendamento passará para status "No Pátio".
        </p>

        <div className="pt-2 flex gap-3">
          <Button
            type="button"
            variant="secondary"
            data-testid="schedule-convert-modal-cancel"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1"
          >
            Voltar
          </Button>

          <Button
            type="button"
            variant="primary"
            data-testid="schedule-convert-modal-confirm"
            onClick={handleConvert}
            disabled={isSubmitting}
            isLoading={isSubmitting}
            className="flex-1"
          >
            ⚡ Confirmar e Iniciar OS
          </Button>
        </div>
      </div>
    </div>
  );
};
