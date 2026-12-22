import React, { useEffect, useState } from 'react';
import { SystemIcon, type IconName } from './Icons';

export type AlertVariant = 'danger' | 'warning' | 'success' | 'info';

export interface AlertBannerProps {
  variant?: AlertVariant;
  message: string;
  onClose?: () => void;
  testId?: string;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant = 'danger',
  message,
  onClose,
  testId,
}) => {
  const styles: Record<AlertVariant, { box: string; icon: IconName }> = {
    danger: {
      box: 'bg-status-danger-bg border-status-danger-border text-status-danger-text',
      icon: 'alert-triangle',
    },
    warning: {
      box: 'bg-status-warning-bg border-status-warning-border text-status-warning-text',
      icon: 'alert-triangle',
    },
    success: {
      box: 'bg-status-success-bg border-status-success-border text-status-success-text',
      icon: 'check-circle',
    },
    info: {
      box: 'bg-status-info-bg border-status-info-border text-status-info-text',
      icon: 'info',
    },
  };

  const current = styles[variant];

  return (
    <div
      role="alert"
      data-testid={testId}
      className={`flex items-start justify-between gap-3 rounded-lg border px-3.5 py-3 text-sm font-medium animate-page-enter ${current.box}`}
    >
      <div className="flex items-start gap-2.5">
        <span aria-hidden="true" className="mt-0.5 shrink-0">
          <SystemIcon name={current.icon} className="h-4 w-4" />
        </span>
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar aviso"
          className="min-h-[36px] min-w-[36px] -m-1.5 flex items-center justify-center rounded-md transition-tactile active:scale-[0.94] touch-manipulation hover:bg-black/5 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
        >
          <SystemIcon name="close" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export const OfflineBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [showRestored, setShowRestored] = useState<boolean>(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const handleOnline = () => {
      setIsOffline(false);
      setShowRestored(true);
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        setShowRestored(false);
      }, 3000);
    };

    const handleOffline = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      setShowRestored(false);
      setIsOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOffline) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="offline-indicator-banner"
        className="w-full bg-status-warning-bg text-status-warning-text border-b border-status-warning-border px-4 py-2 text-center text-xs font-semibold flex items-center justify-center gap-1.5 animate-spring-fade"
      >
        <SystemIcon name="alert-triangle" className="h-3.5 w-3.5 shrink-0" />
        <span>Modo offline ativo. O sistema continuará exibindo os dados sincronizados.</span>
      </div>
    );
  }

  if (showRestored) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="online-restored-toast"
        className="w-full bg-status-success-solid px-4 py-2 text-center text-xs font-semibold text-white flex items-center justify-center gap-1.5 animate-spring-fade"
      >
        <SystemIcon name="check-circle" className="h-3.5 w-3.5 shrink-0" />
        <span>Conexão com o servidor restabelecida.</span>
      </div>
    );
  }

  return null;
};

export interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

/**
 * Toast flutuante estilo Sonner (Emil Kowalski):
 * - Posição fixa com safe-area para zero Layout Shift (CLS = 0).
 * - Entrada GPU-only via transform + opacity com curva spring.
 */
export const Toast: React.FC<ToastProps> = ({ message, onDismiss }) => {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, 4000);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="toast-notification"
      className="fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-6 sm:inset-x-auto sm:right-6 z-50 pointer-events-none px-4"
    >
      <div className="mx-auto sm:mx-0 max-w-md sm:min-w-[300px] pointer-events-auto animate-toast-up">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/90 dark:border-zinc-700/80 bg-zinc-950/95 dark:bg-zinc-900/95 backdrop-blur-md px-4 py-3 text-sm font-medium text-white shadow-[0_10px_28px_rgba(9,9,11,0.22),0_0_0_1px_rgba(255,255,255,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.08)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <SystemIcon name="check-circle" className="h-3.5 w-3.5" />
            </span>
            <span className="leading-snug">{message}</span>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar notificação"
            className="min-h-[36px] min-w-[36px] -my-1 -mr-1.5 flex shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-tactile active:scale-[0.94] touch-manipulation hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <SystemIcon name="close" className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
