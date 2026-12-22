import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BottomSheetModal,
  Button,
  ConfirmModal,
  OfflineBanner,
  SearchInput,
  SystemIcon,
  Toast,
  type IconName,
} from '../../design-system';
import {
  formatUserRole,
  isAdminOrOwner,
  isSuperAdmin,
  triggerHapticFeedback,
} from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { AiAssistantDrawer } from '../ai/AiAssistantDrawer';
import { DraggableAiFab } from '../ai/DraggableAiFab';
import { resolveAiScreenContext } from '../ai/screenContext';
import { ThemeToggleButton } from '../theme/ThemeToggleButton';
import {
  isModuleVisibleForUser,
  MODULE_CATALOG,
  MODULE_CODES_ORDER,
  type CanonicalModuleCode,
} from '../registry';
import { useUnit } from '../units/UnitContext';

/**
 * Resolve o redirecionamento suave ao trocar de unidade quando o usuário
 * estiver em uma sub-rota de detalhe específica da unidade antiga.
 * Retorna `null` quando a rota atual deve ser preservada (listagens, criação, clientes compartilhados, configurações).
 */
export function resolveUnitSwitchRedirect(pathname: string): string | null {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  // /ordens-servico/:id (exceto /ordens-servico/nova)
  if (/^\/ordens-servico\/(?!nova$)[^/]+$/i.test(cleanPath)) {
    return '/ordens-servico';
  }

  // /orcamentos/:id (exceto /orcamentos/novo)
  if (/^\/orcamentos\/(?!novo$)[^/]+$/i.test(cleanPath)) {
    return '/orcamentos';
  }

  // /estoque/produtos/:id e /estoque/produtos/:id/editar (exceto /estoque/produtos/novo)
  if (/^\/estoque\/produtos\/(?!novo$)[^/]+(\/editar)?$/i.test(cleanPath)) {
    return '/estoque';
  }

  // /fiado/:clientId
  if (/^\/fiado\/[^/]+$/i.test(cleanPath)) {
    return '/fiado';
  }

  // /recibos/... (comprovantes vinculados a OS ou recebimentos da unidade anterior)
  if (/^\/recibos(\/|$)/i.test(cleanPath)) {
    return '/';
  }

  // /notas-fiscais/:id
  if (/^\/notas-fiscais\/[^/]+$/i.test(cleanPath)) {
    return '/notas-fiscais';
  }

  return null;
}

function isModuleRouteActive(code: CanonicalModuleCode, route: string, pathname: string): boolean {
  if (code === 'work_orders') {
    return pathname.startsWith('/ordens-servico') || pathname.startsWith('/os');
  }
  if (code === 'scheduling') {
    return pathname.startsWith('/agendamentos') || pathname.startsWith('/agenda');
  }
  return pathname === route || pathname.startsWith(`${route}/`);
}

interface NavDrawerItem {
  id: string;
  label: string;
  icon: IconName;
  path: string;
  isActive: boolean;
}

interface QuickActionItem {
  id: string;
  testId: string;
  label: string;
  description: string;
  icon: IconName;
  path: string;
  primary?: boolean;
}

interface ModulesDrawerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ModulesDrawerModal: React.FC<ModulesDrawerModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { activeUnit, enabledModuleCodes } = useUnit();
  const location = useLocation();
  const navigate = useNavigate();

  const isOwner = isAdminOrOwner(user?.role);
  const isBorracharia = (activeUnit?.slug || 'borracharia') === 'borracharia';

  const items = useMemo<NavDrawerItem[]>(() => {
    const list: NavDrawerItem[] = [
      {
        id: 'home',
        label: 'Início',
        icon: 'home',
        path: '/',
        isActive: location.pathname === '/',
      },
      {
        id: 'clients',
        label: 'Clientes e Veículos',
        icon: 'clients',
        path: '/clientes',
        isActive:
          location.pathname.startsWith('/clientes') || location.pathname.startsWith('/veiculos'),
      },
    ];

    if (user) {
      for (const code of MODULE_CODES_ORDER) {
        const mod = MODULE_CATALOG[code];
        if (!mod.showInHomeShortcut) continue;
        if (!isModuleVisibleForUser(code, user.role, enabledModuleCodes)) continue;

        list.push({
          id: mod.code,
          label: mod.name,
          icon: mod.icon as IconName,
          path: mod.route,
          isActive: isModuleRouteActive(mod.code, mod.route, location.pathname),
        });
      }
    }

    if (isOwner) {
      list.push({
        id: 'settings',
        label: 'Ajustes',
        icon: 'settings',
        path: '/configuracoes',
        isActive: location.pathname.startsWith('/configuracoes'),
      });
    }

    return list;
  }, [user, enabledModuleCodes, isOwner, location.pathname]);

  const handleNavigate = (path: string) => {
    triggerHapticFeedback(20);
    onClose();
    navigate(path);
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Módulos — ${activeUnit?.name || 'Oficina'}`}
      testId="modules-drawer-modal"
      className="max-h-[90vh] max-h-[90dvh]"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted/70 px-3 py-2 text-xs text-ink-secondary">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                isBorracharia ? 'bg-unit-borracharia' : 'bg-unit-mecanica'
              }`}
            />
            <span className="truncate font-medium text-ink-primary">
              Unidade ativa: {activeUnit?.name || 'Borracharia'}
            </span>
          </div>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-secondary">
            {items.length} acessos
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {items.map((item) => {
            const activeClasses = isBorracharia
              ? 'border-unit-borracharia bg-unit-borracharia-light text-unit-borracharia-dark ring-1 ring-unit-borracharia/20'
              : 'border-unit-mecanica bg-unit-mecanica-light text-unit-mecanica-dark ring-1 ring-unit-mecanica/20';

            const activeIconWrap = isBorracharia
              ? 'bg-unit-borracharia text-white'
              : 'bg-unit-mecanica text-white';

            return (
              <button
                key={item.id}
                type="button"
                data-testid={`modules-drawer-item-${item.id}`}
                aria-current={item.isActive ? 'page' : undefined}
                onClick={() => handleNavigate(item.path)}
                className={`relative flex min-h-[76px] flex-col items-start justify-between rounded-xl border p-3 text-left transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  item.isActive
                    ? activeClasses
                    : 'border-border bg-surface-card text-ink-primary hover:bg-surface-muted/70'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      item.isActive
                        ? activeIconWrap
                        : 'bg-surface-muted text-ink-secondary'
                    }`}
                  >
                    <SystemIcon name={item.icon} className="h-4 w-4" />
                  </span>
                  {item.isActive && (
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${
                        isBorracharia ? 'bg-unit-borracharia' : 'bg-unit-mecanica'
                      }`}
                    />
                  )}
                </div>
                <span className="mt-2 text-xs font-semibold leading-tight tracking-tight line-clamp-2">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        <Button variant="secondary" size="default" fullWidth onClick={onClose}>
          Fechar menu
        </Button>
      </div>
    </BottomSheetModal>
  );
};

interface QuickActionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const QuickActionModal: React.FC<QuickActionModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { activeUnit, isModuleEnabledForActiveUnit } = useUnit();
  const navigate = useNavigate();

  const isOwner = isAdminOrOwner(user?.role);
  const isBorracharia = (activeUnit?.slug || 'borracharia') === 'borracharia';

  const actions = useMemo<QuickActionItem[]>(() => {
    const list: QuickActionItem[] = [];

    if (isModuleEnabledForActiveUnit('work_orders')) {
      list.push({
        id: 'new_work_order',
        testId: 'quick-action-new-work-order',
        label: 'Nova Ordem de Serviço',
        description: 'Abrir atendimento por placa e cliente',
        icon: 'work_orders',
        path: '/ordens-servico/nova',
        primary: true,
      });
    }

    if (isModuleEnabledForActiveUnit('quotes')) {
      list.push({
        id: 'new_quote',
        testId: 'quick-action-new-quote',
        label: 'Novo Orçamento',
        description: 'Criar cotação rápida para aprovação',
        icon: 'quotes',
        path: '/orcamentos/novo',
      });
    }

    if (isModuleEnabledForActiveUnit('scheduling')) {
      list.push({
        id: 'new_schedule',
        testId: 'quick-action-new-schedule',
        label: 'Novo Agendamento',
        description: 'Marcar horário na agenda da unidade',
        icon: 'scheduling',
        path: '/agendamentos/novo',
      });
    }

    if (isOwner && isModuleEnabledForActiveUnit('cash_register')) {
      list.push({
        id: 'new_cash_movement',
        testId: 'quick-action-new-cash-movement',
        label: 'Lançar no Caixa',
        description: 'Registrar entrada, despesa ou sangria',
        icon: 'cash_register',
        path: '/caixa/movimentacoes/nova',
      });
    }

    list.push({
      id: 'new_client',
      testId: 'quick-action-new-client',
      label: 'Cadastrar Cliente',
      description: 'Novo cliente e veículo (compartilhado)',
      icon: 'user-plus',
      path: '/clientes/novo',
    });

    return list;
  }, [isOwner, isModuleEnabledForActiveUnit]);

  const handleAction = (path: string) => {
    triggerHapticFeedback(25);
    onClose();
    navigate(path);
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Ação Rápida — ${activeUnit?.name || 'Oficina'}`}
      testId="quick-action-modal"
      className="max-h-[90vh] max-h-[90dvh]"
    >
      <div className="space-y-2.5">
        {actions.map((action) => {
          const primaryIconClass = isBorracharia
            ? 'bg-unit-borracharia text-white'
            : 'bg-unit-mecanica text-white';

          return (
            <button
              key={action.id}
              type="button"
              data-testid={action.testId}
              onClick={() => handleAction(action.path)}
              className={`flex min-h-[56px] w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                action.primary
                  ? isBorracharia
                    ? 'border-unit-borracharia/40 bg-unit-borracharia-light/60 hover:bg-unit-borracharia-light'
                    : 'border-unit-mecanica/40 bg-unit-mecanica-light/60 hover:bg-unit-mecanica-light'
                  : 'border-border bg-surface-card hover:bg-surface-muted/70'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  action.primary ? primaryIconClass : 'bg-surface-muted text-ink-primary'
                }`}
              >
                <SystemIcon name={action.icon} className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink-primary leading-tight">
                  {action.label}
                </span>
                <span className="block text-xs text-ink-secondary mt-0.5 truncate">
                  {action.description}
                </span>
              </div>
              <SystemIcon name="chevron-right" className="h-4 w-4 shrink-0 text-ink-secondary" />
            </button>
          );
        })}

        <div className="pt-1">
          <Button variant="secondary" size="default" fullWidth onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </div>
    </BottomSheetModal>
  );
};

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      const inputEl = document.querySelector<HTMLInputElement>(
        '[data-testid="global-search-input"]'
      );
      inputEl?.focus({ preventScroll: true });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    triggerHapticFeedback(20);
    onClose();
    const targetUrl = trimmed ? `/clientes?q=${encodeURIComponent(trimmed)}` : '/clientes';
    navigate(targetUrl, { state: { globalSearchNonce: Date.now() } });
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      title="Busca Rápida de Placa ou Cliente"
      testId="global-search-modal"
      className="max-h-[90vh] max-h-[90dvh]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <SearchInput
          label="Placa, nome, apelido ou WhatsApp"
          placeholder="Ex.: ABC1D23 ou João Silva"
          value={query}
          onChange={setQuery}
          inputTestId="global-search-input"
          clearTestId="global-search-clear"
          autoFocus
        />

        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            variant="primary"
            size="default"
            fullWidth
            leftIcon={<SystemIcon name="search" className="h-4 w-4" />}
            data-testid="global-search-submit"
          >
            {query.trim() ? `Buscar "${query.trim()}"` : 'Abrir Clientes e Veículos'}
          </Button>
          <Button type="button" variant="secondary" size="default" fullWidth onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </form>
    </BottomSheetModal>
  );
};

export interface TopHeaderProps {
  title?: string;
  backTo?: string;
  onOpenModules?: () => void;
  onOpenQuickAction?: () => void;
  onOpenGlobalSearch?: () => void;
  onOpenAiAssistant?: () => void;
  onSwitchUnit?: (slug: 'borracharia' | 'mecanica_motos') => void | Promise<void>;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  title,
  backTo,
  onOpenModules,
  onOpenQuickAction,
  onOpenGlobalSearch,
  onOpenAiAssistant,
  onSwitchUnit,
}) => {
  const { user, logout } = useAuth();
  const { activeUnit, selectUnitBySlug } = useUnit();
  const location = useLocation();
  const navigate = useNavigate();

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [fallbackModulesOpen, setFallbackModulesOpen] = useState(false);
  const [fallbackQuickActionOpen, setFallbackQuickActionOpen] = useState(false);
  const [fallbackSearchOpen, setFallbackSearchOpen] = useState(false);
  const [fallbackAiOpen, setFallbackAiOpen] = useState(false);

  const isOwner = isAdminOrOwner(user?.role);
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

  const handleUnitSelect = async (slug: 'borracharia' | 'mecanica_motos') => {
    if (onSwitchUnit) {
      await onSwitchUnit(slug);
      return;
    }
    if (activeUnit?.slug === slug) return;
    const redirectTo = resolveUnitSwitchRedirect(location.pathname);
    if (redirectTo) {
      navigate(redirectTo, { replace: true });
    }
    await selectUnitBySlug(slug);
  };

  const handleOpenModules = () => {
    triggerHapticFeedback(15);
    if (onOpenModules) {
      onOpenModules();
    } else {
      setFallbackModulesOpen(true);
    }
  };

  const handleOpenQuickAction = () => {
    triggerHapticFeedback(15);
    if (onOpenQuickAction) {
      onOpenQuickAction();
    } else {
      setFallbackQuickActionOpen(true);
    }
  };

  const handleOpenGlobalSearch = () => {
    triggerHapticFeedback(15);
    if (onOpenGlobalSearch) {
      onOpenGlobalSearch();
    } else {
      setFallbackSearchOpen(true);
    }
  };

  const handleOpenAiAssistant = () => {
    triggerHapticFeedback(15);
    if (onOpenAiAssistant) {
      onOpenAiAssistant();
    } else {
      setFallbackAiOpen(true);
    }
  };

  return (
    <header
      data-testid="app-header"
      className="sticky top-0 z-30 w-full pt-safe backdrop-blur-xl bg-surface-dark/95 text-zinc-100 border-b border-zinc-800 shadow-xs"
    >
      {/* Faixa Contínua de Identidade Visual da Unidade (3px GPU-safe anti-erro operacional) */}
      <div
        data-testid="unit-identity-bar"
        aria-hidden="true"
        className={`h-[3px] w-full transition-colors duration-200 ${
          isBorracharia ? 'bg-blue-500' : 'bg-amber-500'
        }`}
      />

      <div className="mx-auto max-w-xl md:max-w-3xl lg:max-w-5xl px-3 sm:px-4 py-2.5 space-y-2">
        {/* Linha 1: Barra Superior Técnica — Seletor/Badge de Unidade + Ações Globais (+, Busca, Módulos, Sair) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          {isOwner ? (
            <div
              role="group"
              aria-label="Seletor de unidade"
              className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 gap-0.5 sm:gap-1"
            >
              <button
                type="button"
                data-testid="unit-switch-borracharia"
                aria-pressed={isBorracharia}
                onClick={() => void handleUnitSelect('borracharia')}
                className={`min-h-[36px] rounded-md px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold tracking-wide transition-tactile active:scale-[0.96] touch-manipulation flex items-center gap-1 sm:gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  isBorracharia
                    ? 'bg-zinc-800 text-white shadow-xs border border-blue-500/60'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 border border-transparent'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full transition-colors ${
                    isBorracharia ? 'bg-blue-500' : 'bg-zinc-600'
                  }`}
                />
                <SystemIcon name="tire" className="hidden sm:inline-block h-3.5 w-3.5 shrink-0" />
                <span>Borracharia</span>
              </button>

              <button
                type="button"
                data-testid="unit-switch-mecanica_motos"
                aria-pressed={!isBorracharia}
                onClick={() => void handleUnitSelect('mecanica_motos')}
                className={`min-h-[36px] rounded-md px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold tracking-wide transition-tactile active:scale-[0.96] touch-manipulation flex items-center gap-1 sm:gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  !isBorracharia
                    ? 'bg-zinc-800 text-white shadow-xs border border-amber-500/60'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 border border-transparent'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full transition-colors ${
                    !isBorracharia ? 'bg-amber-500' : 'bg-zinc-600'
                  }`}
                />
                <SystemIcon name="motorcycle" className="hidden sm:inline-block h-3.5 w-3.5 shrink-0" />
                <span>Motos</span>
              </button>
            </div>
          ) : (
            <div
              data-testid="unit-active-badge"
              className={`inline-flex min-h-[36px] max-w-full sm:max-w-none items-center gap-1.5 sm:gap-2 rounded-md border px-2.5 sm:px-3 py-1 text-xs font-semibold min-w-0 transition-colors ${
                isBorracharia
                  ? 'border-blue-500/40 bg-blue-950/60 text-blue-100'
                  : 'border-amber-500/40 bg-amber-950/60 text-amber-100'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isBorracharia ? 'bg-blue-500' : 'bg-amber-500'
                }`}
              />
              <SystemIcon
                name={isBorracharia ? 'tire' : 'motorcycle'}
                className="h-3.5 w-3.5 shrink-0 opacity-85"
              />
              <span className="truncate">Unidade: {activeUnit?.name || 'Borracharia'}</span>
            </div>
          )}

          {/* Barra de ações rápidas globais: Tema, IA, Busca, +, Menu Módulos e Sair */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <ThemeToggleButton testId="header-theme-toggle-button" variant="header" />

            <button
              type="button"
              data-testid="header-ai-assistant-button"
              aria-label="Assistente IA por texto ou áudio"
              title="Assistente IA por texto ou áudio"
              onClick={handleOpenAiAssistant}
              className="min-h-[36px] min-w-[32px] sm:min-w-[36px] inline-flex items-center justify-center gap-1.5 rounded-md border border-violet-400/70 bg-violet-600 px-1.5 sm:px-2.5 text-xs font-semibold text-white hover:bg-violet-500 active:bg-violet-700 active:scale-[0.96] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              <SystemIcon name="sparkles" className="h-4 w-4 shrink-0 text-white" />
              <span className="hidden sm:inline">IA</span>
            </button>

            <button
              type="button"
              data-testid="header-global-search-button"
              aria-label="Busca rápida de placa ou cliente"
              title="Busca rápida de placa ou cliente"
              onClick={handleOpenGlobalSearch}
              className="min-h-[36px] min-w-[32px] sm:min-w-[36px] inline-flex items-center justify-center rounded-md border border-zinc-800 bg-zinc-900 px-1.5 sm:px-2 text-zinc-200 hover:bg-zinc-800 hover:text-white active:bg-zinc-800 active:scale-[0.96] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              <SystemIcon name="search" className="h-4 w-4" />
            </button>

            <button
              type="button"
              data-testid="header-quick-action-button"
              aria-label="Ação rápida"
              title="Ação rápida"
              onClick={handleOpenQuickAction}
              className={`min-h-[36px] min-w-[32px] sm:min-w-[36px] inline-flex items-center justify-center rounded-md border px-1.5 sm:px-2 text-white active:scale-[0.96] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                isBorracharia
                  ? 'border-blue-500 bg-blue-600 hover:bg-blue-500'
                  : 'border-amber-500 bg-amber-600 hover:bg-amber-500'
              }`}
            >
              <SystemIcon name="plus" className="h-4 w-4" />
            </button>

            <button
              type="button"
              data-testid="header-modules-menu-button"
              aria-label="Menu de módulos"
              title="Menu de módulos"
              onClick={handleOpenModules}
              className="min-h-[36px] min-w-[32px] sm:min-w-[36px] inline-flex items-center justify-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-1.5 sm:px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 hover:text-white active:bg-zinc-800 active:scale-[0.96] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              <SystemIcon name="grid" className="h-4 w-4" />
              <span className="hidden md:inline">Módulos</span>
            </button>

            <button
              type="button"
              data-testid="header-logout-button"
              aria-label="Sair"
              title="Sair"
              onClick={() => setLogoutModalOpen(true)}
              className="min-h-[36px] min-w-[32px] sm:min-w-[36px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-1.5 sm:px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white active:bg-zinc-800 active:scale-[0.96] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              <SystemIcon name="logout" className="h-3.5 w-3.5 text-zinc-400" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>

        {/* Linha 2: Navegação Contextual / Título / Saudação (Mobile-First sem truncamento em 390px) */}
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 pt-0.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {backTo && (
              <button
                type="button"
                onClick={() => navigate(backTo)}
                className="min-h-[34px] shrink-0 inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-800 active:bg-zinc-800 active:scale-[0.96] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                <SystemIcon name="arrow-left" className="h-3.5 w-3.5" />
                <span>Voltar</span>
              </button>
            )}

            <div className="min-w-0 flex-1">
              {title ? (
                <h1
                  data-testid="header-page-title"
                  className="text-base font-semibold text-white tracking-tight leading-snug break-words"
                >
                  {title}
                </h1>
              ) : (
                <p
                  data-testid="header-user-greeting"
                  className="text-sm font-medium text-zinc-200 leading-snug break-words"
                >
                  Olá, {user?.full_name || user?.username} ({user ? formatUserRole(user.role) : ''})
                </p>
              )}
            </div>
          </div>

          {isOwner && (
            <span
              data-testid="unit-active-badge"
              className={`self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] sm:text-xs transition-colors ${
                isBorracharia
                  ? 'border-blue-500/40 bg-blue-950/60 text-blue-100'
                  : 'border-amber-500/40 bg-amber-950/60 text-amber-100'
              }`}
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

      {!onOpenModules && (
        <ModulesDrawerModal
          isOpen={fallbackModulesOpen}
          onClose={() => setFallbackModulesOpen(false)}
        />
      )}
      {!onOpenQuickAction && (
        <QuickActionModal
          isOpen={fallbackQuickActionOpen}
          onClose={() => setFallbackQuickActionOpen(false)}
        />
      )}
      {!onOpenGlobalSearch && (
        <GlobalSearchModal
          isOpen={fallbackSearchOpen}
          onClose={() => setFallbackSearchOpen(false)}
        />
      )}
      {!onOpenAiAssistant && (
        <AiAssistantDrawer
          isOpen={fallbackAiOpen}
          onClose={() => setFallbackAiOpen(false)}
        />
      )}
    </header>
  );
};

export interface DesktopSidebarProps {
  onOpenQuickAction: () => void;
  onOpenAiAssistant?: () => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  onOpenQuickAction,
  onOpenAiAssistant,
}) => {
  const { user } = useAuth();
  const { activeUnit, enabledModuleCodes } = useUnit();
  const location = useLocation();
  const navigate = useNavigate();

  const isOwner = isAdminOrOwner(user?.role);
  const isBorracharia = (activeUnit?.slug || 'borracharia') === 'borracharia';

  const activeModules = useMemo(() => {
    if (!user) return [];
    return MODULE_CODES_ORDER.map((code) => MODULE_CATALOG[code]).filter(
      (mod) =>
        mod.showInHomeShortcut &&
        isModuleVisibleForUser(mod.code, user.role, enabledModuleCodes)
    );
  }, [user, enabledModuleCodes]);

  const activeItemBg = isBorracharia
    ? 'bg-unit-borracharia-light text-unit-borracharia-dark font-semibold'
    : 'bg-unit-mecanica-light text-unit-mecanica-dark font-semibold';
  const activeBarColor = isBorracharia ? 'bg-unit-borracharia' : 'bg-unit-mecanica';
  const activeIconColor = isBorracharia ? 'text-unit-borracharia' : 'text-unit-mecanica';

  const renderLink = (item: {
    id: string;
    label: string;
    icon: IconName;
    path: string;
    isActive: boolean;
  }) => (
    <button
      key={item.id}
      type="button"
      data-testid={`sidebar-nav-${item.id}`}
      aria-current={item.isActive ? 'page' : undefined}
      onClick={() => navigate(item.path)}
      className={`relative flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-tactile active:scale-[0.98] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
        item.isActive
          ? activeItemBg
          : 'text-ink-secondary font-medium hover:bg-surface-muted/70 hover:text-ink-primary'
      }`}
    >
      {item.isActive && (
        <span
          aria-hidden="true"
          className={`absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full ${activeBarColor}`}
        />
      )}
      <SystemIcon
        name={item.icon}
        className={`h-4 w-4 shrink-0 ${item.isActive ? activeIconColor : 'text-ink-secondary'}`}
      />
      <span className="truncate">{item.label}</span>
    </button>
  );

  const isHomeActive = location.pathname === '/';
  const isClientsActive =
    location.pathname.startsWith('/clientes') || location.pathname.startsWith('/veiculos');
  const isSettingsHomeActive =
    location.pathname === '/configuracoes' || location.pathname.startsWith('/configuracoes/fiscal');
  const isModulesSettingsActive = location.pathname.startsWith('/configuracoes/modulos');
  const isUsersSettingsActive = location.pathname.startsWith('/configuracoes/usuarios');

  return (
    <aside
      data-testid="desktop-sidebar"
      className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 z-30 border-r border-border bg-surface-card"
    >
      {/* Topo Escuro com Faixa de Identidade Visual e Unidade Ativa */}
      <div className="bg-surface-dark text-zinc-100 border-b border-zinc-800 shrink-0">
        <div
          aria-hidden="true"
          className={`h-[3px] w-full transition-colors duration-200 ${
            isBorracharia ? 'bg-blue-500' : 'bg-amber-500'
          }`}
        />
        <div className="px-4 py-4 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                isBorracharia
                  ? 'border-blue-500/40 bg-blue-500/15 text-blue-400'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-400'
              }`}
            >
              <SystemIcon name={isBorracharia ? 'tire' : 'motorcycle'} className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                Unidade Ativa
              </p>
              <p
                data-testid="sidebar-unit-name"
                className="truncate text-sm font-semibold text-white tracking-tight"
              >
                {activeUnit?.name || 'Borracharia'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-900/90 px-2.5 py-1.5 text-[11px] text-zinc-300">
            <span className="truncate font-medium">
              {user?.full_name || user?.username || 'Operador'}
            </span>
            <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              {user ? formatUserRole(user.role) : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Lista Vertical de Navegação */}
      <nav
        aria-label="Navegação lateral"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-disabled">
            Principal
          </p>
          {renderLink({
            id: 'home',
            label: 'Início',
            icon: 'home',
            path: '/',
            isActive: isHomeActive,
          })}
          {renderLink({
            id: 'clients',
            label: 'Clientes e Veículos',
            icon: 'clients',
            path: '/clientes',
            isActive: isClientsActive,
          })}
        </div>

        {activeModules.length > 0 && (
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-disabled">
              Módulos da Unidade
            </p>
            {activeModules.map((mod) =>
              renderLink({
                id: mod.code,
                label: mod.name,
                icon: mod.icon as IconName,
                path: mod.route,
                isActive: isModuleRouteActive(mod.code, mod.route, location.pathname),
              })
            )}
          </div>
        )}

        {isOwner && (
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-disabled">
              Administração
            </p>
            {renderLink({
              id: 'settings',
              label: 'Ajustes',
              icon: 'settings',
              path: '/configuracoes',
              isActive: isSettingsHomeActive,
            })}
            {isSuperAdmin(user?.role) &&
              renderLink({
                id: 'settings-modules',
                label: 'Módulos',
                icon: 'sliders',
                path: '/configuracoes/modulos',
                isActive: isModulesSettingsActive,
              })}
            {renderLink({
              id: 'settings-users',
              label: 'Equipe',
              icon: 'users',
              path: '/configuracoes/usuarios',
              isActive: isUsersSettingsActive,
            })}
          </div>
        )}
      </nav>

      {/* Rodapé da Sidebar: Tema + Assistente IA + Ação Rápida */}
      <div className="border-t border-border p-3 bg-surface-card shrink-0 space-y-2">
        <ThemeToggleButton
          testId="sidebar-theme-toggle-button"
          variant="sidebar"
          showLabel
        />
        {onOpenAiAssistant && (
          <button
            type="button"
            data-testid="sidebar-ai-assistant-button"
            onClick={() => {
              triggerHapticFeedback(15);
              onOpenAiAssistant();
            }}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-violet-200 bg-violet-50/90 px-3 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-100/90 dark:border-violet-500/30 dark:bg-violet-950/60 dark:text-violet-200 dark:hover:bg-violet-900/60 active:scale-[0.96] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <SystemIcon name="sparkles" className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
            <span className="truncate">Assistente IA (Texto / Áudio)</span>
          </button>
        )}
        <button
          type="button"
          data-testid="sidebar-quick-action-button"
          onClick={onOpenQuickAction}
          className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
            isBorracharia
              ? 'bg-unit-borracharia hover:bg-blue-700'
              : 'bg-unit-mecanica hover:bg-amber-700'
          }`}
        >
          <SystemIcon name="plus" className="h-4 w-4" />
          <span>Ação Rápida</span>
        </button>
      </div>
    </aside>
  );
};

export interface BottomNavProps {
  onOpenModules?: () => void;
  isModulesDrawerOpen?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  onOpenModules,
  isModulesDrawerOpen = false,
}) => {
  const { user } = useAuth();
  const { activeUnit, isModuleEnabledForActiveUnit } = useUnit();
  const location = useLocation();
  const navigate = useNavigate();
  const [fallbackModulesOpen, setFallbackModulesOpen] = useState(false);

  const isOwner = isAdminOrOwner(user?.role);
  const isBorracharia = (activeUnit?.slug || 'borracharia') === 'borracharia';
  const showWorkOrders = isModuleEnabledForActiveUnit('work_orders');
  const showInventory = isModuleEnabledForActiveUnit('inventory');

  const tabs: {
    id: string;
    testId: string;
    label: string;
    icon: IconName;
    path?: string;
    onClick?: () => void;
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
  } else {
    // EMPLOYEE tem slot livre na BottomNav -> Aba "Menu" para Gaveta Rápida de Módulos
    tabs.push({
      id: 'more',
      testId: 'nav-tab-more',
      label: 'Menu',
      icon: 'grid',
      onClick: () => {
        triggerHapticFeedback(15);
        if (onOpenModules) {
          onOpenModules();
        } else {
          setFallbackModulesOpen(true);
        }
      },
      activeMatch: (p) =>
        isModulesDrawerOpen ||
        fallbackModulesOpen ||
        p.startsWith('/orcamentos') ||
        p.startsWith('/fiado') ||
        p.startsWith('/agendamentos') ||
        p.startsWith('/agenda') ||
        p.startsWith('/notas-fiscais'),
    });
  }

  const activeIndicatorClass = isBorracharia ? 'bg-unit-borracharia' : 'bg-unit-mecanica';
  const activeIconClass = isBorracharia ? 'text-unit-borracharia' : 'text-unit-mecanica';
  const activeTabClass = isBorracharia
    ? 'text-unit-borracharia-dark font-semibold bg-unit-borracharia-light/90 dark:bg-unit-borracharia-light/85'
    : 'text-unit-mecanica-dark font-semibold bg-unit-mecanica-light/90 dark:bg-unit-mecanica-light/85';

  return (
    <>
      <nav
        data-testid="bottom-nav"
        aria-label="Navegação principal"
        className="lg:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] left-3 right-3 z-30 mx-auto max-w-md rounded-2xl border border-border/90 dark:border-zinc-700/75 bg-surface-card/90 dark:bg-zinc-900/90 backdrop-blur-xl shadow-[0_12px_32px_rgba(9,9,11,0.16)] dark:shadow-[0_14px_36px_rgba(0,0,0,0.65)] animate-floating-dock"
      >
        <div className="flex items-stretch justify-around gap-0.5 p-1.5">
          {tabs.map((tab) => {
            const isActive = tab.activeMatch(location.pathname);
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={tab.testId}
                aria-current={isActive && tab.path ? 'page' : undefined}
                aria-expanded={tab.id === 'more' ? isModulesDrawerOpen || fallbackModulesOpen : undefined}
                onClick={() => {
                  triggerHapticFeedback(15);
                  if (tab.onClick) {
                    tab.onClick();
                  } else if (tab.path) {
                    navigate(tab.path);
                  }
                }}
                className={`relative flex min-h-[50px] min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-1 sm:px-2 py-1 text-[11px] sm:text-xs transition-tactile active:scale-[0.94] touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  isActive
                    ? activeTabClass
                    : 'text-ink-secondary font-medium hover:text-ink-primary hover:bg-surface-muted/50'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-1 h-[3px] w-5 rounded-full animate-nav-indicator ${activeIndicatorClass}`}
                  />
                )}
                <SystemIcon
                  name={tab.icon}
                  className={`h-4 w-4 transition-transform duration-150 ${
                    isActive ? `${activeIconClass} -translate-y-0.5 scale-105` : 'text-ink-secondary'
                  }`}
                />
                <span className="mt-0.5 mb-0.5 tracking-tight truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {!onOpenModules && (
        <ModulesDrawerModal
          isOpen={fallbackModulesOpen}
          onClose={() => setFallbackModulesOpen(false)}
        />
      )}
    </>
  );
};

export const BottomActionBar: React.FC<{ children: React.ReactNode; withBottomNav?: boolean }> = ({
  children,
  withBottomNav = false,
}) => {
  return (
    <div
      className={`fixed left-0 right-0 lg:left-64 z-20 border-t border-border bg-surface-card/95 backdrop-blur-xl p-3 shadow-[0_-2px_8px_rgba(9,9,11,0.05)] dark:shadow-[0_-4px_16px_rgba(0,0,0,0.45)] ${
        withBottomNav
          ? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:bottom-0 lg:pb-3'
          : 'bottom-0 pb-safe'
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
  const { activeUnit, selectUnitBySlug } = useUnit();
  const location = useLocation();
  const navigate = useNavigate();

  const [modulesDrawerOpen, setModulesDrawerOpen] = useState(false);
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [aiAutoRecord, setAiAutoRecord] = useState(false);

  const screenContext = useMemo(
    () => resolveAiScreenContext(location.pathname, activeUnit?.slug),
    [location.pathname, activeUnit?.slug]
  );

  const openAiChat = useCallback(() => {
    setAiAutoRecord(false);
    setAiDrawerOpen(true);
  }, []);

  const openAiQuickMic = useCallback(() => {
    setAiAutoRecord(true);
    setAiDrawerOpen(true);
  }, []);

  const closeAiDrawer = useCallback(() => {
    setAiDrawerOpen(false);
    setAiAutoRecord(false);
  }, []);

  // Preservação de contexto ao trocar de unidade: redireciona sub-rotas de detalhe para listagem raiz
  const prevUnitIdRef = useRef<string | undefined>(activeUnit?.id);
  useEffect(() => {
    const currentId = activeUnit?.id;
    if (prevUnitIdRef.current && currentId && prevUnitIdRef.current !== currentId) {
      const redirectTo = resolveUnitSwitchRedirect(location.pathname);
      if (redirectTo && redirectTo !== location.pathname) {
        navigate(redirectTo, { replace: true });
      }
    }
    prevUnitIdRef.current = currentId;
  }, [activeUnit?.id, location.pathname, navigate]);

  const handleSwitchUnit = useCallback(
    async (slug: 'borracharia' | 'mecanica_motos') => {
      if (activeUnit?.slug === slug) return;
      setModulesDrawerOpen(false);
      setQuickActionOpen(false);
      setGlobalSearchOpen(false);
      setAiDrawerOpen(false);
      setAiAutoRecord(false);

      const redirectTo = resolveUnitSwitchRedirect(location.pathname);
      if (redirectTo && redirectTo !== location.pathname) {
        navigate(redirectTo, { replace: true });
      }
      await selectUnitBySlug(slug);
    },
    [activeUnit?.slug, location.pathname, navigate, selectUnitBySlug]
  );

  const bottomPadding =
    showBottomNav && bottomAction
      ? 'pb-safe-action lg:pb-24'
      : showBottomNav
      ? 'pb-safe-nav lg:pb-10'
      : bottomAction
      ? 'pb-safe-nav lg:pb-24'
      : 'pb-8';

  const routeTransitionKey = `${location.pathname}-${activeUnit?.id || 'none'}`;
  const isBorracharia = (activeUnit?.slug || 'borracharia') === 'borracharia';

  return (
    <div className="min-h-screen min-h-[100dvh] bg-surface-bg text-ink-primary flex flex-col lg:pl-64">
      {/* Barra superior de progresso de transição de rota (2px GPU scaleX) */}
      <div
        data-testid="route-loading-bar"
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 right-0 z-50 h-[2px] overflow-hidden"
      >
        <div
          key={routeTransitionKey}
          className={`h-full w-full animate-route-progress ${
            isBorracharia
              ? 'bg-gradient-to-r from-blue-500 via-sky-400 to-blue-600'
              : 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600'
          }`}
        />
      </div>

      <DesktopSidebar
        onOpenQuickAction={() => setQuickActionOpen(true)}
        onOpenAiAssistant={openAiChat}
      />
      <OfflineBanner />
      <TopHeader
        title={title}
        backTo={backTo}
        onOpenModules={() => setModulesDrawerOpen(true)}
        onOpenQuickAction={() => setQuickActionOpen(true)}
        onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
        onOpenAiAssistant={openAiChat}
        onSwitchUnit={handleSwitchUnit}
      />
      <Toast message={toastMessage} onDismiss={dismissToast} />
      <main
        className={`mx-auto w-full max-w-xl md:max-w-3xl lg:max-w-5xl flex-1 px-4 pt-5 ${bottomPadding}`}
      >
        <div
          key={routeTransitionKey}
          className="animate-page-enter"
        >
          {children}
        </div>
      </main>
      {bottomAction && (
        <BottomActionBar withBottomNav={showBottomNav}>{bottomAction}</BottomActionBar>
      )}
      {showBottomNav && (
        <BottomNav
          onOpenModules={() => setModulesDrawerOpen(true)}
          isModulesDrawerOpen={modulesDrawerOpen}
        />
      )}

      <ModulesDrawerModal
        isOpen={modulesDrawerOpen}
        onClose={() => setModulesDrawerOpen(false)}
      />
      <QuickActionModal
        isOpen={quickActionOpen}
        onClose={() => setQuickActionOpen(false)}
      />
      <GlobalSearchModal
        isOpen={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
      />
      <DraggableAiFab
        isDrawerOpen={aiDrawerOpen}
        hasBottomNav={showBottomNav}
        hasBottomAction={Boolean(bottomAction)}
        isFormScreen={screenContext.screen_type === 'form'}
        onOpenChat={openAiChat}
        onOpenQuickMic={openAiQuickMic}
      />

      <AiAssistantDrawer
        isOpen={aiDrawerOpen}
        onClose={closeAiDrawer}
        autoStartRecording={aiAutoRecord}
        onAutoStartHandled={() => setAiAutoRecord(false)}
      />
    </div>
  );
};

export interface ForbiddenScreenProps {
  reason: 'owner_only' | 'super_admin_only' | 'module_disabled';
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
        {reason === 'super_admin_only' ? (
          <>
            <div
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-violet-300/60 bg-violet-50 text-violet-700 dark:border-violet-500/35 dark:bg-violet-950/50 dark:text-violet-300"
              aria-hidden="true"
            >
              <SystemIcon name="shield" className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-ink-primary tracking-tight">
              Área exclusiva do SuperAdmin
            </h2>
            <p className="text-sm text-ink-secondary">
              Apenas o SuperAdmin pode ativar, desativar ou editar módulos do sistema.
            </p>
          </>
        ) : reason === 'owner_only' ? (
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
