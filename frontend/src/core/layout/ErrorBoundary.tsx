import React from 'react';
import { Button, SystemIcon } from '../../design-system';

export interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkLoadError: boolean;
}

function isDynamicImportError(error: Error): boolean {
  const message = `${error.name || ''} ${error.message || ''}`;
  return (
    error.name === 'ChunkLoadError' ||
    /ChunkLoadError/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message) ||
    /Loading chunk [\d]+ failed/i.test(message)
  );
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      isChunkLoadError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      isChunkLoadError: isDynamicImportError(error),
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, errorInfo);
    }
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleGoHome = (): void => {
    window.location.href = '/';
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { isChunkLoadError } = this.state;

    return (
      <div
        role="alert"
        data-testid="error-boundary-fallback"
        className="min-h-screen min-h-[100dvh] bg-surface-bg text-ink-primary flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md rounded-xl border border-border bg-surface-card p-6 text-center shadow-lg space-y-4">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-status-danger-border bg-status-danger-bg text-status-danger-text"
            aria-hidden="true"
          >
            <SystemIcon name="alert-triangle" className="h-5 w-5" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold text-ink-primary tracking-tight">
              {isChunkLoadError
                ? 'Nova atualização disponível ou conexão instável'
                : 'Algo deu errado nesta tela'}
            </h1>
            <p className="text-sm text-ink-secondary">
              {isChunkLoadError
                ? 'Não foi possível carregar esta parte do sistema. Verifique sua conexão e recarregue para continuar com a versão mais recente.'
                : 'Ocorreu um erro inesperado ao exibir esta página. Seus dados salvos continuam seguros.'}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Button
              type="button"
              variant="primary"
              fullWidth
              data-testid="error-boundary-reload-button"
              onClick={this.handleReload}
            >
              Tentar novamente
            </Button>
            <Button
              type="button"
              variant="secondary"
              fullWidth
              data-testid="error-boundary-home-button"
              onClick={this.handleGoHome}
            >
              Voltar para o Início
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
