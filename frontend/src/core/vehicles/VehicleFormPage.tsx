import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import type { ClientResponse, VehicleType } from '../../api/schema';
import {
  AlertBanner,
  Button,
  PlateInput,
  SkeletonCard,
  TextField,
} from '../../design-system';
import { normalizeLicensePlate, triggerHapticFeedback } from '../../utils/format';
import { useAiFormFill, type AiFormFillValues } from '../ai/AiFormFillContext';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../layout/AppShell';
import { useUnit } from '../units/UnitContext';

const VALID_VEHICLE_TYPES: readonly VehicleType[] = [
  'CAR',
  'MOTORCYCLE',
  'TRUCK_BUS',
  'TRACTOR_AGRI',
];

const VEHICLE_TYPES: { type: VehicleType; icon: string; label: string }[] = [
  { type: 'CAR', icon: '', label: 'Carro' },
  { type: 'MOTORCYCLE', icon: '', label: 'Moto' },
  { type: 'TRUCK_BUS', icon: '', label: 'Caminhão / Ônibus' },
  { type: 'TRACTOR_AGRI', icon: '', label: 'Trator / Agrícola' },
];

const BRAND_SUGGESTIONS: Record<VehicleType, string[]> = {
  MOTORCYCLE: ['Honda', 'Yamaha', 'Suzuki', 'Haojue', 'Shineray'],
  CAR: ['VW', 'Fiat', 'Chevrolet', 'Ford', 'Toyota', 'Hyundai'],
  TRUCK_BUS: ['Mercedes-Benz', 'Volksw. Caminhões', 'Scania', 'Volvo', 'Iveco'],
  TRACTOR_AGRI: ['Massey Ferguson', 'Valtra', 'John Deere', 'New Holland'],
};

const COLOR_SUGGESTIONS = ['Prata', 'Preto', 'Branco', 'Vermelho'];

export const VehicleFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const [searchParams] = useSearchParams();
  const preselectedClientId = searchParams.get('client_id') || '';

  const { showToast } = useAuth();
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const defaultType: VehicleType =
    activeUnit?.slug === 'mecanica_motos' ? 'MOTORCYCLE' : 'CAR';

  const [clientsList, setClientsList] = useState<ClientResponse[]>([]);
  const [clientId, setClientId] = useState<string>(preselectedClientId);
  const [vehicleType, setVehicleType] = useState<VehicleType>(defaultType);
  const [licensePlate, setLicensePlate] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [color, setColor] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const initForm = async () => {
      setIsLoadingData(true);
      try {
        const clientsRes = await apiClient.listClients({ page: 1, page_size: 100 });
        if (!mounted) return;
        setClientsList(clientsRes.items);

        if (isEditing && id) {
          const veh = await apiClient.getVehicle(id);
          if (!mounted) return;
          setClientId(veh.client_id);
          setVehicleType(veh.vehicle_type);
          setLicensePlate(veh.license_plate);
          setBrand(veh.brand);
          setModel(veh.model);
          setYear(veh.year ? String(veh.year) : '');
          setColor(veh.color || '');
          setNotes(veh.notes || '');
          setIsActive(veh.is_active);
        }
      } catch (err) {
        if (mounted) {
          setErrorBanner(
            err instanceof ApiError
              ? err.message
              : 'Não foi possível carregar os dados do veículo.'
          );
        }
      } finally {
        if (mounted) setIsLoadingData(false);
      }
    };
    void initForm();
    return () => {
      mounted = false;
    };
  }, [id, isEditing, preselectedClientId]);

  const handleAiFormFill = useCallback(
    (values: AiFormFillValues): number => {
      let filledCount = 0;

      const rawClientName = values.client_name;
      if (
        rawClientName !== null &&
        rawClientName !== undefined &&
        String(rawClientName).trim() !== ''
      ) {
        const needle = String(rawClientName).trim().toLowerCase();
        const foundClient = clientsList.find(
          (c) =>
            c.full_name.toLowerCase().includes(needle) ||
            (c.nickname && c.nickname.toLowerCase().includes(needle))
        );
        if (foundClient) {
          setClientId(foundClient.id);
          filledCount += 1;
        }
      }

      const rawPlate = values.license_plate;
      if (rawPlate !== null && rawPlate !== undefined && String(rawPlate).trim() !== '') {
        const normalizedPlate = normalizeLicensePlate(String(rawPlate));
        if (normalizedPlate) {
          setLicensePlate(normalizedPlate);
          filledCount += 1;
        }
      }

      const rawVehicleType = values.vehicle_type;
      if (
        rawVehicleType !== null &&
        rawVehicleType !== undefined &&
        String(rawVehicleType).trim() !== ''
      ) {
        const normalizedType = String(rawVehicleType).trim().toUpperCase() as VehicleType;
        if (VALID_VEHICLE_TYPES.includes(normalizedType)) {
          setVehicleType(normalizedType);
          filledCount += 1;
        }
      }

      const rawBrand = values.brand;
      if (rawBrand !== null && rawBrand !== undefined && String(rawBrand).trim() !== '') {
        setBrand(String(rawBrand).trim());
        filledCount += 1;
      }

      const rawModel = values.model;
      if (rawModel !== null && rawModel !== undefined && String(rawModel).trim() !== '') {
        setModel(String(rawModel).trim());
        filledCount += 1;
      }

      const rawYear = values.year;
      if (rawYear !== null && rawYear !== undefined && String(rawYear).trim() !== '') {
        const digits = String(rawYear).replace(/\D/g, '').slice(0, 4);
        if (digits) {
          setYear(digits);
          filledCount += 1;
        }
      }

      const rawColor = values.color;
      if (rawColor !== null && rawColor !== undefined && String(rawColor).trim() !== '') {
        setColor(String(rawColor).trim());
        filledCount += 1;
      }

      const rawNotes = values.notes;
      if (rawNotes !== null && rawNotes !== undefined && String(rawNotes).trim() !== '') {
        setNotes(String(rawNotes).trim());
        filledCount += 1;
      }

      return filledCount;
    },
    [clientsList]
  );

  useAiFormFill('vehicle_new', handleAiFormFill);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorBanner(null);

    if (!clientId) {
      setErrorBanner('Escolha o cliente dono do veículo antes de salvar.');
      return;
    }

    const cleanPlate = normalizeLicensePlate(licensePlate);
    if (cleanPlate.length < 7) {
      setErrorBanner(
        'Digite os 7 caracteres da placa sem traço (ex.: ABC1D23 ou ABC1234).'
      );
      return;
    }

    const cleanBrand = brand.trim();
    const cleanModel = model.trim();
    if (!cleanBrand || !cleanModel) {
      setErrorBanner('Preencha a marca e o modelo do veículo para salvar.');
      return;
    }

    let parsedYear: number | null = null;
    if (year.trim()) {
      const y = Number(year.trim());
      if (Number.isNaN(y) || y < 1930 || y > 2100) {
        setErrorBanner('Digite um ano válido com 4 números (ex.: 2018).');
        return;
      }
      parsedYear = y;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && id) {
        const updated = await apiClient.updateVehicle(id, {
          client_id: clientId,
          license_plate: cleanPlate,
          vehicle_type: vehicleType,
          brand: cleanBrand,
          model: cleanModel,
          year: parsedYear,
          color: color.trim() || null,
          notes: notes.trim() || null,
          is_active: isActive,
        });
        triggerHapticFeedback(40);
        showToast('✓ Dados do veículo atualizados!');
        navigate(`/clientes/${updated.client_id}`);
      } else {
        const created = await apiClient.createVehicle({
          client_id: clientId,
          license_plate: cleanPlate,
          vehicle_type: vehicleType,
          brand: cleanBrand,
          model: cleanModel,
          year: parsedYear,
          color: color.trim() || null,
          notes: notes.trim() || null,
        });
        triggerHapticFeedback(40);
        showToast(`✓ Veículo placa ${created.license_plate} cadastrado!`);
        navigate(`/clientes/${created.client_id}`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setErrorBanner(
            `A placa ${cleanPlate} já está cadastrada no sistema. Busque a placa na tela de clientes.`
          );
        } else {
          setErrorBanner(err.message);
        }
      } else {
        setErrorBanner('Não foi possível salvar o veículo. Tente de novo.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title={isEditing ? 'Editar Veículo' : 'Novo Veículo'}
      backTo={clientId ? `/clientes/${clientId}` : '/veiculos'}
      showBottomNav={false}
      bottomAction={
        <Button
          type="submit"
          form="vehicle-form"
          variant="primary"
          fullWidth
          isLoading={isSubmitting}
          loadingText="Salvando veículo..."
          data-testid="vehicle-form-submit-button"
        >
          Salvar veículo
        </Button>
      }
    >
      {isLoadingData ? (
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
        </div>
      ) : (
        <form
          id="vehicle-form"
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="space-y-5"
        >
          {errorBanner && (
            <AlertBanner
              variant="danger"
              message={errorBanner}
              testId="vehicle-form-error-banner"
              onClose={() => setErrorBanner(null)}
            />
          )}

          {/* Seletor de Cliente */}
          <div className="space-y-1.5">
            <label
              htmlFor="vehicle-client-select"
              className="block text-lg font-semibold text-ink-primary"
            >
              Cliente dono do veículo *
            </label>
            <select
              id="vehicle-client-select"
              data-testid="vehicle-form-client-select"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              disabled={isSubmitting}
              className="min-h-[56px] w-full rounded-xl border border-border bg-surface-card px-4 py-3 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            >
              <option value="">Selecione um cliente...</option>
              {clientsList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} {c.nickname ? `(${c.nickname})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Tipo de Veículo */}
          <div className="space-y-2">
            <span
              id="vehicle-type-label"
              className="block text-lg font-semibold text-ink-primary"
            >
              Qual é o tipo de veículo? *
            </span>
            <div
              role="group"
              aria-labelledby="vehicle-type-label"
              className="grid grid-cols-2 md:grid-cols-4 gap-2.5"
            >
              {VEHICLE_TYPES.map((item) => {
                const isSelected = vehicleType === item.type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`vehicle-type-option-${item.type}`}
                    onClick={() => setVehicleType(item.type)}
                    className={`min-h-[64px] rounded-xl border p-3 text-left transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                      isSelected
                        ? 'border-brand-primary bg-brand-light text-ink-primary'
                        : 'border-border bg-surface-card text-ink-primary'
                    }`}
                  >
                    <div className="text-xl">
                      {item.icon} {isSelected ? '✓' : ''}
                    </div>
                    <div className="text-base font-bold leading-tight mt-1">
                      {item.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PlateInput
              label="Placa do veículo *"
              placeholder="Ex.: ABC1D23 ou ABC1234"
              value={licensePlate}
              onChange={setLicensePlate}
              data-testid="vehicle-form-plate-input"
              disabled={isSubmitting}
            />

            <TextField
              label="Modelo *"
              placeholder="Ex.: CG 160 Titan, Gol, Strada, MF 275"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              data-testid="vehicle-form-model-input"
              disabled={isSubmitting}
            />
          </div>

          {/* Marca + Chips de Sugestão */}
          <div className="space-y-2">
            <TextField
              label="Marca *"
              placeholder="Ex.: Honda, Volkswagen, Pirelli..."
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              data-testid="vehicle-form-brand-input"
              disabled={isSubmitting}
            />
            <div className="space-y-1">
              <span className="block text-xs-safe font-medium text-ink-secondary">
                Toque rápido:
              </span>
              <div className="flex flex-wrap gap-2">
                {BRAND_SUGGESTIONS[vehicleType].map((suggestion) => {
                  const isSelected = brand.toLowerCase() === suggestion.toLowerCase();
                  return (
                    <button
                      key={suggestion}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setBrand(suggestion)}
                      className={`min-h-[48px] rounded-xl border px-3.5 py-1.5 text-xs-safe font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                        isSelected
                          ? 'border-brand-primary bg-brand-light text-brand-primary'
                          : 'border-border-strong bg-surface-card text-ink-primary active:bg-brand-light'
                      }`}
                    >
                      {suggestion} {isSelected ? '✓' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Ano e Cor Lado a Lado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Ano"
              optionalLabel="opcional"
              placeholder="Ex.: 2022"
              inputMode="numeric"
              maxLength={4}
              value={year}
              onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))}
              data-testid="vehicle-form-year-input"
              disabled={isSubmitting}
            />

            <TextField
              label="Cor"
              optionalLabel="opcional"
              placeholder="Ex.: Vermelha"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              data-testid="vehicle-form-color-input"
              disabled={isSubmitting}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {COLOR_SUGGESTIONS.map((c) => {
              const isSelected = color.toLowerCase() === c.toLowerCase();
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setColor(c)}
                  className={`min-h-[48px] rounded-xl border px-3.5 py-1.5 text-xs-safe font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    isSelected
                      ? 'border-brand-primary bg-brand-light text-brand-primary'
                      : 'border-border-strong bg-surface-card text-ink-primary active:bg-brand-light'
                  }`}
                >
                  {c} {isSelected ? '✓' : ''}
                </button>
              );
            })}
          </div>

          <TextField
            label="Observações / Medida do pneu"
            optionalLabel="opcional"
            placeholder="Ex.: Pneu traseiro 100/80-18"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            data-testid="vehicle-form-notes-input"
            disabled={isSubmitting}
          />
        </form>
      )}
    </AppShell>
  );
};
