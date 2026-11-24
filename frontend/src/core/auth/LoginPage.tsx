import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import {
  AlertBanner,
  Button,
  OfflineBanner,
  PasswordInput,
  SystemIcon,
  TextField,
  Toast,
  type IconName,
} from '../../design-system';
import { triggerHapticFeedback } from '../../utils/format';
import { useAuth } from './AuthContext';

interface QuickCredential {
  username: string;
  label: string;
  roleBadge: string;
  unitBadge: string;
  icon: IconName;
  dotColorClass: string;
}

const QUICK_CREDENTIALS: QuickCredential[] = [
  {
    username: 'dono1',
    label: 'Carlos Dono',
    roleBadge: 'OWNER • ADMIN',
    unitBadge: 'Acesso Global',
    icon: 'shield',
    dotColorClass: 'bg-zinc-900',
  },
  {
    username: 'dono2',
    label: 'Roberto Dono',
    roleBadge: 'OWNER • ADMIN',
    unitBadge: 'Acesso Global',
    icon: 'key',
    dotColorClass: 'bg-zinc-900',
  },
  {
    username: 'func_borracharia',
    label: 'João Borracheiro',
    roleBadge: 'OPERADOR',
    unitBadge: 'Unidade Borracharia',
    icon: 'tire',
    dotColorClass: 'bg-blue-600',
  },
  {
    username: 'func_motos',
    label: 'Pedro Mecânico',
    roleBadge: 'OPERADOR',
    unitBadge: 'Unidade Mecânica Motos',
    icon: 'motorcycle',
    dotColorClass: 'bg-amber-600',
  },
];

const DEFAULT_DEMO_PASSWORD = 'Borracharia@2026';

export const LoginPage: React.FC = () => {
  const {
    isAuthenticated,
    login,
    toastMessage,
    dismissToast,
    sessionExpiredBanner,
    clearSessionExpiredBanner,
  } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleQuickFill = (cred: QuickCredential) => {
    triggerHapticFeedback(25);
    clearSessionExpiredBanner();
    setUsernameError(null);
    setPasswordError(null);
    setApiError(null);
    setUsername(cred.username);
    setPassword(DEFAULT_DEMO_PASSWORD);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    clearSessionExpiredBanner();
    setUsernameError(null);
    setPasswordError(null);
    setApiError(null);

    const trimmedUsername = username.trim().toLowerCase();
    let hasLocalError = false;

    if (!trimmedUsername) {
      setUsernameError('Digite seu nome de usuário para entrar.');
      hasLocalError = true;
    }

    if (!password) {
      setPasswordError('Digite sua senha para entrar.');
      hasLocalError = true;
    }

    if (hasLocalError) return;

    setIsLoading(true);
    try {
      await login({ username: trimmedUsername, password });
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setApiError(
            'Usuário ou senha incorretos. Confira o que digitou ou fale com o dono.'
          );
        } else if (err.status === 429) {
          setApiError(
            'Muitas tentativas seguidas. Aguarde 15 minutos antes de tentar entrar de novo.'
          );
        } else if (err.code === 'OFFLINE' || err.code === 'NETWORK_ERROR') {
          setApiError(
            'Sem internet no celular. Conecte no Wi-Fi ou ligue os dados móveis para entrar.'
          );
        } else if (err.status >= 500) {
          setApiError(
            'O sistema está indisponível agora. Aguarde alguns segundos e tente de novo.'
          );
        } else {
          setApiError(err.message);
        }
      } else {
        setApiError(
          'O sistema está indisponível agora. Aguarde alguns segundos e tente de novo.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const bannerMessage = apiError || sessionExpiredBanner;

  return (
    <div className="min-h-screen min-h-[100dvh] bg-surface-bg text-ink-primary flex flex-col justify-center pt-safe pb-safe">
      <OfflineBanner />
      <Toast message={toastMessage} onDismiss={dismissToast} />

      <main className="mx-auto w-full max-w-xl md:max-w-4xl px-4 py-6 md:py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Coluna Principal: Formulário de Autenticação */}
          <div className="md:col-span-7 overflow-hidden rounded-xl border border-border bg-surface-card shadow-[0_2px_8px_rgba(9,9,11,0.05)] animate-spring-up">
            {/* Faixa Superior Industrial Dark Graphite */}
            <div className="bg-surface-dark text-zinc-100 px-6 py-5 border-b border-zinc-800 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                  <SystemIcon name="tire" className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Borracharia</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  <SystemIcon name="motorcycle" className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Mecânica Motos</span>
                </span>
              </div>

              <div>
                <h1
                  data-testid="login-title"
                  className="text-xl font-semibold text-white tracking-tight"
                >
                  Borracharia e Mecânica Motos
                </h1>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Sistema Integrado de Gestão Operacional, Pátio e Finanças
                </p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {bannerMessage && (
                <AlertBanner
                  variant="danger"
                  message={bannerMessage}
                  testId="login-error-banner"
                  onClose={() => {
                    setApiError(null);
                    clearSessionExpiredBanner();
                  }}
                />
              )}

              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
                <TextField
                  label="Usuário"
                  placeholder="Ex.: dono1 ou func_borracharia"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                    if (usernameError) setUsernameError(null);
                  }}
                  error={usernameError}
                  errorTestId="login-username-error"
                  data-testid="login-username-input"
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="username"
                  disabled={isLoading}
                />

                <PasswordInput
                  label="Senha de acesso"
                  placeholder="Digite sua senha"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  error={passwordError}
                  errorTestId="login-password-error"
                  data-testid="login-password-input"
                  toggleTestId="login-password-toggle"
                  autoComplete="current-password"
                  disabled={isLoading}
                />

                <div className="flex items-center gap-1.5 text-xs text-ink-secondary pt-0.5">
                  <SystemIcon name="lock" className="h-3.5 w-3.5 text-ink-secondary shrink-0" />
                  <span>Sessão autenticada mantida neste dispositivo por 30 dias.</span>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  isLoading={isLoading}
                  loadingText="Autenticando..."
                  data-testid="login-submit-button"
                >
                  Entrar no sistema
                </Button>
              </form>
            </div>
          </div>

          {/* Coluna Lateral: Seletor Técnico de Credenciais do Ambiente */}
          <aside
            data-testid="login-quick-access-panel"
            aria-label="Perfis de acesso rápido para demonstração"
            className="md:col-span-5 rounded-xl border border-border bg-surface-card p-5 shadow-[0_1px_3px_rgba(9,9,11,0.04)] space-y-4 animate-spring-up"
          >
            <div className="space-y-1 border-b border-border pb-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  <SystemIcon name="key" className="h-3.5 w-3.5" />
                  <span>Ambiente Local</span>
                </span>
                <span className="rounded bg-surface-muted border border-border px-2 py-0.5 font-mono text-xs font-medium text-ink-secondary">
                  1-Click Auth
                </span>
              </div>
              <h2 className="text-base font-semibold text-ink-primary tracking-tight">
                Credenciais de Operação
              </h2>
              <p className="text-xs text-ink-secondary">
                Selecione um perfil para preencher as credenciais automaticamente:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2">
              {QUICK_CREDENTIALS.map((cred) => {
                const isSelected = username === cred.username;
                return (
                  <button
                    key={cred.username}
                    type="button"
                    data-testid={`login-quick-fill-${cred.username}`}
                    onClick={() => handleQuickFill(cred)}
                    disabled={isLoading}
                    aria-pressed={isSelected}
                    className={`flex min-h-[54px] w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                      isSelected
                        ? 'border-brand-primary bg-surface-muted/90 ring-1 ring-brand-primary'
                        : 'border-border bg-surface-card hover:border-border-strong hover:bg-surface-bg'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
                      >
                        <SystemIcon name={cred.icon} className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-sm text-ink-primary truncate">
                            {cred.label}
                          </span>
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${cred.dotColorClass}`}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-xs font-semibold text-ink-primary">
                            {cred.username}
                          </span>
                          <span className="text-xs text-ink-secondary">
                            • {cred.unitBadge}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-medium ${
                        isSelected
                          ? 'border-brand-primary bg-brand-primary text-white'
                          : 'border-border bg-surface-muted text-ink-secondary'
                      }`}
                    >
                      {isSelected ? 'Ativo' : 'Usar'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg border border-border bg-surface-bg px-3 py-2.5 text-xs text-ink-secondary flex items-center justify-between gap-2">
              <span className="font-medium text-ink-secondary">Senha padrão:</span>
              <code className="font-mono text-xs font-semibold text-ink-primary bg-surface-card border border-border px-2 py-0.5 rounded select-all">
                {DEFAULT_DEMO_PASSWORD}
              </code>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};
