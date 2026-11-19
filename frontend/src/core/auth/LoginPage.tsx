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
import { useAuth } from './AuthContext';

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
    <div className="min-h-screen bg-surface-bg text-ink-primary flex flex-col justify-center">
      <OfflineBanner />
      <Toast message={toastMessage} onDismiss={dismissToast} />

      <div className="mx-auto w-full max-w-xl px-4 py-8">
        <div className="rounded-2xl border-2 border-border bg-surface-card p-6 shadow-md space-y-6">
          {/* Identificação do Sistema */}
          <div className="text-center space-y-2">
            <div className="text-3xl tracking-widest" aria-hidden="true">
              🛞 🛠️ 🏍️
            </div>
            <h1
              data-testid="login-title"
              className="text-2xl font-bold text-ink-primary"
            >
              Borracharia e Mecânica Motos
            </h1>
            <p className="text-base text-ink-secondary">
              Digite seu usuário e sua senha
            </p>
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
              placeholder="Ex.: roberto ou marcos"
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
              🔒 Seu acesso fica salvo neste celular por 30 dias.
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
      </div>
    </div>
  );
};
