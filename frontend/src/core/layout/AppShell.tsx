import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Button,
  ConfirmModal,
  OfflineBanner,
  SystemIcon,
  Toast,
  type IconName,
} from '../../design-system';
import { formatUserRole } from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { useUnit } from '../units/UnitContext';

export interface TopHeaderProps {
  title?: string;
  backTo?: string;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ title, backTo }) => {
  const { user, logout } = useAuth();
  const { activeUnit, selectUnitBySlug } = useUnit();
  const navigate = useNavigate();
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isOwner = user?.role === 'OWNER';
  const activeSlug = activeUnit?.slug || 'borracharia';
  const isBorracharia = activeSlug === 'borracharia';

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      setLogoutModalOpen(false);
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <header
      data-testid="app-header"
      className="sticky top-0 z-30 w-full pt-safe backdrop-blur-xl bg-surface-dark/95 text-zinc-100 border-b border-zinc-800 shadow-xs"
    >
      <div className="mx-auto max-w-xl md:max-w-3xl lg:max-w-5xl px-4 py-2.5 space-y-2">
        {/* Linha 1: Barra Superior Técnica — Segmented Control de Unidade (OWNER) ou Badge de Unidade (EMPLOYEE) + Ação de Logout */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {isOwner ? (
            <div
              role="group"
              aria-label="Seletor de unidade"
              className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 gap-1"
            >
              <button
                type="button"
                data-testid="unit-switch-borracharia"
                onClick={() => void selectUnitBySlug('borracharia')}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 ${
                  isBorracharia
                    ? 'bg-zinc-800 text-white shadow-xs border border-zinc-700'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 border border-transparent'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    isBorracharia ? 'bg-blue-500' : 'bg-zinc-600'
                  }`}
                />
                <SystemIcon name="tire" className="h-3.5 w-3.5" />
                <span>Borracharia</span>
              </button>

              <button
                type="button"
                data-testid="unit-switch-mecanica_motos"
                onClick={() => void selectUnitBySlug('mecanica_motos')}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 ${
                  !isBorracharia
                    ? 'bg-zinc-800 text-white shadow-xs border border-zinc-700'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 border border-transparent'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    !isBorracharia ? 'bg-amber-500' : 'bg-zinc-600'
                  }`}
                />
                <SystemIcon name="motorcycle" className="h-3.5 w-3.5" />
                <span>Motos</span>
              </button>
            </div>
          ) : (
            <div
              data-testid="unit-active-badge"
              className="inline-flex min-h-[34px] items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs font-semibold text-zinc-200"
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  isBorracharia ? 'bg-blue-500' : 'bg-amber-500'
                }`}
              />
              <SystemIcon
                name={isBorracharia ? 'tire' : 'motorcycle'}
                className="h-3.5 w-3.5 text-zinc-400"
              />
              <span>Unidade: {activeUnit?.name || 'Borracharia'}</span>
            </div>
          )}

          <button
            type="button"
            data-testid="header-logout-button"
            onClick={() => setLogoutModalOpen(true)}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white active:bg-zinc-800 transition-colors"
          >
            <SystemIcon name="logout" className="h-3.5 w-3.5 text-zinc-400" />
            <span>Sair</span>
          </button>
        </div>

        {/* Linha 2: Navegação Contextual / Título / Saudação */}
        <div className="flex items-center justify-between gap-3 pt-0.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {backTo && (
              <button
                type="button"
                onClick={() => navigate(backTo)}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-800 active:bg-zinc-800"
              >
                <SystemIcon name="arrow-left" className="h-3.5 w-3.5" />
                <span>Voltar</span>
              </button>
            )}

            <div className="truncate">
              {title ? (
                <h1 className="text-base font-semibold text-white tracking-tight truncate">
                  {title}
                </h1>
              ) : (
                <p
                  data-testid="header-user-greeting"
                  className="text-sm font-medium text-zinc-200 truncate"
                >
                  Olá, {user?.full_name || user?.username} ({user ? formatUserRole(user.role) : ''})
                </p>
              )}
            </div>
          </div>

          {isOwner && (
            <span
              data-testid="unit-active-badge"
              className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 font-mono text-xs text-zinc-400"
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  isBorracharia ? 'bg-blue-500' : 'bg-amber-500'
                }`}
              />
              <span>Unidade ativa: {activeUnit?.name || 'Borracharia'}</span>
            </span>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={logoutModalOpen}
        title="Encerrar sessão atual?"
        description="Para acessar novamente, será necessário autenticar com seu usuário e senha."
        confirmLabel="Sim, sair do sistema"
        cancelLabel="Continuar conectado"
        variant="danger"
        isLoading={isLoggingOut}
        onConfirm={() => void handleConfirmLogout()}
        onCancel={() => setLogoutModalOpen(false)}
        confirmTestId="logout-confirm-button"
        cancelTestId="logout-cancel-button"
      />
    </header>
  );
};

export const BottomNav: React.FC = () => {
  const { user } = useAuth();
  const { isModuleEnabledForActiveUnit } = useUnit();
  const location = useLocation();
  const navigate = useNavigate();

  const isOwner = user?.role === 'OWNER';
  const showWorkOrders = isModuleEnabledForActiveUnit('work_orders');
  const showInventory = isModuleEnabledForActiveUnit('inventory');

  const tabs: {
    id: string;
    testId: string;
    label: string;
    icon: IconName;
    path: string;
    activeMatch: (pathname: string) => boolean;
  }[] = [
    {
      id: 'home',
      testId: 'nav-tab-home',
      label: 'Início',
      icon: 'home',
      path: '/',
      activeMatch: (p) => p === '/',
    },
  ];

  if (showWorkOrders) {
    tabs.push({
      id: 'work_orders',
      testId: 'nav-tab-work-orders',
      label: 'Serviços',
      icon: 'work_orders',
      path: '/ordens-servico',
      activeMatch: (p) => p.startsWith('/ordens-servico') || p.startsWith('/os'),
    });
  }

  tabs.push({
    id: 'clients',
    testId: 'nav-tab-clients',
    label: 'Clientes',
    icon: 'clients',
    path: '/clientes',
    activeMatch: (p) => p.startsWith('/clientes') || p.startsWith('/veiculos'),
  });

  if (showInventory) {
    tabs.push({
      id: 'inventory',
      testId: 'nav-tab-inventory',
      label: 'Estoque',
      icon: 'inventory',
      path: '/estoque',
      activeMatch: (p) => p.startsWith('/estoque'),
    });
  }

  if (isOwner) {
    tabs.push({
      id: 'settings',
      testId: 'nav-tab-settings',
      label: 'Ajustes',
      icon: 'settings',
      path: '/configuracoes',
      activeMatch: (p) => p.startsWith('/configuracoes'),
    });
  }

  return (
    <nav
      data-testid="bottom-nav"
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-surface-card/95 backdrop-blur-xl pb-safe shadow-[0_-1px_3px_rgba(9,9,11,0.04)]"
    >
      <div className="mx-auto flex max-w-xl md:max-w-3xl lg:max-w-5xl items-stretch justify-around px-2 py-1">
        {tabs.map((tab) => {
          const isActive = tab.activeMatch(location.pathname);
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={tab.testId}
              onClick={() => navigate(tab.path)}
              className={`relative flex min-h-[52px] min-w-[68px] flex-1 flex-col items-center justify-center rounded-lg px-2 py-1 text-xs transition-all duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 touch-manipulation select-none ${
                isActive
                  ? 'text-ink-primary font-semibold bg-surface-muted/80'
                  : 'text-ink-secondary font-medium hover:text-ink-primary hover:bg-surface-muted/40'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-6 rounded-full bg-brand-primary"
                />
              )}
              <SystemIcon
                name={tab.icon}
                className={`h-4 w-4 ${isActive ? 'text-brand-primary' : 'text-ink-secondary'}`}
              />
              <span className="mt-1 tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const BottomActionBar: React.FC<{ children: React.ReactNode; withBottomNav?: boolean }> = ({
  children,
  withBottomNav = false,
}) => {
  return (
    <div
      className={`fixed left-0 right-0 z-20 border-t border-border bg-surface-card/95 backdrop-blur-xl p-3 shadow-[0_-2px_8px_rgba(9,9,11,0.05)] ${
        withBottomNav ? 'bottom-[calc(3.85rem+env(safe-area-inset-bottom,0px))]' : 'bottom-0 pb-safe'
      }`}
    >
      <div className="mx-auto max-w-xl md:max-w-3xl lg:max-w-5xl">{children}</div>
    </div>
  );
};

export interface AppShellProps {
  title?: string;
  backTo?: string;
  showBottomNav?: boolean;
  bottomAction?: React.ReactNode;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  title,
  backTo,
  showBottomNav = true,
  bottomAction,
  children,
}) => {
  const { toastMessage, dismissToast } = useAuth();

  const bottomPadding =
    showBottomNav && bottomAction
      ? 'pb-safe-action'
      : showBottomNav || bottomAction
      ? 'pb-safe-nav'
      : 'pb-8';

  return (
    <div className="min-h-screen min-h-[100dvh] bg-surface-bg text-ink-primary flex flex-col">
      <OfflineBanner />
      <TopHeader title={title} backTo={backTo} />
      <Toast message={toastMessage} onDismiss={dismissToast} />
      <main className={`mx-auto w-full max-w-xl md:max-w-3xl lg:max-w-5xl flex-1 px-4 pt-5 ${bottomPadding}`}>
        {children}
      </main>
      {bottomAction && (
        <BottomActionBar withBottomNav={showBottomNav}>{bottomAction}</BottomActionBar>
      )}
      {showBottomNav && <BottomNav />}
    </div>
  );
};

export interface ForbiddenScreenProps {
  reason: 'owner_only' | 'module_disabled';
  moduleName?: string;
}

export const ForbiddenScreen: React.FC<ForbiddenScreenProps> = ({ reason, moduleName }) => {
  const navigate = useNavigate();
  const { activeUnit } = useUnit();

  return (
    <AppShell showBottomNav={true}>
      <div
        data-testid="forbidden-screen"
        className="rounded-lg border border-border bg-surface-card p-6 space-y-4 text-center shadow-[0_1px_2px_rgba(9,9,11,0.04)] max-w-lg mx-auto"
      >
        {reason === 'owner_only' ? (
          <>
            <div
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-muted text-ink-secondary"
              aria-hidden="true"
            >
              <SystemIcon name="lock" className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-ink-primary tracking-tight">
              Área exclusiva dos donos
            </h2>
            <p className="text-sm text-ink-secondary">
              Apenas proprietários podem gerenciar módulos, relatórios financeiros, caixa e permissões de usuários.
            </p>
          </>
        ) : (
          <>
            <div
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-status-warning-border bg-status-warning-bg text-status-warning-text"
              aria-hidden="true"
            >
              <SystemIcon name="alert-triangle" className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-ink-primary tracking-tight">
              Esta função não está ativa
            </h2>
            <p className="text-sm text-ink-secondary">
              O módulo "{moduleName || 'Solicitado'}" está desligado na unidade{' '}
              <strong>{activeUnit?.name || 'atual'}</strong> no momento.
            </p>
            <p className="text-xs text-ink-secondary">
              O histórico permanece preservado. O administrador pode reativá-lo em Ajustes &gt; Módulos.
            </p>
          </>
        )}

        <div className="pt-2">
          <Button
            variant="primary"
            fullWidth
            size="default"
            data-testid="forbidden-back-home"
            onClick={() => navigate('/')}
          >
            Voltar para o Início
          </Button>
        </div>
      </div>
    </AppShell>
  );
};
