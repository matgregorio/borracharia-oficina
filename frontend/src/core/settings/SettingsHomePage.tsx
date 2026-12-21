import React from 'react';
import { useNavigate } from 'react-router-dom';
import { SystemIcon } from '../../design-system';
import { useAuth } from '../auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../layout/AppShell';

export const SettingsHomePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (user?.role !== 'OWNER') {
    return <ForbiddenScreen reason="owner_only" />;
  }

  return (
    <AppShell title="Configurações do Sistema" showBottomNav={true}>
      <div className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Administração e Governança da Unidade
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="settings-link-modules"
            onClick={() => navigate('/configuracoes/modulos')}
            className="flex min-h-[72px] w-full items-center justify-between rounded-lg border border-border bg-surface-card p-4 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation"
          >
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
              >
                <SystemIcon name="settings" className="h-4 w-4" />
              </span>
              <div>
                <span className="block text-sm font-semibold text-ink-primary">
                  Módulos da Unidade
                </span>
                <span className="block text-xs text-ink-secondary">
                  Habilitar ou desativar módulos na Borracharia e Oficina de Motos
                </span>
              </div>
            </div>
            <SystemIcon name="chevron-right" className="h-4 w-4 text-ink-secondary shrink-0" />
          </button>

          <button
            type="button"
            data-testid="settings-link-users"
            onClick={() => navigate('/configuracoes/usuarios')}
            className="flex min-h-[72px] w-full items-center justify-between rounded-lg border border-border bg-surface-card p-4 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation"
          >
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
              >
                <SystemIcon name="user-plus" className="h-4 w-4" />
              </span>
              <div>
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
            className="flex min-h-[72px] w-full items-center justify-between rounded-lg border border-border bg-surface-card p-4 text-left shadow-[0_1px_2px_rgba(9,9,11,0.03)] hover:border-border-strong hover:bg-surface-muted/40 transition-tactile active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation"
          >
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
              >
                <SystemIcon name="fiscal" className="h-4 w-4" />
              </span>
              <div>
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
    </AppShell>
  );
};
