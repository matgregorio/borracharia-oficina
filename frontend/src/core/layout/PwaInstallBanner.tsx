import React, { useEffect, useState } from 'react';
import { BottomSheetModal, Button, SystemIcon } from '../../design-system';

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
      className="rounded-lg border border-border bg-surface-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
        >
          <SystemIcon name="shield" className="h-4 w-4" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-ink-primary">
            Instalar Aplicativo (PWA)
          </h3>
          <p className="text-xs text-ink-secondary">
            Adicione à tela inicial para operação em tela cheia e acesso rápido no pátio.
          </p>
        </div>
      </div>

      <Button
        variant="secondary"
        size="default"
        data-testid="pwa-install-button"
        onClick={() => void handleInstallClick()}
        className="shrink-0"
      >
        Instalar no dispositivo
      </Button>

      <BottomSheetModal
        isOpen={showIosModal}
        onClose={() => setShowIosModal(false)}
        ariaLabelledBy="pwa-ios-modal-title"
        testId="pwa-ios-instructions-modal"
      >
        <div className="space-y-4">
          <h2 id="pwa-ios-modal-title" className="text-lg font-semibold text-ink-primary">
            Instalação no Dispositivo Móvel (iOS / Android)
          </h2>

          <div className="space-y-3 text-sm text-ink-primary">
            <div className="rounded-lg border border-border bg-surface-bg p-3">
              <strong>No iPhone (Safari):</strong>
              <ol className="mt-1 list-decimal pl-5 space-y-1 text-xs text-ink-secondary">
                <li>
                  Toque no botão <strong>Compartilhar</strong> na barra inferior do Safari.
                </li>
                <li>
                  Selecione a opção <strong>"Adicionar à Tela de Início"</strong>.
                </li>
              </ol>
            </div>

            <div className="rounded-lg border border-border bg-surface-bg p-3">
              <strong>No Android (Chrome):</strong>
              <ol className="mt-1 list-decimal pl-5 space-y-1 text-xs text-ink-secondary">
                <li>
                  Toque no menu de opções no canto superior direito do Chrome.
                </li>
                <li>
                  Selecione <strong>"Instalar aplicativo"</strong> ou{' '}
                  <strong>"Adicionar à tela inicial"</strong>.
                </li>
              </ol>
            </div>
          </div>

          <Button variant="primary" size="default" fullWidth onClick={() => setShowIosModal(false)}>
            Entendi, fechar
          </Button>
        </div>
      </BottomSheetModal>
    </div>
  );
};
