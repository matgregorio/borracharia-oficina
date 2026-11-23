import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import {
  AlertBanner,
  Button,
  OfflineBanner,
  PasswordInput,
  TextField,
  Toast,
} from '../../design-system';
import { triggerHapticFeedback } from '../../utils/format';
import { useAuth } from './AuthContext';

interface QuickCredential {
  username: string;
  label: string;
  roleBadge: string;
  unitBadge: string;
  icon: string;
  accentClass: string;
}

const QUICK_CREDENTIALS: QuickCredential[] = [
  {
    username: 'dono1',
    label: 'Carlos Dono',
    roleBadge: 'DONO • ACESSO TOTAL',
    unitBadge: 'Todas as Unidades',
    icon: '👑',
    accentClass: 'border-brand-primary bg-brand-light/40 text-ink-primary',
  },
  {
    username: 'dono2',
    label: 'Roberto Dono',
    roleBadge: 'DONO • ACESSO TOTAL',
    unitBadge: 'Todas as Unidades',
    icon: '🔑',
    accentClass: 'border-brand-primary bg-brand-light/40 text-ink-primary',
  },
  {
    username: 'func_borracharia',
    label: 'João Borracheiro',
    roleBadge: 'FUNCIONÁRIO',
    unitBadge: 'Unidade Borracharia',
    icon: '🛞',
    accentClass: 'border-unit-borracharia bg-unit-borracharia-light/50 text-ink-primary',
  },
  {
    username: 'func_motos',
    label: 'Pedro Mecânico',
    roleBadge: 'FUNCIONÁRIO',
    unitBadge: 'Unidade Mecânica Motos',
    icon: '🏍️',
    accentClass: 'border-unit-mecanica bg-unit-mecanica-light/50 text-ink-primary',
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
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Coluna Principal: Formulário de Autenticação */}
          <div className="md:col-span-7 rounded-2xl border-2 border-border-strong bg-surface-card p-6 shadow-lg space-y-6 animate-spring-up">
            {/* Cabeçalho de Identidade Visual de Alto Contraste */}
            <div className="space-y-3 border-b-2 border-border pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-unit-borracharia px-3 py-1 text-xs-safe font-bold text-white shadow-sm">
                  <span aria-hidden="true">🛞</span>
                  <span>BORRACHARIA</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-unit-mecanica px-3 py-1 text-xs-safe font-bold text-white shadow-sm">
                  <span aria-hidden="true">🏍️</span>
                  <span>MECÂNICA MOTOS</span>
                </span>
              </div>

              <div className="pt-1">
                <h1
                  data-testid="login-title"
                  className="text-2xl font-black text-ink-primary tracking-tight"
                >
                  Borracharia e Mecânica Motos
                </h1>
                <p className="text-base font-medium text-ink-secondary mt-1">
                  Digite seu usuário e sua senha ou toque em um perfil rápido
                </p>
              </div>
            </div>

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

            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
              <TextField
                label="Seu usuário"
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
                label="Sua senha"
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

              <p className="text-xs-safe font-medium text-ink-secondary text-center">
                🔒 Seu acesso fica salvo neste aparelho por 30 dias.
              </p>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                isLoading={isLoading}
                loadingText="Entrando..."
                data-testid="login-submit-button"
              >
                Entrar no sistema
              </Button>
            </form>
          </div>

          {/* Coluna Lateral / Inferior: Painel de Acesso Rápido com Credenciais do Ambiente Local */}
          <aside
            data-testid="login-quick-access-panel"
            aria-label="Perfis de acesso rápido para demonstração"
            className="md:col-span-5 rounded-2xl border-2 border-border-strong bg-surface-card p-5 shadow-md space-y-4 animate-spring-up"
          >
            <div className="space-y-1 border-b border-border pb-3">
              <span className="inline-block rounded-lg bg-brand-light px-2.5 py-0.5 text-xs-safe font-black text-brand-primary uppercase">
                Acesso Rápido (1 Toque)
              </span>
              <h2 className="text-lg font-bold text-ink-primary">
                Credenciais Cadastradas
              </h2>
              <p className="text-xs-safe text-ink-secondary">
                Toque em um perfil abaixo para preencher usuário e senha automaticamente:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2.5">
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
                    className={`flex min-h-[60px] w-full items-center justify-between gap-2 rounded-xl border-2 p-3 text-left transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
                      isSelected
                        ? 'border-brand-primary bg-brand-light ring-2 ring-brand-primary'
                        : `${cred.accentClass} hover:border-brand-primary`
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span aria-hidden="true" className="text-lg">
                          {cred.icon}
                        </span>
                        <span className="font-bold text-base text-ink-primary truncate">
                          {cred.label}
                        </span>
                      </div>
                      <span className="block font-mono text-xs-safe font-bold text-brand-primary">
                        Usuário: {cred.username}
                      </span>
                      <span className="block text-xs-safe font-semibold text-ink-secondary">
                        {cred.roleBadge} • {cred.unitBadge}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-lg border border-border-strong bg-surface-card px-2.5 py-1 text-xs-safe font-bold text-ink-primary">
                      {isSelected ? '✓' : 'Usar'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-border bg-surface-bg p-3 text-xs-safe text-ink-secondary space-y-1">
              <div className="font-bold text-ink-primary">
                🔑 Senha padrão de todos os perfis:
              </div>
              <div className="font-mono text-base font-black text-brand-primary select-all">
                {DEFAULT_DEMO_PASSWORD}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};
