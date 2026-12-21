import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type { ClientResponse, VehicleResponse } from '../../../api/schema';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, Button, Card, SkeletonCard } from '../../../design-system';
import { getLocalISODate } from '../../../utils/format';

export const NewSchedulePage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [clients, setClients] = useState<ClientResponse[]>([]);
  const [vehicles, setVehicles] = useState<VehicleResponse[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [scheduledDate, setScheduledDate] = useState<string>(() => getLocalISODate());
  const [scheduledTime, setScheduledTime] = useState<string>('09:00');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [serviceDescription, setServiceDescription] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mismatchError, setMismatchError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadData() {
      setIsLoading(true);
      try {
        const [clientsRes, vehiclesRes] = await Promise.all([
          apiClient.listClients({ page_size: 100 }),
          apiClient.listVehicles({ page_size: 100 }),
        ]);
        if (!mounted) return;
        setClients(clientsRes.items || []);
        setVehicles(vehiclesRes.items || []);
      } catch (err: unknown) {
        if (!mounted) return;
        setErrorMessage(
          err instanceof ApiError
            ? err.message
            : err instanceof Error
            ? err.message
            : 'Falha ao carregar clientes e veículos.'
        );
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    void loadData();
    return () => {
      mounted = false;
    };
  }, []);

  // Veículos filtrados para o cliente selecionado
  const clientVehicles = vehicles.filter((v) => v.client_id === selectedClientId);
  const otherVehicles = vehicles.filter((v) => v.client_id !== selectedClientId);

  const handleClientChange = (clientId: string) => {
    setSelectedClientId(clientId);
    if (selectedVehicleId) {
      const currentVehicle = vehicles.find((v) => v.id === selectedVehicleId);
      if (currentVehicle && currentVehicle.client_id !== clientId) {
        setMismatchError('O veículo selecionado não pertence ao cliente informado.');
      } else {
        setMismatchError(null);
      }
    } else {
      setMismatchError(null);
    }
  };

  const handleVehicleChange = (vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    if (!vehicleId) {
      setMismatchError(null);
      return;
    }
    const vehicle = vehicles.find((v) => v.id === vehicleId);
    if (vehicle && !selectedClientId) {
      setSelectedClientId(vehicle.client_id);
      setMismatchError(null);
      return;
    }
    if (vehicle && selectedClientId && vehicle.client_id !== selectedClientId) {
      setMismatchError('O veículo selecionado não pertence ao cliente informado.');
    } else {
      setMismatchError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    if (!selectedClientId) {
      setErrorMessage('Selecione o cliente para o agendamento.');
      return;
    }
    if (!serviceDescription.trim()) {
      setErrorMessage('Informe a descrição do serviço solicitado.');
      return;
    }
    if (mismatchError) {
      setErrorMessage('Corrija o vínculo entre cliente e veículo antes de salvar.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.createSchedule(activeUnit.id, {
        client_id: selectedClientId,
        vehicle_id: selectedVehicleId || undefined,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        estimated_duration_minutes: durationMinutes,
        service_description: serviceDescription.trim(),
        notes: notes.trim() || undefined,
      });
      navigate('/agendamentos');
    } catch (err: unknown) {
      if (
        (err instanceof ApiError &&
          (err.code === 'VEHICLE_CLIENT_MISMATCH' || err.message.includes('MISMATCH'))) ||
        (err instanceof Error && err.message.includes('MISMATCH'))
      ) {
        setMismatchError('O veículo selecionado não pertence ao cliente informado.');
      }
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Falha ao salvar agendamento.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Novo Agendamento"
      backTo="/agendamentos"
      showBottomNav={false}
      bottomAction={
        <div className="flex flex-col-reverse sm:flex-row gap-3">
          <Button
            type="button"
            variant="secondary"
            data-testid="schedule-form-cancel-button"
            onClick={() => navigate('/agendamentos')}
            disabled={isSubmitting}
            className="w-full sm:flex-1 min-h-[56px]"
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            form="new-schedule-form"
            variant="primary"
            data-testid="schedule-form-submit-button"
            disabled={isSubmitting || isLoading}
            isLoading={isSubmitting}
            className="w-full sm:flex-1 min-h-[56px]"
          >
            Salvar Agendamento
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <form id="new-schedule-form" noValidate onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <AlertBanner
              variant="danger"
              message={errorMessage}
              onClose={() => setErrorMessage(null)}
            />
          )}

          {mismatchError && (
            <AlertBanner
              variant="danger"
              testId="schedule-mismatch-alert"
              message={mismatchError}
            />
          )}

          <Card className="space-y-4 p-4">
            {/* Cliente e Veículo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Seleção de Cliente */}
              <div>
                <label
                  htmlFor="schedule-client"
                  className="block text-sm font-bold text-ink-primary mb-1"
                >
                  Cliente *
                </label>
                <select
                  id="schedule-client"
                  data-testid="schedule-client-select"
                  value={selectedClientId}
                  onChange={(e) => handleClientChange(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  required
                >
                  <option value="">Selecione um cliente...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.phone})
                    </option>
                  ))}
                </select>
              </div>

              {/* Seleção de Veículo */}
              <div>
                <label
                  htmlFor="schedule-vehicle"
                  className="block text-sm font-bold text-ink-primary mb-1"
                >
                  Veículo do Cliente (opcional)
                </label>
                <select
                  id="schedule-vehicle"
                  data-testid="schedule-vehicle-select"
                  aria-invalid={Boolean(mismatchError)}
                  value={selectedVehicleId}
                  onChange={(e) => handleVehicleChange(e.target.value)}
                  className={`w-full min-h-[48px] rounded-xl border bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15 ${
                    mismatchError ? 'border-status-danger-border' : 'border-border-strong'
                  }`}
                >
                  <option value="">Nenhum veículo / Atendimento avulso</option>
                  {selectedClientId ? (
                    <>
                      {clientVehicles.length > 0 && (
                        <optgroup label="Veículos deste cliente">
                          {clientVehicles.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.model} — {v.license_plate}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {otherVehicles.length > 0 && (
                        <optgroup label="Outros veículos cadastrados">
                          {otherVehicles.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.model} — {v.license_plate} (Outro cliente)
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </>
                  ) : (
                    vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.model} — {v.license_plate}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Data e Horário */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="schedule-date"
                  className="block text-sm font-bold text-ink-primary mb-1"
                >
                  Data *
                </label>
                <input
                  id="schedule-date"
                  type="date"
                  data-testid="schedule-date-input"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="schedule-time"
                  className="block text-sm font-bold text-ink-primary mb-1"
                >
                  Horário *
                </label>
                <input
                  id="schedule-time"
                  type="time"
                  data-testid="schedule-time-input"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  required
                />
              </div>
            </div>

            {/* Chips Rápidos de Horário */}
            <div>
              <span className="block text-xs font-semibold text-ink-secondary mb-1.5">
                Horários rápidos:
              </span>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { time: '08:00', testId: 'schedule-time-chip-0800' },
                  { time: '09:00', testId: 'schedule-time-chip-0900' },
                  { time: '10:00', testId: 'schedule-time-chip-1000' },
                  { time: '14:00', testId: 'schedule-time-chip-1400' },
                ].map((chip) => (
                  <button
                    key={chip.time}
                    type="button"
                    aria-pressed={scheduledTime === chip.time}
                    data-testid={chip.testId}
                    onClick={() => setScheduledTime(chip.time)}
                    className={`min-h-[48px] touch-manipulation rounded-xl border px-2 py-1 text-xs font-bold tabular-nums transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                      scheduledTime === chip.time
                        ? 'border-brand-primary bg-brand-light text-brand-primary'
                        : 'border-border-strong bg-surface-card text-ink-secondary hover:bg-surface-bg'
                    }`}
                  >
                    {chip.time}
                  </button>
                ))}
              </div>
            </div>

            {/* Duração Estimada */}
            <div>
              <label
                htmlFor="schedule-duration"
                className="block text-sm font-bold text-ink-primary mb-1"
              >
                Duração Estimada
              </label>
              <select
                id="schedule-duration"
                data-testid="schedule-duration-select"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              >
                <option value={30}>30 minutos (conserto simples, calibragem)</option>
                <option value={60}>1 hora (troca de 2 pneus, alinhamento)</option>
                <option value={120}>2 horas (revisão geral, suspensão, 4 pneus)</option>
              </select>
            </div>

            {/* Descrição do Serviço */}
            <div>
              <label
                htmlFor="schedule-service-description"
                className="block text-sm font-bold text-ink-primary mb-1"
              >
                Descrição do Serviço Solicitado *
              </label>
              <textarea
                id="schedule-service-description"
                rows={3}
                data-testid="schedule-service-description-input"
                value={serviceDescription}
                onChange={(e) => setServiceDescription(e.target.value)}
                placeholder="Descreva o que o cliente solicitou (ex.: Troca de 2 pneus dianteiros e alinhamento)..."
                className="w-full rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                required
              />
            </div>

            {/* Observações Internas */}
            <div>
              <label
                htmlFor="schedule-notes"
                className="block text-sm font-bold text-ink-primary mb-1"
              >
                Observações da Oficina (opcional)
              </label>
              <textarea
                id="schedule-notes"
                rows={2}
                data-testid="schedule-notes-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Avisar caso precise de peça encomendada, cliente quer pagar no Pix..."
                className="w-full rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            </div>
          </Card>
        </form>
      )}
    </AppShell>
  );
};
