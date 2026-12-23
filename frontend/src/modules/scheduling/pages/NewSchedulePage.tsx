import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type { ClientResponse, SchedulePickupMode, VehicleResponse, VehicleType } from '../../../api/schema';
import {
  useAiFormFill,
  type AiFormFillValues,
} from '../../../core/ai/AiFormFillContext';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import {
  AlertBanner,
  BottomSheetModal,
  Button,
  Card,
  SkeletonCard,
  SystemIcon,
} from '../../../design-system';
import { getLocalISODate, normalizeLicensePlate } from '../../../utils/format';
import type { ScheduleServicePreset } from '../types';

const MOTO_SERVICE_PRESETS: ScheduleServicePreset[] = [
  { id: 'troca-oleo', label: 'Troca de Óleo', durationMinutes: 30 },
  { id: 'kit-relacao', label: 'Kit Relação', durationMinutes: 60 },
  { id: 'revisao-completa', label: 'Revisão Completa', durationMinutes: 120 },
  { id: 'pastilha-freio', label: 'Pastilha / Freio', durationMinutes: 45 },
  { id: 'pneu-moto', label: 'Pneu de Moto', durationMinutes: 30 },
  { id: 'embreagem-cabo', label: 'Embreagem / Cabo', durationMinutes: 60 },
  { id: 'eletrica-bateria', label: 'Elétrica / Bateria', durationMinutes: 60 },
  { id: 'suspensao-retentor', label: 'Suspensão / Retentor', durationMinutes: 90 },
];

const BORRACHARIA_SERVICE_PRESETS: ScheduleServicePreset[] = [
  { id: 'conserto-furo', label: 'Conserto de Furo', durationMinutes: 30 },
  { id: 'troca-pneus-balanceamento', label: 'Troca de Pneus + Balanceamento', durationMinutes: 60 },
  { id: 'alinhamento', label: 'Alinhamento', durationMinutes: 60 },
  { id: 'vulcanizacao', label: 'Vulcanização', durationMinutes: 90 },
  { id: 'rodizio-calibragem', label: 'Rodízio + Calibragem', durationMinutes: 30 },
];

const QUICK_DATE_OFFSETS = [
  { id: 'today', label: 'Hoje', days: 0 },
  { id: 'tomorrow', label: 'Amanhã', days: 1 },
  { id: 'plus-3', label: '+3 dias', days: 3 },
  { id: 'plus-7', label: '+7 dias', days: 7 },
  { id: 'plus-15', label: '+15 dias', days: 15 },
  { id: 'plus-30', label: '+30 dias', days: 30 },
] as const;

const DURATION_OPTIONS = [30, 45, 60, 90, 120] as const;

function addDaysFromToday(daysDelta: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysDelta);
  return getLocalISODate(date);
}

function isValidISODate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  return (
    parsed.getFullYear() === y &&
    parsed.getMonth() === m - 1 &&
    parsed.getDate() === d
  );
}

function snapDurationToOption(minutes: number): number {
  for (const option of DURATION_OPTIONS) {
    if (minutes <= option) return option;
  }
  return DURATION_OPTIONS[DURATION_OPTIONS.length - 1];
}

function splitBrandAndModel(
  rawModel: string,
  vehicleType: VehicleType
): { brand: string; model: string } {
  const cleaned = rawModel.trim().replace(/\s+/g, ' ');
  const parts = cleaned.split(' ');
  if (parts.length >= 2) {
    return {
      brand: parts[0],
      model: parts.slice(1).join(' '),
    };
  }
  return {
    brand: vehicleType === 'MOTORCYCLE' ? 'Moto' : 'Veículo',
    model: cleaned,
  };
}

export const NewSchedulePage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isMotoUnit = activeUnit?.slug === 'mecanica_motos';
  const dateFromQuery = searchParams.get('date');

  const [clients, setClients] = useState<ClientResponse[]>([]);
  const [vehicles, setVehicles] = useState<VehicleResponse[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [scheduledDate, setScheduledDate] = useState<string>(() =>
    isValidISODate(dateFromQuery) ? dateFromQuery : getLocalISODate()
  );
  const [scheduledTime, setScheduledTime] = useState<string>('09:00');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [serviceDescription, setServiceDescription] = useState<string>('');
  const [pickupMode, setPickupMode] = useState<SchedulePickupMode>('CLIENT_BRINGS');
  const [pickupAddress, setPickupAddress] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mismatchError, setMismatchError] = useState<string | null>(null);

  // Estado do Cadastro Rápido Inline (BottomSheetModal)
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState<boolean>(false);
  const [quickClientName, setQuickClientName] = useState<string>('');
  const [quickClientPhone, setQuickClientPhone] = useState<string>('');
  const [quickVehicleType, setQuickVehicleType] = useState<VehicleType>(() =>
    isMotoUnit ? 'MOTORCYCLE' : 'CAR'
  );
  const [quickVehiclePlate, setQuickVehiclePlate] = useState<string>('');
  const [quickVehicleModel, setQuickVehicleModel] = useState<string>('');
  const [quickCreatedClient, setQuickCreatedClient] = useState<ClientResponse | null>(null);
  const [quickCreateError, setQuickCreateError] = useState<string | null>(null);
  const [isQuickSubmitting, setIsQuickSubmitting] = useState<boolean>(false);

  // Sincroniza ?date=YYYY-MM-DD se a query mudar
  useEffect(() => {
    if (isValidISODate(dateFromQuery)) {
      setScheduledDate(dateFromQuery);
    }
  }, [dateFromQuery]);

  // Ajusta tipo padrão do veículo no cadastro rápido conforme unidade ativa
  useEffect(() => {
    if (!isQuickCreateOpen) {
      setQuickVehicleType(isMotoUnit ? 'MOTORCYCLE' : 'CAR');
    }
  }, [isMotoUnit, isQuickCreateOpen]);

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

  const quickDates = useMemo(
    () =>
      QUICK_DATE_OFFSETS.map((item) => ({
        ...item,
        isoDate: addDaysFromToday(item.days),
      })),
    []
  );

  const servicePresets = isMotoUnit ? MOTO_SERVICE_PRESETS : BORRACHARIA_SERVICE_PRESETS;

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

  const handleApplyServicePreset = (preset: ScheduleServicePreset) => {
    const trimmed = serviceDescription.trim();
    if (!trimmed) {
      setServiceDescription(preset.label);
      setDurationMinutes(snapDurationToOption(preset.durationMinutes));
      return;
    }

    const alreadyIncluded = trimmed.toLowerCase().includes(preset.label.toLowerCase());
    if (alreadyIncluded) {
      setDurationMinutes(snapDurationToOption(preset.durationMinutes));
      return;
    }

    setServiceDescription(`${trimmed} + ${preset.label}`);
    setDurationMinutes((prev) => snapDurationToOption(Math.max(prev, preset.durationMinutes) + 30));
  };

  const handleAiFormFill = useCallback(
    (values: AiFormFillValues): number => {
      let filledCount = 0;

      const rawPlate = values.license_plate;
      let matchedVehicle = false;
      if (rawPlate !== null && rawPlate !== undefined && String(rawPlate).trim() !== '') {
        const normalizedPlate = normalizeLicensePlate(String(rawPlate));
        if (normalizedPlate) {
          const foundVehicle =
            vehicles.find(
              (v) => normalizeLicensePlate(v.license_plate) === normalizedPlate
            ) ||
            vehicles.find((v) =>
              normalizeLicensePlate(v.license_plate).includes(normalizedPlate)
            );
          if (foundVehicle) {
            setSelectedVehicleId(foundVehicle.id);
            setSelectedClientId(foundVehicle.client_id);
            setMismatchError(null);
            matchedVehicle = true;
            filledCount += 1;
          }
        }
      }

      if (!matchedVehicle) {
        const rawClientName = values.client_name;
        if (
          rawClientName !== null &&
          rawClientName !== undefined &&
          String(rawClientName).trim() !== ''
        ) {
          const needle = String(rawClientName).trim().toLowerCase();
          const foundClient = clients.find(
            (c) =>
              c.full_name.toLowerCase().includes(needle) ||
              (c.nickname && c.nickname.toLowerCase().includes(needle))
          );
          if (foundClient) {
            setSelectedClientId(foundClient.id);
            setMismatchError(null);
            filledCount += 1;
          }
        }
      }

      const rawDate = values.scheduled_date;
      if (rawDate !== null && rawDate !== undefined && String(rawDate).trim() !== '') {
        const dateStr = String(rawDate).trim();
        if (isValidISODate(dateStr)) {
          setScheduledDate(dateStr);
          filledCount += 1;
        }
      }

      const rawTime = values.scheduled_time;
      if (rawTime !== null && rawTime !== undefined && String(rawTime).trim() !== '') {
        const timeMatch = String(rawTime)
          .trim()
          .match(/^(\d{1,2}):(\d{2})/);
        if (timeMatch) {
          const hh = Number(timeMatch[1]);
          const mm = Number(timeMatch[2]);
          if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
            setScheduledTime(
              `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
            );
            filledCount += 1;
          }
        }
      }

      const rawDuration = values.estimated_duration_minutes;
      if (
        rawDuration !== null &&
        rawDuration !== undefined &&
        String(rawDuration).trim() !== ''
      ) {
        const parsed = Number(rawDuration);
        if (Number.isFinite(parsed) && parsed > 0) {
          setDurationMinutes(snapDurationToOption(parsed));
          filledCount += 1;
        }
      }

      const rawServiceDesc = values.service_description;
      if (
        rawServiceDesc !== null &&
        rawServiceDesc !== undefined &&
        String(rawServiceDesc).trim() !== ''
      ) {
        setServiceDescription(String(rawServiceDesc).trim());
        filledCount += 1;
      }

      const rawNotes = values.notes;
      if (rawNotes !== null && rawNotes !== undefined && String(rawNotes).trim() !== '') {
        setNotes(String(rawNotes).trim());
        filledCount += 1;
      }

      return filledCount;
    },
    [clients, vehicles]
  );

  useAiFormFill('schedule_new', handleAiFormFill);

  const handleOpenQuickCreate = () => {
    setQuickCreateError(null);
    setQuickCreatedClient(null);
    setQuickVehicleType(isMotoUnit ? 'MOTORCYCLE' : 'CAR');
    setIsQuickCreateOpen(true);
  };

  const handleCloseQuickCreate = () => {
    if (isQuickSubmitting) return;
    setIsQuickCreateOpen(false);
    setQuickCreateError(null);
    setQuickClientName('');
    setQuickClientPhone('');
    setQuickVehiclePlate('');
    setQuickVehicleModel('');
    setQuickCreatedClient(null);
  };

  const handleQuickCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickCreateError(null);

    const name = quickClientName.trim();
    const phone = quickClientPhone.trim();
    const plate = normalizeLicensePlate(quickVehiclePlate);
    const rawModel = quickVehicleModel.trim();
    const wantsVehicle = Boolean(plate || rawModel);

    if (!quickCreatedClient) {
      if (!name) {
        setQuickCreateError('Informe o nome completo do cliente.');
        return;
      }
      if (!phone) {
        setQuickCreateError('Informe o telefone ou WhatsApp do cliente.');
        return;
      }
    }

    if (wantsVehicle && (!plate || !rawModel)) {
      setQuickCreateError(
        `Para cadastrar ${
          quickVehicleType === 'MOTORCYCLE' ? 'a moto' : 'o veículo'
        }, informe tanto a placa quanto o modelo.`
      );
      return;
    }

    setIsQuickSubmitting(true);
    try {
      let targetClient = quickCreatedClient;
      if (!targetClient) {
        targetClient = await apiClient.createClient({
          full_name: name,
          phone,
        });
        setQuickCreatedClient(targetClient);
        setClients((prev) => [targetClient!, ...prev.filter((c) => c.id !== targetClient!.id)]);
        setSelectedClientId(targetClient.id);
        setSelectedVehicleId('');
        setMismatchError(null);
      }

      if (wantsVehicle) {
        const { brand, model } = splitBrandAndModel(rawModel, quickVehicleType);
        const createdVehicle = await apiClient.createVehicle({
          client_id: targetClient.id,
          license_plate: plate,
          vehicle_type: quickVehicleType,
          brand,
          model,
        });
        setVehicles((prev) => [
          createdVehicle,
          ...prev.filter((v) => v.id !== createdVehicle.id),
        ]);
        setSelectedClientId(targetClient.id);
        setSelectedVehicleId(createdVehicle.id);
        setMismatchError(null);
      }

      setIsQuickCreateOpen(false);
      setQuickClientName('');
      setQuickClientPhone('');
      setQuickVehiclePlate('');
      setQuickVehicleModel('');
      setQuickCreatedClient(null);
      setQuickCreateError(null);
    } catch (err: unknown) {
      setQuickCreateError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Não foi possível concluir o cadastro rápido.'
      );
    } finally {
      setIsQuickSubmitting(false);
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
        pickup_mode: pickupMode,
        pickup_address:
          pickupMode === 'WORKSHOP_PICKUP' ? pickupAddress.trim() || null : null,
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
      title={isMotoUnit ? 'Novo Serviço de Moto' : 'Novo Agendamento'}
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
            className="w-full sm:flex-1 min-h-[56px] touch-manipulation"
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
            className={`w-full sm:flex-1 min-h-[56px] touch-manipulation ${
              isMotoUnit
                ? '!bg-amber-600 hover:!bg-amber-700 active:!bg-amber-800 !text-white !border-amber-700/20'
                : ''
            }`}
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

          {isMotoUnit && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-300/80 dark:border-amber-500/35 bg-unit-mecanica-light dark:bg-amber-500/15 px-3.5 py-2.5 text-xs font-semibold text-amber-950 dark:text-amber-100">
              <SystemIcon name="motorcycle" className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0" />
              <span>Agendamento na unidade Mecânica de Motos</span>
            </div>
          )}

          <Card className="space-y-4 p-4 overflow-x-hidden">
            {/* Cliente e Veículo */}
            <div className="space-y-3 min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                {/* Seleção de Cliente */}
                <div className="min-w-0">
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
                    className="w-full max-w-full min-w-0 min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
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

                {/* Seleção de Veículo / Moto */}
                <div className="min-w-0">
                  <label
                    htmlFor="schedule-vehicle"
                    className="block text-sm font-bold text-ink-primary mb-1"
                  >
                    {isMotoUnit ? 'Moto / Veículo do Cliente (opcional)' : 'Veículo do Cliente (opcional)'}
                  </label>
                  <select
                    id="schedule-vehicle"
                    data-testid="schedule-vehicle-select"
                    aria-invalid={Boolean(mismatchError)}
                    value={selectedVehicleId}
                    onChange={(e) => handleVehicleChange(e.target.value)}
                    className={`w-full max-w-full min-w-0 min-h-[48px] rounded-xl border bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15 ${
                      mismatchError ? 'border-status-danger-border' : 'border-border-strong'
                    }`}
                  >
                    <option value="">
                      {isMotoUnit
                        ? 'Nenhuma moto / Atendimento avulso'
                        : 'Nenhum veículo / Atendimento avulso'}
                    </option>
                    {selectedClientId ? (
                      <>
                        {clientVehicles.length > 0 && (
                          <optgroup
                            label={isMotoUnit ? 'Motos / veículos deste cliente' : 'Veículos deste cliente'}
                          >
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

              {/* Ação compacta de Cadastro Rápido Inline */}
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  data-testid="schedule-quick-create-toggle"
                  onClick={handleOpenQuickCreate}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold touch-manipulation transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                    isMotoUnit
                      ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/25'
                      : 'border-border-strong bg-surface-muted text-ink-primary hover:bg-surface-bg'
                  }`}
                >
                  <SystemIcon name="user-plus" className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {isMotoUnit
                      ? '+ Cadastrar novo cliente / moto aqui'
                      : '+ Cadastrar novo cliente / veículo aqui'}
                  </span>
                </button>
              </div>
            </div>

            {/* Data e Horário */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
              <div className="min-w-0">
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
                  className="w-full max-w-full min-w-0 box-border min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary tabular-nums dark:[color-scheme:dark] transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  required
                />
              </div>

              <div className="min-w-0">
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
                  className="w-full max-w-full min-w-0 box-border min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary tabular-nums dark:[color-scheme:dark] transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  required
                />
              </div>
            </div>

            {/* Chips de Datas Futuras Rápidas */}
            <div>
              <span className="block text-xs font-semibold text-ink-secondary mb-1.5">
                Datas rápidas:
              </span>
              <div
                data-testid="schedule-quick-dates"
                className="grid grid-cols-3 sm:grid-cols-6 gap-2"
              >
                {quickDates.map((chip) => {
                  const isSelected = scheduledDate === chip.isoDate;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={isSelected}
                      data-testid={`schedule-quick-date-${chip.id}`}
                      onClick={() => setScheduledDate(chip.isoDate)}
                      className={`min-h-[44px] touch-manipulation rounded-xl border px-2 py-1 text-xs font-bold tabular-nums transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                        isSelected
                          ? isMotoUnit
                            ? 'border-amber-600 dark:border-amber-500 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200'
                            : 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                          : 'border-border-strong bg-surface-card text-ink-secondary hover:bg-surface-bg'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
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
                    className={`min-h-[48px] touch-manipulation rounded-xl border px-2 py-1 text-xs font-bold tabular-nums transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                      scheduledTime === chip.time
                        ? isMotoUnit
                          ? 'border-amber-600 dark:border-amber-500 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200'
                          : 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                        : 'border-border-strong bg-surface-card text-ink-secondary hover:bg-surface-bg'
                    }`}
                  >
                    {chip.time}
                  </button>
                ))}
              </div>
            </div>

            {/* Chips de Serviços Rápidos por Unidade */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-ink-secondary">
                  {isMotoUnit ? 'Serviços rápidos de moto:' : 'Serviços rápidos de borracharia:'}
                </span>
                <span className="text-[11px] text-ink-secondary">
                  Toque para adicionar
                </span>
              </div>
              <div
                data-testid="schedule-service-presets"
                className="flex flex-wrap gap-2"
              >
                {servicePresets.map((preset) => {
                  const isSelected = serviceDescription
                    .toLowerCase()
                    .includes(preset.label.toLowerCase());
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isSelected}
                      data-testid={`schedule-service-preset-${preset.id}`}
                      onClick={() => handleApplyServicePreset(preset)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold touch-manipulation transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                        isSelected
                          ? isMotoUnit
                            ? 'border-amber-600 dark:border-amber-500 bg-amber-50 dark:bg-amber-500/15 text-amber-950 dark:text-amber-100'
                            : 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                          : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-bg'
                      }`}
                    >
                      <span>{preset.label}</span>
                      <span className="text-[11px] font-medium text-ink-secondary tabular-nums">
                        ({preset.durationMinutes}m)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duração Estimada */}
            <div className="min-w-0">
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
                className="w-full max-w-full min-w-0 min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary tabular-nums transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              >
                <option value={30}>30 minutos (serviço rápido, óleo, furo, calibragem)</option>
                <option value={45}>45 minutos (freios, pastilhas, ajustes)</option>
                <option value={60}>1 hora (kit relação, troca de pneus, alinhamento)</option>
                <option value={90}>1h 30min (suspensão, retentor, vulcanização)</option>
                <option value={120}>2 horas (revisão completa, serviço extenso)</option>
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
                placeholder={
                  isMotoUnit
                    ? 'Descreva o serviço da moto (ex.: Troca de óleo + Kit relação CG 160)...'
                    : 'Descreva o que o cliente solicitou (ex.: Troca de 2 pneus dianteiros e alinhamento)...'
                }
                className="w-full rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                required
              />
            </div>

            {/* Entrega / Retirada do Veículo */}
            <div className="space-y-2">
              <span
                id="schedule-pickup-mode-label"
                className="block text-sm font-bold text-ink-primary"
              >
                Como o {isMotoUnit ? 'veículo/moto' : 'veículo'} vai chegar à oficina? *
              </span>
              <div
                role="group"
                aria-labelledby="schedule-pickup-mode-label"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <button
                  type="button"
                  aria-pressed={pickupMode === 'CLIENT_BRINGS'}
                  data-testid="schedule-pickup-CLIENT_BRINGS"
                  onClick={() => setPickupMode('CLIENT_BRINGS')}
                  className={`min-h-[52px] rounded-xl border p-3 text-left transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                    pickupMode === 'CLIENT_BRINGS'
                      ? 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                      : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-bg'
                  }`}
                >
                  <span className="block text-sm font-bold">
                    Cliente leva à oficina {pickupMode === 'CLIENT_BRINGS' ? '✓' : ''}
                  </span>
                  <span className="block text-[11px] text-ink-secondary">
                    O cliente traz no horário marcado
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={pickupMode === 'WORKSHOP_PICKUP'}
                  data-testid="schedule-pickup-WORKSHOP_PICKUP"
                  onClick={() => setPickupMode('WORKSHOP_PICKUP')}
                  className={`min-h-[52px] rounded-xl border p-3 text-left transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                    pickupMode === 'WORKSHOP_PICKUP'
                      ? 'border-amber-600 dark:border-amber-500 bg-amber-50 dark:bg-amber-500/20 text-amber-950 dark:text-amber-100'
                      : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-bg'
                  }`}
                >
                  <span className="block text-sm font-bold">
                    Oficina busca o veículo {pickupMode === 'WORKSHOP_PICKUP' ? '✓' : ''}
                  </span>
                  <span className="block text-[11px] text-ink-secondary">
                    Equipe precisa ir buscar no local
                  </span>
                </button>
              </div>

              {pickupMode === 'WORKSHOP_PICKUP' && (
                <div>
                  <label
                    htmlFor="schedule-pickup-address"
                    className="block text-xs font-semibold text-ink-secondary mb-1"
                  >
                    Endereço / Referência para retirada (opcional)
                  </label>
                  <input
                    id="schedule-pickup-address"
                    type="text"
                    data-testid="schedule-pickup-address-input"
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    placeholder="Ex.: Rua das Flores, 240 — Centro (portão azul)"
                    className="w-full min-h-[48px] rounded-xl border border-amber-300 dark:border-amber-500/40 bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              )}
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

      {/* Modal Bottom Sheet de Cadastro Rápido Inline (Cliente + Moto/Veículo) */}
      <BottomSheetModal
        isOpen={isQuickCreateOpen}
        onClose={handleCloseQuickCreate}
        title={isMotoUnit ? 'Cadastro Rápido — Cliente e Moto' : 'Cadastro Rápido — Cliente e Veículo'}
        testId="schedule-quick-create-modal"
        preventBackdropClose={isQuickSubmitting}
      >
        <form onSubmit={handleQuickCreateSubmit} noValidate className="space-y-4">
          {quickCreateError && (
            <AlertBanner
              variant="danger"
              message={quickCreateError}
              onClose={() => setQuickCreateError(null)}
            />
          )}

          {quickCreatedClient && (
            <div className="rounded-xl border border-status-success-border bg-status-success-bg px-3 py-2 text-xs font-medium text-status-success-text">
              Cliente <strong>{quickCreatedClient.full_name}</strong> já cadastrado e selecionado. Corrija os dados do veículo abaixo ou feche para continuar.
            </div>
          )}

          {/* Dados do Cliente */}
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
              Dados do Cliente
            </p>

            <div>
              <label
                htmlFor="quick-client-name"
                className="block text-xs font-bold text-ink-primary mb-1"
              >
                Nome Completo *
              </label>
              <input
                id="quick-client-name"
                type="text"
                data-testid="quick-client-name-input"
                value={quickClientName}
                onChange={(e) => setQuickClientName(e.target.value)}
                disabled={Boolean(quickCreatedClient) || isQuickSubmitting}
                placeholder="Ex.: João Pedro Santos"
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15 disabled:bg-surface-muted disabled:text-ink-secondary"
                required
              />
            </div>

            <div>
              <label
                htmlFor="quick-client-phone"
                className="block text-xs font-bold text-ink-primary mb-1"
              >
                Telefone / WhatsApp *
              </label>
              <input
                id="quick-client-phone"
                type="tel"
                data-testid="quick-client-phone-input"
                value={quickClientPhone}
                onChange={(e) => setQuickClientPhone(e.target.value)}
                disabled={Boolean(quickCreatedClient) || isQuickSubmitting}
                placeholder="(11) 99999-8888"
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary tabular-nums transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15 disabled:bg-surface-muted disabled:text-ink-secondary"
                required
              />
            </div>
          </div>

          {/* Dados da Moto / Veículo (opcional) */}
          <div className="space-y-3 border-t border-border pt-3">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
              {isMotoUnit ? 'Moto / Veículo (opcional)' : 'Veículo (opcional)'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="quick-vehicle-type"
                  className="block text-xs font-bold text-ink-primary mb-1"
                >
                  Tipo
                </label>
                <select
                  id="quick-vehicle-type"
                  data-testid="quick-vehicle-type-select"
                  value={quickVehicleType}
                  onChange={(e) => setQuickVehicleType(e.target.value as VehicleType)}
                  disabled={isQuickSubmitting}
                  className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                >
                  <option value="MOTORCYCLE">Moto</option>
                  <option value="CAR">Carro</option>
                  <option value="TRUCK_BUS">Caminhão / Ônibus</option>
                  <option value="TRACTOR_AGRI">Trator / Agrícola</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="quick-vehicle-plate"
                  className="block text-xs font-bold text-ink-primary mb-1"
                >
                  Placa
                </label>
                <input
                  id="quick-vehicle-plate"
                  type="text"
                  data-testid="quick-vehicle-plate-input"
                  value={quickVehiclePlate}
                  onChange={(e) => setQuickVehiclePlate(normalizeLicensePlate(e.target.value))}
                  disabled={isQuickSubmitting}
                  placeholder="ABC1D23"
                  maxLength={10}
                  className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 font-mono text-[16px] sm:text-sm uppercase text-ink-primary tabular-nums transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="quick-vehicle-model"
                className="block text-xs font-bold text-ink-primary mb-1"
              >
                Marca e Modelo
              </label>
              <input
                id="quick-vehicle-model"
                type="text"
                data-testid="quick-vehicle-model-input"
                value={quickVehicleModel}
                onChange={(e) => setQuickVehicleModel(e.target.value)}
                disabled={isQuickSubmitting}
                placeholder={
                  quickVehicleType === 'MOTORCYCLE'
                    ? 'Ex.: Honda CG 160 Titan'
                    : 'Ex.: Volkswagen Gol 1.6'
                }
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            </div>
          </div>

          {/* Ações do Modal */}
          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCloseQuickCreate}
              disabled={isQuickSubmitting}
              className="w-full sm:flex-1 min-h-[48px] touch-manipulation"
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              variant="primary"
              data-testid="quick-create-submit-button"
              isLoading={isQuickSubmitting}
              disabled={isQuickSubmitting}
              className={`w-full sm:flex-1 min-h-[48px] touch-manipulation ${
                isMotoUnit
                  ? '!bg-amber-600 hover:!bg-amber-700 active:!bg-amber-800 !text-white !border-amber-700/20'
                  : ''
              }`}
            >
              Salvar e Selecionar
            </Button>
          </div>
        </form>
      </BottomSheetModal>
    </AppShell>
  );
};
