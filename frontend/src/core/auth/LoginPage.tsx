import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import { isClientMockApiEnabled } from '../../api/mockEngine';
import {
  AlertBanner,
  Button,
  OfflineBanner,
  PasswordInput,
  Surface3DCard,
  SystemIcon,
  TextField,
  Toast,
  type IconName,
} from '../../design-system';
import { triggerHapticFeedback } from '../../utils/format';
import { ThemeToggleButton } from '../theme/ThemeToggleButton';
import { useAuth } from './AuthContext';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityAccounts {
  id?: {
    initialize: (config: {
      client_id: string;
      callback: (response: GoogleCredentialResponse) => void;
      auto_select?: boolean;
      cancel_on_tap_outside?: boolean;
    }) => void;
    renderButton: (
      parent: HTMLElement,
      options: {
        theme?: 'outline' | 'filled_blue' | 'filled_black';
        size?: 'large' | 'medium' | 'small';
        shape?: 'rectangular' | 'pill' | 'circle' | 'square';
        text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
        logo_alignment?: 'left' | 'center';
        width?: number;
        locale?: string;
      }
    ) => void;
  };
}

declare global {
  interface Window {
    google?: {
      accounts?: GoogleIdentityAccounts;
    };
  }
}

interface QuickCredential {
  username: string;
  email: string;
  label: string;
  roleBadge: string;
  unitBadge: string;
  icon: IconName;
  dotColorClass: string;
}

const QUICK_CREDENTIALS: QuickCredential[] = [
  {
    username: 'dono1',
    email: 'dono1@oficina.local',
    label: 'Carlos Dono',
    roleBadge: 'OWNER • ADMIN',
    unitBadge: 'Acesso Global',
    icon: 'shield',
    dotColorClass: 'bg-zinc-900 dark:bg-zinc-200',
  },
  {
    username: 'dono2',
    email: 'dono2@oficina.local',
    label: 'Roberto Dono',
    roleBadge: 'OWNER • ADMIN',
    unitBadge: 'Acesso Global',
    icon: 'key',
    dotColorClass: 'bg-zinc-900 dark:bg-zinc-200',
  },
  {
    username: 'func_borracharia',
    email: 'borracharia@oficina.local',
    label: 'João Borracheiro',
    roleBadge: 'OPERADOR',
    unitBadge: 'Unidade Borracharia',
    icon: 'tire',
    dotColorClass: 'bg-blue-600',
  },
  {
    username: 'func_motos',
    email: 'motos@oficina.local',
    label: 'Pedro Mecânico',
    roleBadge: 'OPERADOR',
    unitBadge: 'Unidade Mecânica Motos',
    icon: 'motorcycle',
    dotColorClass: 'bg-amber-600',
  },
];

const DEFAULT_DEMO_PASSWORD = 'Borracharia@2026';

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'h-4 w-4 shrink-0' }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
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

export const LoginPage: React.FC = () => {
  const {
    isAuthenticated,
    login,
    loginWithGoogle,
    toastMessage,
    dismissToast,
    sessionExpiredBanner,
    clearSessionExpiredBanner,
  } = useAuth();
  const navigate = useNavigate();

  const envGoogleClientId = (
    (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined) || ''
  ).trim();
  const envGoogleOnly = import.meta.env?.VITE_GOOGLE_ONLY === 'true';
  const isMockApi = isClientMockApiEnabled();

  const [googleClientId, setGoogleClientId] = useState<string>(envGoogleClientId);
  const [isGoogleOnly, setIsGoogleOnly] = useState<boolean>(envGoogleOnly);
  const [gsiReady, setGsiReady] = useState<boolean>(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const googleButtonRef = useRef<HTMLDivElement | null>(null);

  const handleGoogleCredential = useCallback(
    async (credential: string) => {
      if (!credential) {
        setApiError('Não foi possível obter a credencial da conta Google. Tente novamente.');
        return;
      }
      clearSessionExpiredBanner();
      setUsernameError(null);
      setPasswordError(null);
      setApiError(null);
      setIsGoogleLoading(true);
      try {
        await loginWithGoogle(credential);
        navigate('/', { replace: true });
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.code === 'OFFLINE' || err.code === 'NETWORK_ERROR') {
            setApiError(
              'Sem internet no celular. Conecte no Wi-Fi ou ligue os dados móveis para entrar.'
            );
          } else if (err.status === 403 || err.status === 401 || err.status === 503) {
            setApiError(err.message);
          } else if (err.status >= 500) {
            setApiError(
              'O sistema está indisponível agora. Aguarde alguns segundos e tente de novo.'
            );
          } else {
            setApiError(err.message);
          }
        } else {
          setApiError(
            'Não foi possível validar sua conta Google agora. Tente novamente em instantes.'
          );
        }
      } finally {
        setIsGoogleLoading(false);
      }
    },
    [clearSessionExpiredBanner, loginWithGoogle, navigate]
  );

  // Busca configuração pública de autenticação quando não definida via env estática
  useEffect(() => {
    if (isAuthenticated) return;
    let active = true;
    const loadAuthConfig = async () => {
      try {
        const cfg = await apiClient.getAuthConfig();
        if (!active || !cfg) return;
        if (!envGoogleClientId && typeof cfg.google_client_id === 'string' && cfg.google_client_id.trim()) {
          setGoogleClientId(cfg.google_client_id.trim());
        }
        if (cfg.google_only === true) {
          setIsGoogleOnly(true);
        }
      } catch {
        // Fallback silencioso para variáveis de ambiente locais
      }
    };
    void loadAuthConfig();
    return () => {
      active = false;
    };
  }, [envGoogleClientId, isAuthenticated]);

  // Inicializa o botão oficial Google Identity Services quando googleClientId está configurado
  useEffect(() => {
    if (isAuthenticated || !googleClientId) return;

    let cancelled = false;
    let attempts = 0;

    const tryInitGsi = (): boolean => {
      if (cancelled) return true;
      const gsi = window.google?.accounts?.id;
      const container = googleButtonRef.current;
      if (!gsi || !container) return false;

      container.innerHTML = '';
      gsi.initialize({
        client_id: googleClientId,
        callback: (response) => {
          if (response?.credential) {
            void handleGoogleCredential(response.credential);
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      const buttonWidth = Math.min(Math.max(container.clientWidth || 320, 240), 400);
      gsi.renderButton(container, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        logo_alignment: 'left',
        width: buttonWidth,
        locale: 'pt-BR',
      });
      setGsiReady(true);
      return true;
    };

    if (tryInitGsi()) return;

    const timer = window.setInterval(() => {
      attempts += 1;
      if (tryInitGsi() || attempts >= 25) {
        window.clearInterval(timer);
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [googleClientId, handleGoogleCredential, isAuthenticated]);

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

  const handleMockGoogleLogin = (email: string) => {
    if (isLoading || isGoogleLoading) return;
    triggerHapticFeedback(25);
    void handleGoogleCredential(`mock-google:${email}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isGoogleLoading) return;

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
        if (err.code === 'GOOGLE_AUTH_REQUIRED') {
          setApiError(err.message);
        } else if (err.status === 401) {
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
  const anyLoading = isLoading || isGoogleLoading;

  return (
    <div className="min-h-screen min-h-[100dvh] bg-surface-bg text-ink-primary flex flex-col justify-center pt-safe pb-safe">
      <OfflineBanner />
      <Toast message={toastMessage} onDismiss={dismissToast} />

      <main
        className={`mx-auto w-full px-4 py-6 md:py-10 ${
          isGoogleOnly ? 'max-w-lg' : 'max-w-xl md:max-w-4xl'
        }`}
      >
        <div className="mb-3 flex items-center justify-end">
          <ThemeToggleButton
            testId="login-theme-toggle-button"
            variant="surface"
            showLabel
          />
        </div>

        <div
          className={
            isGoogleOnly
              ? 'grid grid-cols-1 gap-5 items-start'
              : 'grid grid-cols-1 md:grid-cols-12 gap-5 items-start'
          }
        >
          {/* Coluna Principal: Autenticação Google Allowlist (+ acesso local em dev/test) */}
          <Surface3DCard
            maxTiltDeg={2.5}
            glowTone="blue"
            className={`${
              isGoogleOnly ? 'col-span-1' : 'md:col-span-7'
            } rounded-xl bg-surface-card shadow-[0_2px_10px_rgba(9,9,11,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] animate-spring-up`}
          >
            {/* Faixa Superior Industrial Dark Graphite */}
            <div className="relative bg-surface-dark text-zinc-100 px-6 py-5 border-b border-zinc-800 space-y-3 overflow-hidden">
              <svg
                aria-hidden="true"
                viewBox="0 0 240 80"
                className="pointer-events-none absolute -right-6 -top-4 h-24 w-48 opacity-20"
                fill="none"
              >
                <circle cx="190" cy="40" r="34" stroke="#60A5FA" strokeWidth="1" strokeDasharray="4 4" />
                <circle cx="190" cy="40" r="20" stroke="#F59E0B" strokeWidth="1" />
                <line x1="130" y1="40" x2="236" y2="40" stroke="#52525B" strokeWidth="0.75" />
              </svg>

              <div className="relative flex flex-wrap items-center justify-between gap-2">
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

                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 animate-live-pulse" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  <span>Online</span>
                </span>
              </div>

              <div className="relative">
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

              {/* Bloco Principal: Entrar com Conta Google (Allowlist) */}
              <section
                data-testid="google-login-section"
                aria-label="Entrar com Conta Google"
                className="rounded-xl border border-border bg-surface-bg/70 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <GoogleMark className="h-4 w-4 shrink-0" />
                      <h2 className="text-sm font-semibold text-ink-primary tracking-tight">
                        Entrar com Conta Google
                      </h2>
                    </div>
                    <p className="text-xs text-ink-secondary leading-relaxed">
                      Acesso exclusivo para contas Google previamente cadastradas pelo dono.
                    </p>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-md border border-border bg-surface-card px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary">
                    <SystemIcon name="shield" className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Allowlist</span>
                  </span>
                </div>

                {googleClientId ? (
                  <div className="space-y-2">
                    <div
                      ref={googleButtonRef}
                      data-testid="google-gsi-button-container"
                      className="min-h-[44px] w-full flex items-center justify-center overflow-hidden"
                    />
                    {!gsiReady && (
                      <p className="text-center text-xs text-ink-secondary">
                        Carregando botão seguro do Google...
                      </p>
                    )}
                    {isGoogleLoading && (
                      <p className="text-center text-xs font-medium text-brand-primary">
                        Validando conta Google autorizada...
                      </p>
                    )}
                  </div>
                ) : isMockApi ? (
                  <div
                    data-testid="google-mock-allowlist-panel"
                    className="space-y-2.5 pt-1"
                  >
                    <button
                      type="button"
                      data-testid="google-mock-login-mateusgregorio178"
                      disabled={anyLoading}
                      onClick={() => handleMockGoogleLogin('mateusgregorio178@gmail.com')}
                      className="flex min-h-[50px] w-full items-center justify-between gap-3 rounded-lg border border-brand-primary bg-surface-card px-3.5 py-2.5 text-left shadow-sm transition-tactile active:scale-[0.98] touch-manipulation hover:bg-surface-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-60"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <GoogleMark className="h-5 w-5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-ink-primary truncate">
                            Continuar como Mateus Gregório
                          </div>
                          <div className="font-mono text-xs text-ink-secondary truncate">
                            mateusgregorio178@gmail.com • Dono
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-brand-primary px-2 py-0.5 font-mono text-[11px] font-semibold text-white dark:text-zinc-950">
                        {isGoogleLoading ? 'Entrando...' : 'Autorizado'}
                      </span>
                    </button>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {QUICK_CREDENTIALS.slice(0, 3).map((cred) => (
                        <button
                          key={cred.email}
                          type="button"
                          data-testid={`google-mock-login-${cred.username}`}
                          disabled={anyLoading}
                          onClick={() => handleMockGoogleLogin(cred.email)}
                          className="flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-surface-card px-3 py-2 text-left text-xs transition-tactile active:scale-[0.98] touch-manipulation hover:border-border-strong hover:bg-surface-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-60"
                        >
                          <GoogleMark className="h-3.5 w-3.5 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-semibold text-ink-primary truncate">
                              {cred.label}
                            </div>
                            <div className="font-mono text-[11px] text-ink-secondary truncate">
                              {cred.email}
                            </div>
                          </div>
                        </button>
                      ))}

                      <button
                        type="button"
                        data-testid="google-mock-login-unauthorized"
                        disabled={anyLoading}
                        onClick={() => handleMockGoogleLogin('visitante@gmail.com')}
                        className="flex min-h-[44px] items-center gap-2 rounded-lg border border-dashed border-red-300 bg-red-50/60 px-3 py-2 text-left text-xs transition-tactile active:scale-[0.98] touch-manipulation hover:bg-red-50 dark:border-red-500/40 dark:bg-red-950/40 dark:hover:bg-red-950/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-60"
                      >
                        <SystemIcon name="lock" className="h-3.5 w-3.5 text-red-600 dark:text-red-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-red-800 dark:text-red-200 truncate">
                            Testar bloqueio (403)
                          </div>
                          <div className="font-mono text-[11px] text-red-700 dark:text-red-300 truncate">
                            visitante@gmail.com
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-border bg-surface-card px-3 py-2.5 text-xs text-ink-secondary flex items-center gap-2">
                    <SystemIcon name="lock" className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                    <span>
                      Login Google pronto para ativar assim que{' '}
                      <code className="font-mono text-[11px] text-ink-primary">
                        VITE_GOOGLE_CLIENT_ID
                      </code>{' '}
                      for configurado no ambiente.
                    </span>
                  </div>
                )}

                {isGoogleOnly && (
                  <div className="flex items-center gap-1.5 text-xs text-ink-secondary pt-1">
                    <SystemIcon name="lock" className="h-3.5 w-3.5 text-ink-secondary shrink-0" />
                    <span>Sessão autenticada mantida neste dispositivo por 30 dias.</span>
                  </div>
                )}
              </section>

              {/* Formulário local exibido apenas fora do modo produção Google-Only */}
              {!isGoogleOnly && (
                <>
                  <div className="relative flex items-center py-0.5" aria-hidden="true">
                    <div className="flex-grow border-t border-border" />
                    <span className="mx-3 shrink-0 font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
                      ou acesso local
                    </span>
                    <div className="flex-grow border-t border-border" />
                  </div>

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
                      disabled={anyLoading}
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
                      disabled={anyLoading}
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
                      disabled={anyLoading}
                    >
                      Entrar no sistema
                    </Button>
                  </form>
                </>
              )}
            </div>
          </Surface3DCard>

          {/* Coluna Lateral: Seletor Técnico de Credenciais do Ambiente (oculto em produção Google-Only) */}
          {!isGoogleOnly && (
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
                      disabled={anyLoading}
                      aria-pressed={isSelected}
                      className={`flex min-h-[54px] w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-tactile active:scale-[0.98] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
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
                        className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-medium transition-tactile ${
                          isSelected
                            ? 'border-brand-primary bg-brand-primary text-white dark:text-zinc-950'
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
          )}
        </div>
      </main>
    </div>
  );
};
