import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import type { UserResponse } from '../../api/schema';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  SkeletonCard,
} from '../../design-system';
import { useAuth } from '../auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../layout/AppShell';
import { useUnit } from '../units/UnitContext';

export const UsersListPage: React.FC = () => {
  const { user, showToast } = useAuth();
  const { units } = useUnit();
  const navigate = useNavigate();

  const [users, setUsers] = useState<UserResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [targetDeactivateUser, setTargetDeactivateUser] = useState<UserResponse | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const list = await apiClient.listUsers();
      setUsers(list);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Não foi possível carregar a lista de equipe. Tente de novo.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'OWNER') {
      void loadUsers();
    }
  }, [user, loadUsers]);

  if (user?.role !== 'OWNER') {
    return <ForbiddenScreen reason="owner_only" />;
  }

  const getUnitName = (unitId?: string | null) => {
    if (!unitId) return 'Acesso às 2 unidades';
    const found = units.find((u) => u.id === unitId);
    return found ? found.name : 'Unidade vinculada';
  };

  const handleConfirmDeactivate = async () => {
    if (!targetDeactivateUser) return;
    setIsUpdatingStatus(true);
    try {
      await apiClient.updateUser(targetDeactivateUser.id, { is_active: false });
      showToast(`✓ O acesso de ${targetDeactivateUser.full_name} foi desativado.`);
      setTargetDeactivateUser(null);
      await loadUsers();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Não foi possível desativar o acesso. Tente de novo.');
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleReactivate = async (target: UserResponse) => {
    setErrorMessage(null);
    try {
      await apiClient.updateUser(target.id, { is_active: true });
      showToast(`✓ Dados de ${target.full_name} atualizados!`);
      await loadUsers();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Não foi possível reativar o acesso. Tente de novo.');
      }
    }
  };

  return (
    <AppShell
      title="Equipe e Acessos"
      backTo="/configuracoes"
      showBottomNav={false}
      bottomAction={
        <Button
          variant="primary"
          fullWidth
          data-testid="user-new-button"
          onClick={() => navigate('/configuracoes/usuarios/novo')}
        >
          + Cadastrar funcionário ou dono
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-base text-ink-secondary">
          Gerencie quem pode entrar no sistema em cada unidade.
        </p>

        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {isLoading ? (
          <div
            className="space-y-3 md:space-y-0 md:grid md:grid-cols-2 md:gap-4"
            aria-busy="true"
          >
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : users.length === 0 ? (
          <EmptyState
            icon="👥"
            title="Nenhum usuário cadastrado"
            description="Cadastre funcionários ou donos para gerenciar quem pode entrar no sistema em cada unidade."
            action={
              <Button
                variant="primary"
                fullWidth
                onClick={() => navigate('/configuracoes/usuarios/novo')}
              >
                + Cadastrar funcionário ou dono
              </Button>
            }
          />
        ) : (
          <div
            data-testid="users-list"
            className="space-y-3 md:space-y-0 md:grid md:grid-cols-2 md:gap-4"
          >
            {users.map((u) => (
              <Card
                key={u.id}
                data-testid={`user-card-${u.username}`}
                className="space-y-3"
              >
                <div data-testid="user-card" className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-ink-primary">{u.full_name}</h3>
                      <p className="text-base text-ink-secondary">Login: {u.username}</p>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-lg border-2 px-2.5 py-1 text-xs-safe font-bold ${
                        u.is_active
                          ? 'border-status-success-border bg-status-success-bg text-status-success-text'
                          : 'border-border-strong bg-surface-muted text-ink-secondary'
                      }`}
                    >
                      {u.is_active ? '● Ativo' : '○ Desativado'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center rounded-lg bg-surface-bg border border-border px-3 py-1 text-xs-safe font-bold text-ink-primary">
                      {u.role === 'OWNER'
                        ? '👑 Dono — Acesso Total'
                        : `🔧 Funcionário — ${getUnitName(u.unit_id)}`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <Button
                      variant="secondary"
                      size="default"
                      data-testid={`user-edit-button-${u.username}`}
                      onClick={() => navigate(`/configuracoes/usuarios/${u.id}/editar`)}
                    >
                      ✏️ Editar
                    </Button>

                    {u.is_active ? (
                      <Button
                        variant="secondary"
                        size="default"
                        data-testid={`user-deactivate-button-${u.username}`}
                        disabled={u.id === user.id}
                        onClick={() => setTargetDeactivateUser(u)}
                      >
                        🚫 Desativar
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="default"
                        data-testid={`user-deactivate-button-${u.username}`}
                        onClick={() => void handleReactivate(u)}
                      >
                        ✓ Reativar
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(targetDeactivateUser)}
        title={`Desativar o acesso de ${targetDeactivateUser?.full_name || ''}?`}
        description="Ele será desconectado imediatamente e não poderá mais entrar no sistema até ser reativado."
        confirmLabel="Sim, desativar acesso"
        cancelLabel="Voltar sem alterar"
        variant="danger"
        isLoading={isUpdatingStatus}
        onConfirm={() => void handleConfirmDeactivate()}
        onCancel={() => setTargetDeactivateUser(null)}
        confirmTestId="user-deactivate-confirm-button"
        cancelTestId="user-deactivate-cancel-button"
      />
    </AppShell>
  );
};
