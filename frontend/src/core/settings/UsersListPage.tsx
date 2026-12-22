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
import { isAdminOrOwner, isSuperAdmin } from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../layout/AppShell';
import { useUnit } from '../units/UnitContext';

const GoogleBadgeIcon: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.11 0-5.75-2.1-6.69-4.93H1.3v3.09A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.31 14.32A7.19 7.19 0 0 1 4.94 12c0-.81.14-1.59.37-2.32V6.59H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.41l4.01-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.59l4.01 3.09c.94-2.83 3.58-4.93 6.69-4.93Z"
    />
  </svg>
);

export const UsersListPage: React.FC = () => {
  const { user, showToast } = useAuth();
  const { units } = useUnit();
  const navigate = useNavigate();

  const [users, setUsers] = useState<UserResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [targetDeactivateUser, setTargetDeactivateUser] = useState<UserResponse | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const requesterIsAdminOrOwner = isAdminOrOwner(user?.role);
  const requesterIsSuperAdmin = isSuperAdmin(user?.role);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const list = await apiClient.listUsers();
      const filtered = requesterIsSuperAdmin
        ? list
        : list.filter((u) => u.role !== 'SUPER_ADMIN');
      setUsers(filtered);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Não foi possível carregar a lista de equipe. Tente de novo.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [requesterIsSuperAdmin]);

  useEffect(() => {
    if (requesterIsAdminOrOwner) {
      void loadUsers();
    }
  }, [requesterIsAdminOrOwner, loadUsers]);

  if (!requesterIsAdminOrOwner) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  const visibleUsers = requesterIsSuperAdmin
    ? users
    : users.filter((u) => u.role !== 'SUPER_ADMIN');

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
          Apenas os e-mails Google cadastrados e ativos abaixo podem acessar o sistema.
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
        ) : visibleUsers.length === 0 ? (
          <EmptyState
            icon=""
            title="Nenhum usuário cadastrado"
            description="Cadastre os e-mails Google dos funcionários ou donos autorizados a entrar no sistema."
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
            {visibleUsers.map((u) => (
              <Card
                key={u.id}
                data-testid={`user-card-${u.username}`}
                className="space-y-3"
              >
                <div data-testid="user-card" className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-ink-primary truncate">{u.full_name}</h3>
                      <p className="text-sm text-ink-secondary">Login: {u.username}</p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center rounded-lg border px-2.5 py-1 text-xs-safe font-bold ${
                        u.is_active
                          ? 'border-status-success-border bg-status-success-bg text-status-success-text'
                          : 'border-border-strong bg-surface-muted text-ink-secondary'
                      }`}
                    >
                      {u.is_active ? '● Ativo' : '○ Desativado'}
                    </span>
                  </div>

                  {/* E-mail Google autorizado */}
                  <div
                    data-testid={`user-email-${u.username}`}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs-safe ${
                      u.email
                        ? 'border-border bg-surface-bg text-ink-primary'
                        : 'border-dashed border-border-strong bg-surface-muted/50 text-ink-secondary'
                    }`}
                  >
                    <GoogleBadgeIcon />
                    <span className="font-mono text-xs font-semibold truncate">
                      {u.email ? u.email : 'Sem e-mail Google vinculado'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {u.role === 'SUPER_ADMIN' ? (
                      <span
                        data-testid={`user-role-badge-${u.username}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1 text-xs-safe font-bold text-violet-800 dark:border-violet-500/40 dark:bg-violet-950/60 dark:text-violet-200"
                      >
                        SuperAdmin — Acesso Global
                      </span>
                    ) : (
                      <span
                        data-testid={`user-role-badge-${u.username}`}
                        className="inline-flex items-center rounded-lg bg-surface-bg border border-border px-3 py-1 text-xs-safe font-bold text-ink-primary"
                      >
                        {u.role === 'OWNER'
                          ? 'Dono — Acesso Total'
                          : `Funcionário — ${getUnitName(u.unit_id)}`}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <Button
                      variant="secondary"
                      size="default"
                      data-testid={`user-edit-button-${u.username}`}
                      onClick={() => navigate(`/configuracoes/usuarios/${u.id}/editar`)}
                    >
                      Editar
                    </Button>

                    {u.is_active ? (
                      <Button
                        variant="secondary"
                        size="default"
                        data-testid={`user-deactivate-button-${u.username}`}
                        disabled={u.id === user?.id}
                        onClick={() => setTargetDeactivateUser(u)}
                      >
                        × Desativar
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
