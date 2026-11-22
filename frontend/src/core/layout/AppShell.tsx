import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Button,
  ConfirmModal,
  OfflineBanner,
  Toast,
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

  const headerColorClass = isBorracharia
    ? 'border-b-4 border-unit-borracharia bg-surface-card'
    : 'border-b-4 border-unit-mecanica bg-surface-card';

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
      className={`sticky top-0 z-30 w-full pt-safe backdrop-blur-xl bg-surface-card/95 shadow-sm transition-colors ${headerColorClass}`}
    >
      <div className="mx-auto max-w-xl md:max-w-3xl lg:max-w-5xl px-4 py-2.5 space-y-2">
        {/* Linha 1: Seletor de Unidade (OWNER) ou Crachá Fixo (EMPLOYEE) */}
        {isOwner ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="unit-switch-borracharia"
              onClick={() => void selectUnitBySlug('borracharia')}
              className={`min-h-[48px] rounded-xl border-2 px-3 py-2 text-xs-safe font-bold transition-colors flex items-center justify-center gap-1.5 ${
                isBorracharia
                  ? 'border-unit-borracharia-dark bg-unit-borracharia text-white shadow-sm'
                  : 'border-border bg-surface-bg text-ink-primary hover:bg-unit-borracharia-light'
              }`}
            >
              <span aria-hidden="true">🛞</span>
              <span>BORRACHARIA {isBorracharia ? '✓' : ''}</span>
            </button>

            <button
              type="button"
              data-testid="unit-switch-mecanica_motos"
              onClick={() => void selectUnitBySlug('mecanica_motos')}
              className={`min-h-[48px] rounded-xl border-2 px-3 py-2 text-xs-safe font-bold transition-colors flex items-center justify-center gap-1.5 ${
                !isBorracharia
                  ? 'border-unit-mecanica-dark bg-unit-mecanica text-white shadow-sm'
                  : 'border-border bg-surface-bg text-ink-primary hover:bg-unit-mecanica-light'
              }`}
            >
              <span aria-hidden="true">🏍️</span>
              <span>MOTOS {!isBorracharia ? '✓' : ''}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div
              data-testid="unit-active-badge"
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs-safe font-bold text-white ${
                isBorracharia ? 'bg-unit-borracharia' : 'bg-unit-mecanica'
              }`}
            >
              <span aria-hidden="true">{isBorracharia ? '🛞' : '🏍️'}</span>
              <span>UNIDADE: {(activeUnit?.name || 'Borracharia').toUpperCase()}</span>
            </div>

            <button
              type="button"
              data-testid="header-logout-button"
              onClick={() => setLogoutModalOpen(true)}
              className="min-h-[48px] min-w-[48px] rounded-xl border-2 border-border-strong bg-surface-card px-3.5 py-1.5 text-xs-safe font-bold text-ink-primary active:bg-surface-muted"
            >
              Sair
            </button>
          </div>
        )}

        {/* Linha 2: Saudação / Título / Voltar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {backTo && (
              <button
                type="button"
                onClick={() => navigate(backTo)}
                className="min-h-[48px] min-w-[48px] rounded-xl border-2 border-border-strong bg-surface-card px-3 py-1.5 text-base font-bold text-ink-primary active:bg-brand-light"
              >
                ← Voltar
              </button>
            )}

            <div className="truncate">
              {title ? (
                <h1 className="text-xl font-bold text-ink-primary truncate">{title}</h1>
              ) : (
                <p
                  data-testid="header-user-greeting"
                  className="text-base font-semibold text-ink-primary truncate"
                >
                  Olá, {user?.full_name || user?.username} ({user ? formatUserRole(user.role) : ''})
                </p>
              )}

              {isOwner && (
                <span
                  data-testid="unit-active-badge"
                  className="block text-xs-safe font-bold text-ink-secondary"
                >
                  Unidade ativa: {activeUnit?.name || 'Borracharia'}
                </span>
              )}
            </div>
          </div>

          {isOwner && (
            <button
              type="button"
              data-testid="header-logout-button"
              onClick={() => setLogoutModalOpen(true)}
              className="min-h-[48px] min-w-[48px] shrink-0 rounded-xl border-2 border-border-strong bg-surface-card px-3.5 py-1.5 text-xs-safe font-bold text-ink-primary active:bg-surface-muted"
            >
              Sair
            </button>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={logoutModalOpen}
        title="Quer mesmo sair do sistema?"
        description="Para entrar de novo, você vai precisar digitar seu usuário e sua senha."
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
    icon: string;
    path: string;
    activeMatch: (pathname: string) => boolean;
  }[] = [
    {
      id: 'home',
      testId: 'nav-tab-home',
      label: 'Início',
      icon: '🏠',
      path: '/',
      activeMatch: (p) => p === '/',
    },
  ];

  if (showWorkOrders) {
    tabs.push({
      id: 'work_orders',
      testId: 'nav-tab-work-orders',
      label: 'Serviços',
      icon: '🛠️',
      path: '/ordens-servico',
      activeMatch: (p) => p.startsWith('/ordens-servico') || p.startsWith('/os'),
    });
  }

  tabs.push({
    id: 'clients',
    testId: 'nav-tab-clients',
    label: 'Clientes',
    icon: '🚗',
    path: '/clientes',
    activeMatch: (p) => p.startsWith('/clientes') || p.startsWith('/veiculos'),
  });

  if (showInventory) {
    tabs.push({
      id: 'inventory',
      testId: 'nav-tab-inventory',
      label: 'Estoque',
      icon: '📦',
      path: '/estoque',
      activeMatch: (p) => p.startsWith('/estoque'),
    });
  }

  if (isOwner) {
    tabs.push({
      id: 'settings',
      testId: 'nav-tab-settings',
      label: 'Ajustes',
      icon: '⚙️',
      path: '/configuracoes',
      activeMatch: (p) => p.startsWith('/configuracoes'),
    });
  }

  return (
    <nav
      data-testid="bottom-nav"
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-30 border-t-2 border-border-strong bg-surface-card/95 backdrop-blur-xl pb-safe shadow-lg"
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
              className={`flex min-h-[56px] min-w-[72px] flex-1 flex-col items-center justify-center rounded-xl px-2 py-1 text-xs-safe font-semibold transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 touch-manipulation select-none ${
                isActive
                  ? 'bg-brand-light text-brand-primary font-bold'
                  : 'text-ink-secondary hover:bg-surface-bg active:bg-surface-muted'
              }`}
            >
              <span aria-hidden="true" className="text-xl leading-none">
                {tab.icon}
              </span>
              <span className="mt-1">{tab.label}</span>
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
      className={`fixed left-0 right-0 z-20 border-t-2 border-border bg-surface-card/95 backdrop-blur-xl p-3 shadow-lg ${
        withBottomNav ? 'bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))]' : 'bottom-0 pb-safe'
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
      <main className={`mx-auto w-full max-w-xl md:max-w-3xl lg:max-w-5xl flex-1 px-4 pt-4 ${bottomPadding}`}>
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
        className="rounded-xl border-2 border-border-strong bg-surface-card p-6 space-y-4 text-center shadow-sm"
      >
        {reason === 'owner_only' ? (
          <>
            <div className="text-3xl" aria-hidden="true">
              🔒
            </div>
            <h2 className="text-xl font-bold text-ink-primary">Área exclusiva dos donos</h2>
            <p className="text-base text-ink-secondary">
              Apenas os donos da oficina podem alterar módulos, relatórios, caixa e funcionários.
            </p>
          </>
        ) : (
          <>
            <div className="text-3xl" aria-hidden="true">
              ⚠️
            </div>
            <h2 className="text-xl font-bold text-ink-primary">Esta função não está ativa</h2>
            <p className="text-base text-ink-secondary">
              O módulo "{moduleName || 'Solicitado'}" está desligado na unidade{' '}
              <strong>{activeUnit?.name || 'atual'}</strong> no momento.
            </p>
            <p className="text-xs-safe text-ink-secondary">
              Seus dados estão guardados. O dono pode ligar em Ajustes &gt; Módulos.
            </p>
          </>
        )}

        <div className="pt-2">
          <Button
            variant="primary"
            fullWidth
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
