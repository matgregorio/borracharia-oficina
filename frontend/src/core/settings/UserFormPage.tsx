import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import type { UserRole } from '../../api/schema';
import {
  AlertBanner,
  Button,
  PasswordInput,
  SkeletonCard,
  TextField,
} from '../../design-system';
import { useAuth } from '../auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../layout/AppShell';
import { useUnit } from '../units/UnitContext';

export const UserFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const { user, showToast } = useAuth();
  const { units } = useUnit();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('EMPLOYEE');
  const [selectedUnitSlug, setSelectedUnitSlug] = useState<'borracharia' | 'mecanica_motos' | null>(
    null
  );
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [isLoadingData, setIsLoadingData] = useState(isEditing);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditing || !id || user?.role !== 'OWNER') return;
    let mounted = true;
    const loadUser = async () => {
      setIsLoadingData(true);
      try {
        const fetched = await apiClient.getUser(id);
        if (!mounted) return;
        setFullName(fetched.full_name);
        setUsername(fetched.username);
        setRole(fetched.role);
        setIsActive(fetched.is_active);
        if (fetched.unit_id) {
          const foundUnit = units.find((u) => u.id === fetched.unit_id);
          if (foundUnit) {
            setSelectedUnitSlug(foundUnit.slug);
          }
        }
      } catch (err) {
        if (mounted) {
          setErrorBanner(
            err instanceof ApiError ? err.message : 'Não foi possível carregar o usuário.'
          );
        }
      } finally {
        if (mounted) setIsLoadingData(false);
      }
    };
    void loadUser();
    return () => {
      mounted = false;
    };
  }, [id, isEditing, user, units]);

  if (user?.role !== 'OWNER') {
    return <ForbiddenScreen reason="owner_only" />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorBanner(null);

    const cleanName = fullName.trim();
    const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '');

    if (cleanName.length < 2) {
      setErrorBanner('Digite o nome completo do usuário (pelo menos 2 letras).');
      return;
    }

    if (!isEditing && cleanUsername.length < 3) {
      setErrorBanner('O nome de usuário precisa ter pelo menos 3 caracteres.');
      return;
    }

    if (role === 'EMPLOYEE' && !selectedUnitSlug) {
      setErrorBanner(
        'Escolha em qual unidade este funcionário trabalha (Borracharia ou Mecânica de Motos).'
      );
      return;
    }

    if (!isEditing && password.length < 6) {
      setErrorBanner('A senha precisa ter pelo menos 6 letras ou números.');
      return;
    }

    if (isEditing && password.length > 0 && password.length < 6) {
      setErrorBanner('A senha precisa ter pelo menos 6 letras ou números.');
      return;
    }

    const chosenUnit =
      role === 'EMPLOYEE'
        ? units.find((u) => u.slug === selectedUnitSlug) || null
        : null;

    if (role === 'EMPLOYEE' && !chosenUnit) {
      setErrorBanner(
        'Escolha em qual unidade este funcionário trabalha (Borracharia ou Mecânica de Motos).'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && id) {
        await apiClient.updateUser(id, {
          full_name: cleanName,
          role,
          unit_id: role === 'EMPLOYEE' ? chosenUnit?.id : null,
          password: password ? password : undefined,
          is_active: isActive,
        });
        showToast(`✓ Dados de ${cleanName} atualizados!`);
      } else {
        await apiClient.createUser({
          username: cleanUsername,
          full_name: cleanName,
          password,
          role,
          unit_id: role === 'EMPLOYEE' ? chosenUnit?.id : null,
          is_active: true,
        });
        showToast(`✓ Acesso criado para ${cleanName}!`);
      }
      navigate('/configuracoes/usuarios');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setErrorBanner('Este nome de usuário já está em uso. Escolha outro (ex.: marcos2).');
        } else {
          setErrorBanner(err.message);
        }
      } else {
        setErrorBanner('Não foi possível salvar o usuário. Tente de novo.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title={isEditing ? 'Editar Usuário' : 'Novo Funcionário ou Dono'}
      backTo="/configuracoes/usuarios"
      showBottomNav={false}
      bottomAction={
        <Button
          type="submit"
          form="user-form"
          variant="primary"
          fullWidth
          isLoading={isSubmitting}
          loadingText="Salvando usuário..."
          data-testid="user-form-submit-button"
        >
          Salvar usuário
        </Button>
      }
    >
      {isLoadingData ? (
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
        </div>
      ) : (
        <form id="user-form" onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
          {errorBanner && (
            <AlertBanner
              variant="danger"
              message={errorBanner}
              testId="user-form-error-banner"
              onClose={() => setErrorBanner(null)}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Nome completo"
              placeholder="Ex.: Marcos Oliveira"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              data-testid="user-form-fullname-input"
              disabled={isSubmitting}
            />

            <TextField
              label="Usuário para entrar no sistema (sem espaços)"
              placeholder="Ex.: marcos"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
              data-testid="user-form-username-input"
              disabled={isEditing || isSubmitting}
              autoCapitalize="none"
              autoCorrect="off"
            />
          </div>

          {/* Tipo de Acesso (Perfil) */}
          <div className="space-y-2">
            <span
              id="user-form-role-label"
              className="block text-lg font-semibold text-ink-primary"
            >
              Qual é o tipo de acesso?
            </span>
            <div
              role="group"
              aria-labelledby="user-form-role-label"
              className="grid grid-cols-1 gap-2.5"
            >
              <button
                type="button"
                aria-pressed={role === 'EMPLOYEE'}
                data-testid="user-form-role-EMPLOYEE"
                onClick={() => setRole('EMPLOYEE')}
                className={`min-h-[64px] rounded-xl border-2 p-3.5 text-left transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 touch-manipulation ${
                  role === 'EMPLOYEE'
                    ? 'border-brand-primary bg-brand-light text-ink-primary'
                    : 'border-border bg-surface-card text-ink-primary'
                }`}
              >
                <div className="text-lg font-bold">
                  🔧 Funcionário {role === 'EMPLOYEE' ? '✓' : ''}
                </div>
                <div className="text-xs-safe text-ink-secondary">
                  Abre OS e consulta estoque. Não vê lucro, custos nem caixa.
                </div>
              </button>

              <button
                type="button"
                aria-pressed={role === 'OWNER'}
                data-testid="user-form-role-OWNER"
                onClick={() => setRole('OWNER')}
                className={`min-h-[64px] rounded-xl border-2 p-3.5 text-left transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 touch-manipulation ${
                  role === 'OWNER'
                    ? 'border-brand-primary bg-brand-light text-ink-primary'
                    : 'border-border bg-surface-card text-ink-primary'
                }`}
              >
                <div className="text-lg font-bold">👑 Dono {role === 'OWNER' ? '✓' : ''}</div>
                <div className="text-xs-safe text-ink-secondary">
                  Acesso total às duas unidades, caixa, lucro e ajustes.
                </div>
              </button>
            </div>
          </div>

          {/* Unidade vinculada (somente Funcionário) */}
          {role === 'EMPLOYEE' ? (
            <div className="space-y-2">
              <span
                id="user-form-unit-label"
                className="block text-lg font-semibold text-ink-primary"
              >
                Qual unidade ele trabalha?
              </span>
              <div
                role="group"
                aria-labelledby="user-form-unit-label"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <button
                  type="button"
                  aria-pressed={selectedUnitSlug === 'borracharia'}
                  data-testid="user-form-unit-borracharia"
                  onClick={() => setSelectedUnitSlug('borracharia')}
                  className={`min-h-[56px] rounded-xl border-2 p-3 text-center text-base font-bold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 touch-manipulation ${
                    selectedUnitSlug === 'borracharia'
                      ? 'border-unit-borracharia-dark bg-unit-borracharia text-white'
                      : 'border-border bg-surface-card text-ink-primary'
                  }`}
                >
                  🛞 Borracharia {selectedUnitSlug === 'borracharia' ? '✓' : ''}
                </button>

                <button
                  type="button"
                  aria-pressed={selectedUnitSlug === 'mecanica_motos'}
                  data-testid="user-form-unit-mecanica_motos"
                  onClick={() => setSelectedUnitSlug('mecanica_motos')}
                  className={`min-h-[56px] rounded-xl border-2 p-3 text-center text-base font-bold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 touch-manipulation ${
                    selectedUnitSlug === 'mecanica_motos'
                      ? 'border-unit-mecanica-dark bg-unit-mecanica text-white'
                      : 'border-border bg-surface-card text-ink-primary'
                  }`}
                >
                  🏍️ Mecânica de Motos {selectedUnitSlug === 'mecanica_motos' ? '✓' : ''}
                </button>
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-border bg-surface-card p-3 text-xs-safe font-semibold text-ink-secondary">
              ℹ️ Donos têm acesso automático às duas unidades.
            </p>
          )}

          <PasswordInput
            label={
              isEditing
                ? 'Nova senha (deixe em branco para não mudar)'
                : 'Senha de acesso (mínimo 6 caracteres)'
            }
            placeholder={isEditing ? 'Digite apenas se quiser trocar' : 'Mínimo 6 caracteres'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            data-testid="user-form-password-input"
            disabled={isSubmitting}
          />
        </form>
      )}
    </AppShell>
  );
};
