import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import type { ClientDetailResponse } from '../../api/schema';
import { AlertBanner, Button, Card, EmptyState } from '../../design-system';
import {
  formatCurrencyBRL,
  formatDateBR,
  formatPhoneBR,
  formatVehicleType,
} from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../layout/AppShell';

export const ClientDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [client, setClient] = useState<ClientDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isOwner = user?.role === 'OWNER';

  const loadClient = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const detail = await apiClient.getClient(id);
      setClient(detail);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Não foi possível carregar a ficha do cliente.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadClient();
  }, [loadClient]);

  return (
    <AppShell
      title="Ficha do Cliente"
      backTo="/clientes"
      showBottomNav={false}
      bottomAction={
        client ? (
          <Button
            variant="primary"
            fullWidth
            data-testid="client-add-vehicle-button"
            onClick={() => navigate(`/veiculos/novo?client_id=${client.id}`)}
          >
            + Adicionar veículo ao cliente
          </Button>
        ) : undefined
      }
    >
      {errorMessage && (
        <AlertBanner
          variant="danger"
          message={errorMessage}
          onClose={() => setErrorMessage(null)}
        />
      )}

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          <p className="text-base font-medium text-ink-secondary">
            Carregando ficha do cliente...
          </p>
          <div className="h-40 animate-pulse rounded-xl bg-slate-300" />
        </div>
      ) : !client ? (
        <EmptyState
          icon="⚠️"
          title="Cliente não encontrado"
          description="Volte para a lista de clientes e tente buscar novamente."
          action={
            <Button variant="primary" fullWidth onClick={() => navigate('/clientes')}>
              Voltar para Clientes
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Dados Principais do Cliente */}
          <Card className="space-y-3">
            <h2
              data-testid="client-detail-name"
              className="text-xl font-bold text-ink-primary"
            >
              {client.full_name}
            </h2>

            {client.nickname && (
              <p className="text-base text-ink-secondary">
                Apelido: <strong>{client.nickname}</strong>
              </p>
            )}

            <p className="text-base font-medium text-ink-primary">
              📱 WhatsApp: {formatPhoneBR(client.phone)}
            </p>

            {client.cpf_cnpj && (
              <p className="text-base text-ink-secondary">
                📄 CPF/CNPJ: {client.cpf_cnpj}
              </p>
            )}

            {client.notes && (
              <p className="text-base text-ink-secondary">📝 Obs: {client.notes}</p>
            )}

            <p className="text-xs-safe text-ink-secondary">
              Cadastrado em: {formatDateBR(client.created_at)}
            </p>

            {/* Bloco Exclusivo do Dono: Limite de Fiado */}
            {isOwner && (
              <div
                data-testid="client-detail-credit-limit"
                className="rounded-xl border-2 border-border-strong bg-surface-bg p-3.5"
              >
                <span className="block text-xs-safe font-bold text-ink-secondary">
                  💰 Limite de Fiado (Só Dono)
                </span>
                <span className="text-xl font-bold text-ink-primary">
                  {formatCurrencyBRL(client.credit_limit)}
                </span>
              </div>
            )}

            <div className="pt-1">
              <Button
                variant="secondary"
                size="default"
                fullWidth
                data-testid="client-edit-button"
                onClick={() => navigate(`/clientes/${client.id}/editar`)}
              >
                ✏️ Editar dados do cliente
              </Button>
            </div>
          </Card>

          {/* Veículos deste Cliente */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold uppercase tracking-wide text-ink-secondary">
              VEÍCULOS DESTE CLIENTE ({client.vehicles.length})
            </h3>

            {client.vehicles.length === 0 ? (
              <EmptyState
                icon="🚗"
                title="Nenhum veículo cadastrado para este cliente"
                description="Toque no botão abaixo para adicionar a placa do carro, moto, caminhão ou trator."
              />
            ) : (
              <div data-testid="vehicles-list" className="space-y-3">
                {client.vehicles.map((veh) => (
                  <Card
                    key={veh.id}
                    data-testid="vehicle-card"
                    data-plate={veh.license_plate}
                    className="space-y-2"
                  >
                    <div
                      data-testid={`vehicle-card-${veh.license_plate}`}
                      className="space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg border-2 border-border-strong bg-surface-bg px-2.5 py-0.5 font-mono text-xl font-bold tracking-wider text-ink-primary">
                            {veh.license_plate}
                          </span>
                          <span className="text-xs-safe font-bold text-ink-secondary">
                            {formatVehicleType(veh.vehicle_type)}
                          </span>
                        </div>

                        <Button
                          variant="secondary"
                          size="default"
                          onClick={() => navigate(`/veiculos/${veh.id}/editar`)}
                        >
                          Editar
                        </Button>
                      </div>

                      <p className="text-lg font-bold text-ink-primary">
                        {veh.brand} {veh.model}
                        {veh.year ? ` • ${veh.year}` : ''}
                        {veh.color ? ` • ${veh.color}` : ''}
                      </p>

                      {veh.notes && (
                        <p className="text-xs-safe text-ink-secondary">
                          Obs: {veh.notes}
                        </p>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
};
