import React, { useEffect, useState } from 'react';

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
  const styles: Record<AlertVariant, { box: string; icon: string }> = {
    danger: {
      box: 'bg-status-danger-bg border-status-danger-border text-status-danger-text',
      icon: '[!]',
    },
    warning: {
      box: 'bg-status-warning-bg border-status-warning-border text-status-warning-text',
      icon: '[!]',
    },
    success: {
      box: 'bg-status-success-bg border-status-success-border text-status-success-text',
      icon: '[✓]',
    },
    info: {
      box: 'bg-status-info-bg border-status-info-border text-status-info-text',
      icon: '[ℹ️]',
    },
  };

  const current = styles[variant];

  return (
    <div
      role="alert"
      data-testid={testId}
      className={`flex items-start justify-between gap-3 rounded-xl border-2 p-4 text-base font-semibold ${current.box}`}
    >
      <div className="flex items-start gap-2.5">
        <span aria-hidden="true" className="font-bold">
          {current.icon}
        </span>
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar aviso"
          className="min-h-[48px] min-w-[48px] -m-2 flex items-center justify-center rounded-lg font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          ✕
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
        className="w-full bg-status-warning-bg text-status-warning-text border-b-2 border-status-warning-border px-4 py-2 text-center text-xs font-bold shadow-md"
      >
        ⚠️ Você está sem internet. O sistema continuará exibindo as telas carregadas.
      </div>
    );
  }

  if (showRestored) {
    return (
      <div
        role="status"
        data-testid="online-restored-toast"
        className="w-full bg-status-success-solid px-4 py-2 text-center text-xs font-bold text-white shadow-md animate-spring-fade"
      >
        ✓ Conexão com a internet restabelecida.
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
      <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-status-success-border bg-[#14532D] px-4 py-3 text-base font-bold text-white shadow-lg">
        <span>{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar notificação"
          className="min-h-[48px] min-w-[48px] -my-2 -mr-2 flex items-center justify-center rounded-lg font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          ✕
        </button>
      </div>
    </div>
  );
};
