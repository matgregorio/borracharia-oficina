import React, { useEffect, useState } from 'react';
import { Button } from '../../design-system';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosModal, setShowIosModal] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const checkStandalone =
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: standalone)').matches) ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    setIsStandalone(checkStandalone);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (isStandalone) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      setShowIosModal(true);
    }
  };

  return (
    <div
      data-testid="pwa-install-banner"
      className="rounded-xl border-2 border-border bg-surface-card p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-ink-primary">
            📲 Usar como aplicativo na tela inicial
          </h3>
          <p className="text-xs-safe text-ink-secondary">
            Acesso em 1 toque na tela do celular, sem precisar abrir o navegador.
          </p>
        </div>
      </div>

      <Button
        variant="secondary"
        size="default"
        fullWidth
        data-testid="pwa-install-button"
        onClick={() => void handleInstallClick()}
      >
        📲 Instalar aplicativo no celular
      </Button>

      {showIosModal && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="pwa-ios-instructions-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/75 p-0 sm:p-4"
        >
          <div className="w-full max-w-xl rounded-t-2xl sm:rounded-2xl border-2 border-border-strong bg-surface-card p-5 space-y-4 shadow-2xl">
            <h2 className="text-xl font-bold text-ink-primary">
              📲 Como instalar no celular (iPhone / Android)
            </h2>

            <div className="space-y-3 text-base text-ink-primary">
              <div className="rounded-xl border border-border bg-surface-bg p-3">
                <strong>No iPhone (Safari):</strong>
                <ol className="mt-1 list-decimal pl-5 space-y-1 text-xs-safe text-ink-secondary">
                  <li>
                    Toque no botão <strong>Compartilhar [⬆️]</strong> na barra do Safari lá embaixo.
                  </li>
                  <li>
                    Role para baixo e toque em <strong>"Adicionar à Tela de Início" [➕]</strong>.
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-border bg-surface-bg p-3">
                <strong>No Android (Chrome):</strong>
                <ol className="mt-1 list-decimal pl-5 space-y-1 text-xs-safe text-ink-secondary">
                  <li>
                    Toque nos <strong>3 pontinhos [⋮]</strong> no canto superior direito do Chrome.
                  </li>
                  <li>
                    Toque em <strong>"Instalar aplicativo"</strong> ou{' '}
                    <strong>"Adicionar à tela inicial"</strong>.
                  </li>
                </ol>
              </div>
            </div>

            <Button variant="primary" fullWidth onClick={() => setShowIosModal(false)}>
              Entendi, fechar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
