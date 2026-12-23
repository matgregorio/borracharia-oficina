import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheetModal, Button, SystemIcon } from '../../design-system';
import { isAdminOrOwner, isSuperAdmin, triggerHapticFeedback } from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../layout/AppShell';
import { usePwaInstall } from '../pwa/PwaInstallContext';

export const SettingsHomePage: React.FC = () => {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();
  const { isInstalled, isIOS, canPromptInstall, triggerInstall } = usePwaInstall();

  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [isPromptingInstall, setIsPromptingInstall] = useState(false);

  if (!isAdminOrOwner(user?.role)) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  const userIsSuperAdmin = isSuperAdmin(user?.role);

  const handleInstallClick = async () => {
    triggerHapticFeedback(25);
    if (canPromptInstall) {
      setIsPromptingInstall(true);
      try {
        const outcome = await triggerInstall();
        if (outcome === 'accepted') {
          showToast('✓ Aplicativo instalado com sucesso na tela inicial!');
        } else if (outcome === 'unavailable') {
          setInstallGuideOpen(true);
        }
      } finally {
        setIsPromptingInstall(false);
      }
      return;
    }

    setInstallGuideOpen(true);
  };

  return (
    <AppShell title="Configurações do Sistema" showBottomNav={true}>
      <div className="space-y-5">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            Administração e Governança da Unidade
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {userIsSuperAdmin && (
              <button
                type="button"
                data-testid="settings-link-modules"
                onClick={() => navigate('/configuracoes/modulos')}
                className="flex min-h-[72px] w-full items-center justify-between rounded-lg border border-border bg-surface-card p-4 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/40 dark:bg-violet-950/50 dark:text-violet-300"
                  >
                    <SystemIcon name="sliders" className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-semibold text-ink-primary">
                        Módulos da Unidade
                      </span>
                      <span className="inline-flex items-center rounded-md border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:border-violet-500/40 dark:bg-violet-950/60 dark:text-violet-200">
                        SuperAdmin
                      </span>
                    </div>
                    <span className="block text-xs text-ink-secondary">
                      Habilitar ou desativar módulos na Borracharia e Oficina de Motos
                    </span>
                  </div>
                </div>
                <SystemIcon name="chevron-right" className="h-4 w-4 text-ink-secondary shrink-0" />
              </button>
            )}

            <button
              type="button"
              data-testid="settings-link-users"
              onClick={() => navigate('/configuracoes/usuarios')}
              className="flex min-h-[72px] w-full items-center justify-between rounded-lg border border-border bg-surface-card p-4 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
                >
                  <SystemIcon name="user-plus" className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-ink-primary">
                    Funcionários e Proprietários
                  </span>
                  <span className="block text-xs text-ink-secondary">
                    Gerenciar credenciais, permissões e vínculos de unidade
                  </span>
                </div>
              </div>
              <SystemIcon name="chevron-right" className="h-4 w-4 text-ink-secondary shrink-0" />
            </button>

            <button
              type="button"
              data-testid="settings-link-fiscal"
              onClick={() => navigate('/configuracoes/fiscal')}
              className="flex min-h-[72px] w-full items-center justify-between rounded-lg border border-border bg-surface-card p-4 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
                >
                  <SystemIcon name="fiscal" className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-ink-primary">
                    Configuração Fiscal
                  </span>
                  <span className="block text-xs text-ink-secondary">
                    CNPJ, certificado digital A1, séries e ambiente de emissão
                  </span>
                </div>
              </div>
              <SystemIcon name="chevron-right" className="h-4 w-4 text-ink-secondary shrink-0" />
            </button>
          </div>
        </div>

        {/* Cartão de Instalação do Aplicativo (PWA) */}
        <section className="space-y-3" aria-labelledby="settings-pwa-heading">
          <p
            id="settings-pwa-heading"
            className="text-xs font-semibold uppercase tracking-wider text-ink-secondary"
          >
            Aplicativo no Dispositivo
          </p>

          <div
            data-testid="settings-install-app-card"
            className="rounded-xl border border-border bg-surface-card p-4 sm:p-5 shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] space-y-3.5"
          >
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-primary/20 bg-brand-light text-brand-primary dark:border-blue-500/30 dark:bg-blue-950/50 dark:text-blue-300"
              >
                <SystemIcon name="zap" className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="text-sm font-semibold text-ink-primary">
                  Instalar Aplicativo (PWA)
                </h2>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Tenha acesso em tela cheia direto da tela inicial do celular ou computador, com abertura instantânea no balcão da oficina.
                </p>
              </div>
            </div>

            {isInstalled ? (
              <div
                data-testid="settings-install-app-installed-badge"
                className="inline-flex items-center gap-2 rounded-lg border border-status-success-border bg-status-success-bg px-3 py-2 text-xs font-semibold text-status-success-text"
              >
                <SystemIcon name="check-circle" className="h-4 w-4 shrink-0" />
                <span>✓ Aplicativo instalado neste dispositivo</span>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <Button
                  type="button"
                  variant="primary"
                  size="default"
                  isLoading={isPromptingInstall}
                  loadingText="Abrindo instalador..."
                  data-testid="settings-install-app-button"
                  onClick={() => void handleInstallClick()}
                  className="w-full sm:w-auto"
                >
                  {canPromptInstall
                    ? 'Instalar Aplicativo Agora'
                    : 'Instalar / Adicionar à Tela Inicial'}
                </Button>
                <span className="text-xs text-ink-secondary">
                  {canPromptInstall
                    ? 'Instalação direta com 1 toque disponível neste navegador.'
                    : isIOS
                    ? 'No iPhone/iPad, siga o passo a passo rápido pelo Safari.'
                    : 'Veja como fixar o app na tela inicial em iOS, Android ou Chrome.'}
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      <BottomSheetModal
        isOpen={installGuideOpen}
        onClose={() => setInstallGuideOpen(false)}
        title="Instalar Aplicativo na Tela Inicial"
        testId="ios-install-guide-modal"
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
            Adicione o sistema da oficina como aplicativo nativo para abrir sem barra de endereço e com acesso rápido no dia a dia.
          </p>

          {/* Passo a passo iPhone / iPad Safari */}
          <div
            className={`rounded-xl border p-4 space-y-2.5 ${
              isIOS
                ? 'border-blue-500/40 bg-blue-50/70 dark:bg-blue-950/35 dark:border-blue-500/40'
                : 'border-border bg-surface-muted/40 dark:bg-surface-muted/30'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink-primary">
                iPhone / iPad (Safari)
              </h3>
              {isIOS && (
                <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  Seu dispositivo
                </span>
              )}
            </div>
            <ol className="space-y-2 text-xs sm:text-sm text-ink-secondary list-decimal list-inside">
              <li>
                Toque no botão <strong className="text-ink-primary">Compartilhar</strong> (ícone de quadrado com seta para cima na barra inferior do Safari).
              </li>
              <li>
                Role a lista e toque em{' '}
                <strong className="text-ink-primary">Adicionar à Tela de Início</strong>.
              </li>
              <li>
                Confirme tocando em <strong className="text-ink-primary">Adicionar</strong> no canto superior direito.
              </li>
            </ol>
          </div>

          {/* Passo a passo Android / Chrome / Desktop */}
          <div
            className={`rounded-xl border p-4 space-y-2.5 ${
              !isIOS
                ? 'border-blue-500/40 bg-blue-50/70 dark:bg-blue-950/35 dark:border-blue-500/40'
                : 'border-border bg-surface-muted/40 dark:bg-surface-muted/30'
            }`}
          >
            <h3 className="text-sm font-semibold text-ink-primary">
              Android / Computador (Chrome ou Edge)
            </h3>
            <ol className="space-y-2 text-xs sm:text-sm text-ink-secondary list-decimal list-inside">
              <li>
                Toque no <strong className="text-ink-primary">Menu ⋮</strong> no canto superior direito do navegador.
              </li>
              <li>
                Selecione <strong className="text-ink-primary">Instalar aplicativo</strong> ou{' '}
                <strong className="text-ink-primary">Adicionar à tela inicial</strong>.
              </li>
              <li>
                Confirme em <strong className="text-ink-primary">Instalar</strong>.
              </li>
            </ol>
          </div>

          <Button
            type="button"
            variant="primary"
            size="default"
            fullWidth
            onClick={() => setInstallGuideOpen(false)}
          >
            Entendi
          </Button>
        </div>
      </BottomSheetModal>
    </AppShell>
  );
};
