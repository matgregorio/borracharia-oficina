import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../layout/AppShell';

export const SettingsHomePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (user?.role !== 'OWNER') {
    return <ForbiddenScreen reason="owner_only" />;
  }

  return (
    <AppShell title="Ajustes do Sistema" showBottomNav={true}>
      <div className="space-y-4">
        <p className="text-lg font-semibold text-ink-primary">
          O que você quer configurar?
        </p>

        <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 sm:gap-4">
          <button
            type="button"
            data-testid="settings-link-modules"
            onClick={() => navigate('/configuracoes/modulos')}
            className="flex min-h-[76px] w-full items-center justify-between rounded-xl border-2 border-border-strong bg-surface-card p-4 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light active:border-brand-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 touch-manipulation"
          >
            <div className="flex items-center gap-3.5">
              <span aria-hidden="true" className="text-2xl">
                🧩
              </span>
              <div>
                <span className="block text-lg font-bold text-ink-primary">
                  Módulos da Unidade
                </span>
                <span className="block text-base text-ink-secondary">
                  Ligar ou desligar funções na Borracharia ou Motos
                </span>
              </div>
            </div>
            <span aria-hidden="true" className="text-xl font-bold text-ink-secondary">
              ›
            </span>
          </button>

          <button
            type="button"
            data-testid="settings-link-users"
            onClick={() => navigate('/configuracoes/usuarios')}
            className="flex min-h-[76px] w-full items-center justify-between rounded-xl border-2 border-border-strong bg-surface-card p-4 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light active:border-brand-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 touch-manipulation"
          >
            <div className="flex items-center gap-3.5">
              <span aria-hidden="true" className="text-2xl">
                👥
              </span>
              <div>
                <span className="block text-lg font-bold text-ink-primary">
                  Funcionários e Donos
                </span>
                <span className="block text-base text-ink-secondary">
                  Criar login, trocar senha ou desativar acesso
                </span>
              </div>
            </div>
            <span aria-hidden="true" className="text-xl font-bold text-ink-secondary">
              ›
            </span>
          </button>

          <button
            type="button"
            data-testid="settings-link-fiscal"
            onClick={() => navigate('/configuracoes/fiscal')}
            className="flex min-h-[76px] w-full items-center justify-between rounded-xl border-2 border-border-strong bg-surface-card p-4 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light active:border-brand-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 touch-manipulation"
          >
            <div className="flex items-center gap-3.5">
              <span aria-hidden="true" className="text-2xl">
                🏛️
              </span>
              <div>
                <span className="block text-lg font-bold text-ink-primary">
                  Nota Fiscal da Unidade
                </span>
                <span className="block text-base text-ink-secondary">
                  CNPJ, certificado A1, séries e ambiente de testes/produção
                </span>
              </div>
            </div>
            <span aria-hidden="true" className="text-xl font-bold text-ink-secondary">
              ›
            </span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
