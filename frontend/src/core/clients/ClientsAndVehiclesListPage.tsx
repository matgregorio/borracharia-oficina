import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import type { ClientResponse, VehicleResponse, VehicleType } from '../../api/schema';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  SearchInput,
  SkeletonCard,
} from '../../design-system';
import {
  formatCurrencyBRL,
  formatPhoneBR,
  formatVehicleType,
  isAdminOrOwner,
} from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../layout/AppShell';

const VEHICLE_FILTER_OPTIONS: { code: 'ALL' | VehicleType; label: string }[] = [
  { code: 'ALL', label: 'Todos' },
  { code: 'CAR', label: 'Carro' },
  { code: 'MOTORCYCLE', label: 'Moto' },
  { code: 'TRUCK_BUS', label: 'Cam./Ônibus' },
  { code: 'TRACTOR_AGRI', label: 'Trator' },
];

export const ClientsAndVehiclesListPage: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = location.pathname.startsWith('/veiculos') ? 'vehicles' : 'clients';
  const [activeTab, setActiveTab] = useState<'clients' | 'vehicles'>(initialTab);
  const [searchQuery, setSearchQuery] = useState<string>(() => searchParams.get('q') || '');
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState<'ALL' | VehicleType>('ALL');

  const [clients, setClients] = useState<ClientResponse[]>([]);
  const [clientsTotal, setClientsTotal] = useState(0);
  const [vehicles, setVehicles] = useState<VehicleResponse[]>([]);
  const [vehiclesTotal, setVehiclesTotal] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isOwner = isAdminOrOwner(user?.role);

  useEffect(() => {
    setActiveTab(location.pathname.startsWith('/veiculos') ? 'vehicles' : 'clients');
  }, [location.pathname]);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    const trimmed = searchQuery.trim() || undefined;
    try {
      const [clientsRes, vehiclesRes] = await Promise.all([
        apiClient.listClients({ q: trimmed, page: 1, page_size: 50 }),
        apiClient.listVehicles({
          q: trimmed,
          vehicle_type: vehicleTypeFilter === 'ALL' ? undefined : vehicleTypeFilter,
          page: 1,
          page_size: 50,
        }),
      ]);
      setClients(clientsRes.items);
      setClientsTotal(clientsRes.total);
      setVehicles(vehiclesRes.items);
      setVehiclesTotal(vehiclesRes.total);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Não foi possível carregar os clientes e veículos. Tente de novo.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, vehicleTypeFilter]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    if (val.trim()) {
      setSearchParams({ q: val });
    } else {
      setSearchParams({});
    }
  };

  const handleSwitchTab = (tab: 'clients' | 'vehicles') => {
    setActiveTab(tab);
    const qs = searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : '';
    navigate(tab === 'clients' ? `/clientes${qs}` : `/veiculos${qs}`, { replace: true });
  };

  return (
    <AppShell
      title="Clientes e Veículos (Compartilhado)"
      showBottomNav={true}
    >
      <div className="space-y-4">
        <SearchInput
          label="Buscar por placa, nome, apelido ou WhatsApp"
          placeholder="Placa (ABC1D23) ou nome do cliente"
          value={searchQuery}
          onChange={handleSearchChange}
          inputTestId="clients-search-input"
          clearTestId="clients-search-clear"
        />

        {/* Abas Clientes vs Veículos */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="tab-view-clients"
            onClick={() => handleSwitchTab('clients')}
            className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold transition-colors ${
              activeTab === 'clients'
                ? 'border-brand-primary bg-brand-primary text-white dark:border-brand-accent dark:bg-brand-accent dark:text-white'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            Clientes ({clientsTotal}) {activeTab === 'clients' ? '✓' : ''}
          </button>

          <button
            type="button"
            data-testid="tab-view-vehicles"
            onClick={() => handleSwitchTab('vehicles')}
            className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold transition-colors ${
              activeTab === 'vehicles'
                ? 'border-brand-primary bg-brand-primary text-white dark:border-brand-accent dark:bg-brand-accent dark:text-white'
                : 'border-border-strong bg-surface-card text-ink-primary'
            }`}
          >
            Placas / Veículos ({vehiclesTotal}) {activeTab === 'vehicles' ? '✓' : ''}
          </button>
        </div>

        {/* Botão de ação rápida no topo da lista */}
        <div>
          {activeTab === 'clients' ? (
            <Button
              variant="primary"
              fullWidth
              data-testid="client-new-button"
              onClick={() => navigate('/clientes/novo')}
            >
              + Cadastrar novo cliente
            </Button>
          ) : (
            <Button
              variant="primary"
              fullWidth
              data-testid="vehicle-new-button"
              onClick={() => navigate('/veiculos/novo')}
            >
              + Cadastrar novo veículo
            </Button>
          )}
        </div>

        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {activeTab === 'clients' ? (
          isLoading ? (
            <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4" aria-busy="true">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : clients.length === 0 ? (
            searchQuery.trim() ? (
              <div data-testid="clients-empty-search">
                <EmptyState
                  testId="clients-empty-state"
                  icon=""
                  title={`Não encontramos "${searchQuery.trim()}"`}
                  description="Confira se digitou certo ou cadastre este cliente agora mesmo."
                  action={
                    <Button
                      variant="primary"
                      fullWidth
                      onClick={() => navigate('/clientes/novo')}
                    >
                      + Cadastrar novo cliente
                    </Button>
                  }
                  secondaryAction={
                    <Button
                      variant="secondary"
                      size="default"
                      fullWidth
                      onClick={() => handleSearchChange('')}
                    >
                      Limpar busca
                    </Button>
                  }
                />
              </div>
            ) : (
              <EmptyState
                testId="clients-empty-state"
                icon=""
                title="Nenhum cliente cadastrado ainda"
                description="Toque no botão abaixo para cadastrar o primeiro cliente da oficina."
                action={
                  <Button
                    variant="primary"
                    fullWidth
                    onClick={() => navigate('/clientes/novo')}
                  >
                    + Cadastrar novo cliente
                  </Button>
                }
              />
            )
          ) : (
            <div data-testid="clients-list" className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
              {clients.map((client) => (
                <Card
                  key={client.id}
                  interactive
                  data-testid="client-card"
                  data-client-id={client.id}
                  onClick={() => navigate(`/clientes/${client.id}`)}
                  className="space-y-2"
                >
                  <div
                    data-testid={`client-card-${client.id}`}
                    className="space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-bold text-ink-primary">
                        {client.full_name}
                      </h3>
                      <span
                        aria-hidden="true"
                        className="text-xl font-bold text-ink-secondary"
                      >
                        ›
                      </span>
                    </div>

                    {client.nickname && (
                      <p className="text-base text-ink-secondary">
                        Apelido: {client.nickname}
                      </p>
                    )}

                    <p className="text-base font-medium text-ink-primary">
                      {formatPhoneBR(client.phone)}
                    </p>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="inline-flex items-center rounded-lg border border-border bg-surface-bg px-2.5 py-1 text-xs-safe font-semibold text-ink-primary">
                        {client.vehicles_count}{' '}
                        {client.vehicles_count === 1 ? 'veículo' : 'veículos'}
                      </span>

                      {isOwner &&
                        client.credit_limit !== undefined &&
                        client.credit_limit !== null && (
                          <span className="inline-flex items-center rounded-lg border border-border bg-surface-bg px-2.5 py-1 text-xs-safe font-semibold text-ink-primary">
                            Fiado: {formatCurrencyBRL(client.credit_limit)}
                          </span>
                        )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-3">
            {/* Filtro por tipo de veículo */}
            <div className="space-y-1.5">
              <span className="block text-xs-safe font-semibold text-ink-secondary">
                Filtrar tipo:
              </span>
              <div className="flex flex-wrap gap-2">
                {VEHICLE_FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    data-testid={`vehicle-filter-type-${opt.code}`}
                    onClick={() => setVehicleTypeFilter(opt.code)}
                    className={`min-h-[48px] rounded-xl border px-3 py-1.5 text-xs-safe font-bold transition-colors ${
                      vehicleTypeFilter === opt.code
                        ? 'border-brand-primary bg-brand-light text-brand-primary'
                        : 'border-border bg-surface-card text-ink-primary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4" aria-busy="true">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : vehicles.length === 0 ? (
              <EmptyState
                testId="clients-empty-state"
                icon=""
                title="Nenhum veículo encontrado"
                description="Cadastre um veículo para vinculá-lo a um cliente."
                action={
                  <Button
                    variant="primary"
                    fullWidth
                    onClick={() => navigate('/veiculos/novo')}
                  >
                    + Cadastrar novo veículo
                  </Button>
                }
              />
            ) : (
              <div data-testid="vehicles-list" className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
                {vehicles.map((veh) => (
                  <Card
                    key={veh.id}
                    interactive
                    data-testid="vehicle-card"
                    data-plate={veh.license_plate}
                    onClick={() => navigate(`/clientes/${veh.client_id}`)}
                    className="space-y-1.5"
                  >
                    <div
                      data-testid={`vehicle-card-${veh.license_plate}`}
                      className="space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="rounded-lg border border-border-strong bg-surface-bg px-2.5 py-0.5 font-mono text-xl font-bold tracking-wider text-ink-primary">
                            {veh.license_plate}
                          </span>
                          <span className="text-xs-safe font-bold text-ink-secondary">
                            {formatVehicleType(veh.vehicle_type)}
                          </span>
                        </div>
                        <span
                          aria-hidden="true"
                          className="text-xl font-bold text-ink-secondary"
                        >
                          ›
                        </span>
                      </div>

                      <p className="text-lg font-bold text-ink-primary">
                        {veh.brand} {veh.model} {veh.year ? `(${veh.year})` : ''}
                      </p>

                      {veh.color && (
                        <p className="text-base text-ink-secondary">Cor: {veh.color}</p>
                      )}
                      {veh.notes && (
                        <p className="text-xs-safe text-ink-secondary">Obs: {veh.notes}</p>
                      )}

                      <p className="text-base font-semibold text-ink-primary pt-0.5">
                        Dono: {veh.client_name}
                      </p>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
};
