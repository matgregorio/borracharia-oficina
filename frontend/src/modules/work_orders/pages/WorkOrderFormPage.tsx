import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type {
  ClientResponse,
  FuelLevel,
  VehicleResponse,
} from '../../../api/schema';
import { AppShell } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  Button,
  Card,
  TextField,
} from '../../../design-system';
import { triggerHapticFeedback } from '../../../utils/format';
import { FUEL_LEVEL_OPTIONS, QUICK_SERVICE_DESCRIPTIONS } from '../types';

export const WorkOrderFormPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const preselectedClientId = searchParams.get('client_id') || '';
  const preselectedVehicleId = searchParams.get('vehicle_id') || '';

  const [clients, setClients] = useState<ClientResponse[]>([]);
  const [vehicles, setVehicles] = useState<VehicleResponse[]>([]);
  const [isLoadingEntities, setIsLoadingEntities] = useState(true);

  // Form states
  const [clientId, setClientId] = useState(preselectedClientId);
  const [vehicleId, setVehicleId] = useState(preselectedVehicleId);
  const [description, setDescription] = useState('');
  const [fuelLevel, setFuelLevel] = useState<FuelLevel>('HALF');
  const [odometer, setOdometer] = useState<string>('');
  const [checklistNotes, setChecklistNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Carrega clientes e veículos disponíveis
  useEffect(() => {
    let mounted = true;
    const fetchEntities = async () => {
      setIsLoadingEntities(true);
      try {
        const [clientsRes, vehiclesRes] = await Promise.all([
          apiClient.listClients({ page: 1, page_size: 100 }),
          apiClient.listVehicles({ page: 1, page_size: 100 }),
        ]);
        if (!mounted) return;
        setClients(clientsRes.items || []);
        setVehicles(vehiclesRes.items || []);
      } catch {
        // Fallback
      } finally {
        if (mounted) setIsLoadingEntities(false);
      }
    };
    void fetchEntities();
    return () => {
      mounted = false;
    };
  }, []);

  // Veículos filtrados pelo cliente selecionado (se houver)
  const clientVehicles = clientId
    ? vehicles.filter((v) => v.client_id === clientId)
    : vehicles;

  // Auto-seleciona cliente quando o veículo é selecionado
  const handleVehicleChange = (vId: string) => {
    setVehicleId(vId);
    const found = vehicles.find((v) => v.id === vId);
    if (found && (!clientId || clientId !== found.client_id)) {
      setClientId(found.client_id);
    }
  };

  const handleQuickDesc = (desc: string) => {
    setDescription((prev) => (prev ? `${prev}, ${desc}` : desc));
    triggerHapticFeedback(40);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;

    if (!clientId) {
      setErrorMessage('Por favor, selecione o cliente da ordem de serviço.');
      return;
    }
    if (!vehicleId) {
      setErrorMessage('Por favor, selecione o veículo que será atendido.');
      return;
    }
    if (!description.trim()) {
      setErrorMessage('Por favor, descreva o serviço solicitado pelo cliente.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // 1. Cria a Ordem de Serviço
      const createdWo = await apiClient.createWorkOrder(activeUnit.id, {
        client_id: clientId,
        vehicle_id: vehicleId,
        description: description.trim(),
      });

      // 2. Salva o Checklist de entrada caso informado
      const odoNumber = odometer ? parseInt(odometer.replace(/\D/g, ''), 10) : undefined;
      await apiClient.saveWorkOrderChecklist(activeUnit.id, createdWo.id, {
        fuel_level: fuelLevel,
        odometer: !isNaN(odoNumber as number) ? odoNumber : undefined,
        notes: checklistNotes.trim() || undefined,
      }).catch(() => null);

      triggerHapticFeedback(40);
      navigate(`/ordens-servico/${createdWo.id}`, { replace: true });
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível abrir a ordem de serviço. Tente novamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Nova Ordem de Serviço"
      backTo="/ordens-servico"
      showBottomNav={false}
      bottomAction={
        <Button
          type="submit"
          form="work-order-form"
          variant="primary"
          fullWidth
          isLoading={isSubmitting}
          loadingText="Abrindo ordem de serviço..."
          data-testid="work-order-form-submit-button"
        >
          SALVAR E ABRIR ORDEM DE SERVIÇO
        </Button>
      }
    >
      <form id="work-order-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div data-testid="work-order-form-error-banner">
            <AlertBanner
              variant="danger"
              message={errorMessage}
              onClose={() => setErrorMessage(null)}
            />
          </div>
        )}

        {/* Bloco 1 — Veículo e Cliente */}
        <Card className="p-4 space-y-3">
          <h2 className="text-lg font-bold text-ink-primary">
            1. Identificação do Veículo e Cliente
          </h2>

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="wo-vehicle-select"
                  className="block text-lg font-semibold text-ink-primary"
                >
                  Veículo / Placa *
                </label>
                <select
                  id="wo-vehicle-select"
                  data-testid="work-order-form-vehicle-select"
                  value={vehicleId}
                  disabled={isLoadingEntities}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleVehicleChange(e.target.value)}
                  className="min-h-[56px] w-full rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15 disabled:bg-surface-muted disabled:text-ink-disabled disabled:cursor-not-allowed"
                >
                  <option value="">
                    {isLoadingEntities ? 'Carregando veículos...' : 'Selecione o veículo pela placa'}
                  </option>
                  {clientVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.license_plate} — {v.brand} {v.model} ({v.client_name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="wo-client-select"
                  className="block text-lg font-semibold text-ink-primary"
                >
                  Cliente Responsável *
                </label>
                <select
                  id="wo-client-select"
                  data-testid="work-order-form-client-select"
                  value={clientId}
                  disabled={isLoadingEntities}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setClientId(e.target.value)}
                  className="min-h-[56px] w-full rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15 disabled:bg-surface-muted disabled:text-ink-disabled disabled:cursor-not-allowed"
                >
                  <option value="">
                    {isLoadingEntities ? 'Carregando clientes...' : 'Selecione o cliente'}
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.phone})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Button
                type="button"
                variant="secondary"
                size="default"
                data-testid="work-order-form-create-vehicle-shortcut"
                onClick={() => navigate('/veiculos/novo')}
              >
                + Novo Veículo
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="default"
                data-testid="work-order-form-create-client-shortcut"
                onClick={() => navigate('/clientes/novo')}
              >
                + Novo Cliente
              </Button>
            </div>
          </div>
        </Card>

        {/* Bloco 2 — Relato do Serviço */}
        <Card className="p-4 space-y-3">
          <h2 className="text-lg font-bold text-ink-primary">
            2. O que precisa ser feito? *
          </h2>

          <div className="space-y-1.5">
            <label
              htmlFor="wo-description"
              className="block text-lg font-semibold text-ink-primary"
            >
              Relato do Cliente / Problema *
            </label>
            <textarea
              id="wo-description"
              data-testid="work-order-description-input"
              rows={3}
              placeholder="Ex.: Furo no pneu traseiro direito, cliente pediu para verificar alinhamento..."
              value={description}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>

          <div className="space-y-1.5 pt-1">
            <span className="block text-xs-safe font-bold text-ink-secondary">
              Atalhos rápidos de serviço:
            </span>
            <div className="flex flex-wrap gap-2">
              {QUICK_SERVICE_DESCRIPTIONS.map((desc) => (
                <button
                  key={desc}
                  type="button"
                  onClick={() => handleQuickDesc(desc)}
                  className="min-h-[48px] rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-left text-xs-safe font-bold text-ink-primary active:bg-brand-light active:scale-95 transition-tactile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  + {desc}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Bloco 3 — Checklist de Entrada Rápido */}
        <Card className="p-4 space-y-3">
          <h2 className="text-lg font-bold text-ink-primary">
            3. Checklist de Entrada
          </h2>

          {/* Nível de Combustível com 5 Chips Horizontais */}
          <div className="space-y-1.5">
            <span
              id="fuel-level-label"
              className="block text-xs-safe font-bold uppercase text-ink-secondary"
            >
              Nível de Combustível (Marque no pátio):
            </span>
            <div
              role="group"
              aria-labelledby="fuel-level-label"
              className="grid grid-cols-3 sm:grid-cols-5 gap-2"
            >
              {FUEL_LEVEL_OPTIONS.map((opt) => {
                const isSelected = fuelLevel === opt.level;
                return (
                  <button
                    key={opt.level}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`checklist-fuel-${opt.level}`}
                    onClick={() => {
                      setFuelLevel(opt.level);
                      triggerHapticFeedback(40);
                    }}
                    className={`min-h-[48px] rounded-xl border px-2 py-1.5 text-xs-safe font-bold transition-tactile active:scale-95 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                      isSelected
                        ? 'border-brand-primary bg-brand-primary text-white font-bold'
                        : 'border-border-strong bg-surface-card text-ink-primary'
                    }`}
                  >
                    {opt.fraction} {isSelected ? '✓' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Odômetro Numérico */}
          <TextField
            label="Quilometragem / Odômetro (KM)"
            type="number"
            placeholder="Ex.: 85400"
            value={odometer}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setOdometer(e.target.value)}
            data-testid="checklist-odometer-input"
          />

          {/* Avarias Prévias / Pertences */}
          <div className="space-y-1.5">
            <label
              htmlFor="wo-damage-notes"
              className="block text-lg font-semibold text-ink-primary"
            >
              Avarias Prévias / Pertences deixados no veículo (Opcional)
            </label>
            <textarea
              id="wo-damage-notes"
              data-testid="checklist-notes-input"
              rows={2}
              placeholder="Ex.: Para-choque dianteiro ralado lado esquerdo; estepe no porta-malas..."
              value={checklistNotes}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setChecklistNotes(e.target.value)}
              className="w-full rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>
        </Card>
      </form>
    </AppShell>
  );
};
