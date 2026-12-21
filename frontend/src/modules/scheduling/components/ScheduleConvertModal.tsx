import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type { ScheduleResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AlertBanner, BottomSheetModal, Button } from '../../../design-system';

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

  useEffect(() => {
    if (!isOpen) {
      setErrorMessage(null);
    }
  }, [isOpen, schedule?.id]);

  const handleSafeClose = () => {
    if (isSubmitting) return;
    setErrorMessage(null);
    onClose();
  };

  const handleConvert = async () => {
    if (!activeUnit || !schedule) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await apiClient.convertScheduleToWorkOrder(activeUnit.id, schedule.id);
      onClose();
      onSuccess?.();
      navigate(`/ordens-servico/${res.work_order_id}`);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Falha ao converter agendamento em Ordem de Serviço.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheetModal
      isOpen={Boolean(isOpen && schedule)}
      onClose={handleSafeClose}
      ariaLabelledBy="schedule-convert-modal-title"
      preventBackdropClose={isSubmitting}
      testId="schedule-convert-confirm-modal"
      className="max-h-[90vh] max-h-[90dvh] supports-[height:100dvh]:max-h-[90dvh] overflow-y-auto space-y-4"
    >
      {schedule && (
        <>
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
            <div className="flex items-center gap-2">
              <span className="text-2xl" aria-hidden="true"></span>
              <h2
                id="schedule-convert-modal-title"
                className="text-lg font-bold text-ink-primary"
              >
                Dar Entrada no Veículo e Abrir OS?
              </h2>
            </div>
            <button
              type="button"
              onClick={handleSafeClose}
              disabled={isSubmitting}
              aria-label="Fechar modal"
              className="min-h-[48px] min-w-[48px] -mr-2 flex items-center justify-center rounded-xl text-ink-secondary hover:text-ink-primary text-xl font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-50"
            >
              ✕
            </button>
          </div>

          {errorMessage && (
            <AlertBanner
              variant="danger"
              message={errorMessage}
              onClose={() => setErrorMessage(null)}
            />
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

          <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
            <Button
              type="button"
              variant="secondary"
              data-testid="schedule-convert-modal-cancel"
              onClick={handleSafeClose}
              disabled={isSubmitting}
              className="w-full sm:flex-1"
            >
              Voltar
            </Button>

            <Button
              type="button"
              variant="primary"
              data-testid="schedule-convert-modal-confirm"
              onClick={() => void handleConvert()}
              disabled={isSubmitting}
              isLoading={isSubmitting}
              className="w-full sm:flex-1"
            >
              Confirmar e Iniciar OS
            </Button>
          </div>
        </>
      )}
    </BottomSheetModal>
  );
};
