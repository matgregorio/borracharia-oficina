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
import { isAdminOrOwner, isSuperAdmin } from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../layout/AppShell';
import { useUnit } from '../units/UnitContext';

function deriveUsernameFromEmail(rawEmail: string): string {
  const local = rawEmail
    .trim()
    .toLowerCase()
    .split('@')[0]
    .replace(/[^a-z0-9_.-]+/g, '')
    .replace(/^[.-]+|[.-]+$/g, '');
  return local.slice(0, 50);
}

function isValidEmailFormat(email: string): boolean {
  if (!email || email.includes(' ')) return false;
  const parts = email.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  return Boolean(local && domain && domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.'));
}

export const UserFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const { user, showToast } = useAuth();
  const { units } = useUnit();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [usernameEditedManually, setUsernameEditedManually] = useState(false);
  const [role, setRole] = useState<UserRole>('EMPLOYEE');
  const [selectedUnitSlug, setSelectedUnitSlug] = useState<'borracharia' | 'mecanica_motos' | null>(
    null
  );
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [isLoadingData, setIsLoadingData] = useState(isEditing);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const requesterIsAdminOrOwner = isAdminOrOwner(user?.role);
  const requesterIsSuperAdmin = isSuperAdmin(user?.role);

  useEffect(() => {
    if (!isEditing || !id || !requesterIsAdminOrOwner) return;
    let mounted = true;
    const loadUser = async () => {
      setIsLoadingData(true);
      try {
        const fetched = await apiClient.getUser(id);
        if (!mounted) return;
        setFullName(fetched.full_name);
        setEmail(fetched.email || '');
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
  }, [id, isEditing, requesterIsAdminOrOwner, units]);

  if (!requesterIsAdminOrOwner) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  const handleEmailChange = (nextRaw: string) => {
    const cleaned = nextRaw.toLowerCase().replace(/\s+/g, '');
    setEmail(cleaned);
    if (!isEditing && !usernameEditedManually && cleaned.includes('@')) {
      const derived = deriveUsernameFromEmail(cleaned);
      if (derived.length >= 3) {
        setUsername(derived);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorBanner(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '');

    if (cleanName.length < 2) {
      setErrorBanner('Digite o nome completo do usuário (pelo menos 2 letras).');
      return;
    }

    if (cleanEmail && !isValidEmailFormat(cleanEmail)) {
      setErrorBanner('Digite um e-mail Google válido (ex.: funcionario@gmail.com).');
      return;
    }

    if (!isEditing && !cleanEmail && cleanUsername.length < 3) {
      setErrorBanner('Informe o e-mail Google autorizado ou um nome de usuário com ao menos 3 caracteres.');
      return;
    }

    if (!isEditing && cleanUsername && cleanUsername.length < 3) {
      setErrorBanner('O nome de usuário precisa ter pelo menos 3 caracteres.');
      return;
    }

    if (role === 'EMPLOYEE' && !selectedUnitSlug) {
      setErrorBanner(
        'Escolha em qual unidade este funcionário trabalha (Borracharia ou Mecânica de Motos).'
      );
      return;
    }

    if (!isEditing && !cleanEmail && password.length < 6) {
      setErrorBanner('Informe um e-mail Google autorizado ou defina uma senha com pelo menos 6 caracteres.');
      return;
    }

    if (password.length > 0 && password.length < 6) {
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
          email: cleanEmail || null,
          full_name: cleanName,
          role,
          unit_id: role === 'EMPLOYEE' ? chosenUnit?.id : null,
          password: password ? password : undefined,
          is_active: isActive,
        });
        showToast(`✓ Dados de ${cleanName} atualizados!`);
      } else {
        await apiClient.createUser({
          email: cleanEmail || null,
          username: cleanUsername || undefined,
          full_name: cleanName,
          password: password ? password : undefined,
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
          if (err.code === 'EMAIL_ALREADY_EXISTS') {
            setErrorBanner('Este e-mail Google já está cadastrado para outro usuário.');
          } else {
            setErrorBanner('Este nome de usuário já está em uso. Escolha outro (ex.: marcos2).');
          }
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

  const hasGoogleEmail = isValidEmailFormat(email.trim().toLowerCase());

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

          <div className="rounded-xl border border-border bg-surface-card p-4 space-y-3">
            <TextField
              type="email"
              inputMode="email"
              label="E-mail da conta Google autorizada"
              placeholder="Ex.: funcionario@gmail.com"
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              data-testid="user-form-email-input"
              disabled={isSubmitting}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="email"
            />
            <p className="text-xs text-ink-secondary leading-relaxed">
              Com o e-mail Google preenchido, esta pessoa entra com 1 toque usando a conta Google e não precisa de senha.
            </p>
          </div>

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
              label="Usuário interno (sem espaços)"
              placeholder="Ex.: marcos"
              value={username}
              onChange={(e) => {
                setUsernameEditedManually(true);
                setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
              }}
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
                className={`min-h-[64px] rounded-xl border p-3.5 text-left transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                  role === 'EMPLOYEE'
                    ? 'border-brand-primary bg-brand-light text-ink-primary'
                    : 'border-border bg-surface-card text-ink-primary'
                }`}
              >
                <div className="text-lg font-bold">
                  Funcionário {role === 'EMPLOYEE' ? '✓' : ''}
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
                className={`min-h-[64px] rounded-xl border p-3.5 text-left transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                  role === 'OWNER'
                    ? 'border-brand-primary bg-brand-light text-ink-primary'
                    : 'border-border bg-surface-card text-ink-primary'
                }`}
              >
                <div className="text-lg font-bold">Dono {role === 'OWNER' ? '✓' : ''}</div>
                <div className="text-xs-safe text-ink-secondary">
                  Acesso total às duas unidades, caixa, lucro e ajustes.
                </div>
              </button>

              {requesterIsSuperAdmin && (
                <button
                  type="button"
                  aria-pressed={role === 'SUPER_ADMIN'}
                  data-testid="user-form-role-SUPER_ADMIN"
                  onClick={() => setRole('SUPER_ADMIN')}
                  className={`min-h-[64px] rounded-xl border p-3.5 text-left transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    role === 'SUPER_ADMIN'
                      ? 'border-violet-500 bg-violet-50 text-violet-950 dark:border-violet-400 dark:bg-violet-950/60 dark:text-violet-100'
                      : 'border-border bg-surface-card text-ink-primary'
                  }`}
                >
                  <div className="text-lg font-bold">
                    SuperAdmin {role === 'SUPER_ADMIN' ? '✓' : ''}
                  </div>
                  <div className="text-xs-safe text-ink-secondary">
                    Governança total da plataforma, módulos por unidade e todos os usuários.
                  </div>
                </button>
              )}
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
                  className={`min-h-[56px] rounded-xl border p-3 text-center text-base font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    selectedUnitSlug === 'borracharia'
                      ? 'border-unit-borracharia-dark bg-unit-borracharia text-white'
                      : 'border-border bg-surface-card text-ink-primary'
                  }`}
                >
                  Borracharia {selectedUnitSlug === 'borracharia' ? '✓' : ''}
                </button>

                <button
                  type="button"
                  aria-pressed={selectedUnitSlug === 'mecanica_motos'}
                  data-testid="user-form-unit-mecanica_motos"
                  onClick={() => setSelectedUnitSlug('mecanica_motos')}
                  className={`min-h-[56px] rounded-xl border p-3 text-center text-base font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                    selectedUnitSlug === 'mecanica_motos'
                      ? 'border-unit-mecanica-dark bg-unit-mecanica text-white'
                      : 'border-border bg-surface-card text-ink-primary'
                  }`}
                >
                  Mecânica de Motos {selectedUnitSlug === 'mecanica_motos' ? '✓' : ''}
                </button>
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-border bg-surface-card p-3 text-xs-safe font-semibold text-ink-secondary">
              {role === 'SUPER_ADMIN'
                ? 'ℹ️ SuperAdmin tem acesso global automático às duas unidades e aos módulos.'
                : 'ℹ️ Donos têm acesso automático às duas unidades.'}
            </p>
          )}

          <PasswordInput
            label={
              isEditing
                ? 'Nova senha local (opcional — deixe em branco para não mudar)'
                : hasGoogleEmail
                  ? 'Senha local (opcional — o acesso será pela conta Google)'
                  : 'Senha de acesso (mínimo 6 caracteres)'
            }
            placeholder={
              isEditing
                ? 'Digite apenas se quiser trocar'
                : hasGoogleEmail
                  ? 'Opcional quando houver e-mail Google'
                  : 'Mínimo 6 caracteres'
            }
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
