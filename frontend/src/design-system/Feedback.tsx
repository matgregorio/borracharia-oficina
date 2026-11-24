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
      className={`flex items-start justify-between gap-3 rounded-lg border px-3.5 py-3 text-sm font-medium ${current.box}`}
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
          className="min-h-[36px] min-w-[36px] -m-1.5 flex items-center justify-center rounded-md hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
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
        data-testid="offline-indicator-banner"
        className="w-full bg-status-warning-bg text-status-warning-text border-b border-status-warning-border px-4 py-2 text-center text-xs font-semibold flex items-center justify-center gap-1.5"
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
      data-testid="toast-notification"
      className="mx-auto max-w-xl md:max-w-3xl lg:max-w-5xl px-4 pt-3"
    >
      <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-surface-dark px-4 py-2.5 text-sm font-medium text-white shadow-lg">
        <div className="flex items-center gap-2">
          <SystemIcon name="check-circle" className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{message}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar notificação"
          className="min-h-[36px] min-w-[36px] -my-1 -mr-1 flex items-center justify-center rounded-md text-zinc-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
        >
          <SystemIcon name="close" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
