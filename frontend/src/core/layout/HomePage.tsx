import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, SearchInput, InteractiveTire3D } from '../../design-system';
import { useAuth } from '../auth/AuthContext';
import {
  isModuleVisibleForUser,
  MODULE_CATALOG,
  MODULE_CODES_ORDER,
} from '../registry';
import { useUnit } from '../units/UnitContext';
import { AppShell } from './AppShell';
import { PwaInstallBanner } from './PwaInstallBanner';

export const HomePage: React.FC = () => {
  const { user } = useAuth();
  const { activeUnit, enabledModuleCodes, isLoadingModules } = useUnit();
  const navigate = useNavigate();
  const [quickSearch, setQuickSearch] = useState('');

  const isOwner = user?.role === 'OWNER';

  const visibleModules = MODULE_CODES_ORDER.map((code) => MODULE_CATALOG[code]).filter(
    (mod) =>
      mod.showInHomeShortcut &&
      user &&
      isModuleVisibleForUser(mod.code, user.role, enabledModuleCodes)
  );

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (q) {
      navigate(`/clientes?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/clientes');
    }
  };

  return (
    <AppShell showBottomNav={true}>
      <div className="space-y-5">
        {/* Bloco de Busca Rápida em Destaque */}
        <Card className="space-y-3 border-border-strong">
          <form onSubmit={handleQuickSearchSubmit} className="space-y-3">
            <SearchInput
              label="BUSCA RÁPIDA (PLACA OU CLIENTE)"
              placeholder="Placa (ABC1D23) ou nome..."
              value={quickSearch}
              onChange={setQuickSearch}
              inputTestId="home-quick-search-input"
            />
            <Button
              type="submit"
              variant="primary"
              size="default"
              fullWidth
              data-testid="home-quick-search-submit"
            >
              🔍 Buscar cliente ou placa
            </Button>
          </form>
        </Card>

        {/* Grade de Atalhos da Unidade */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold uppercase tracking-wide text-ink-secondary">
            {isOwner
              ? `ATALHOS — ${(activeUnit?.name || 'BORRACHARIA').toUpperCase()}`
              : 'ATALHOS DO SEU TURNO'}
          </h2>

          {isOwner ? (
            <div data-testid="home-shortcuts-grid" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {/* Atalhos fixos do núcleo */}
              <button
                type="button"
                data-testid="home-shortcut-clients"
                onClick={() => navigate('/clientes')}
                className="flex min-h-[88px] flex-col items-start justify-between rounded-xl border-2 border-border-strong bg-surface-card p-3.5 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light active:border-brand-primary touch-manipulation"
              >
                <span aria-hidden="true" className="text-2xl">
                  🚗
                </span>
                <span className="text-base font-bold text-ink-primary leading-tight">
                  Clientes e Veículos
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/clientes/novo')}
                className="flex min-h-[88px] flex-col items-start justify-between rounded-xl border-2 border-border-strong bg-surface-card p-3.5 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light active:border-brand-primary touch-manipulation"
              >
                <span aria-hidden="true" className="text-2xl">
                  👥
                </span>
                <span className="text-base font-bold text-ink-primary leading-tight">
                  Cadastrar Novo Cliente
                </span>
              </button>

              {/* Módulos dinâmicos ligados na unidade */}
              {visibleModules.map((mod) => (
                <button
                  key={mod.code}
                  type="button"
                  data-testid={`home-shortcut-${mod.code}`}
                  onClick={() => navigate(mod.route)}
                  className="flex min-h-[88px] flex-col items-start justify-between rounded-xl border-2 border-border bg-surface-card p-3.5 text-left shadow-sm active:bg-brand-light active:border-brand-primary"
                >
                  <span aria-hidden="true" className="text-2xl">
                    {mod.icon}
                  </span>
                  <div className="space-y-0.5">
                    <span className="block text-base font-bold text-ink-primary leading-tight">
                      {mod.shortLabel}
                    </span>
                    {mod.ownerOnly && (
                      <span className="block text-xs-safe font-semibold text-ink-secondary">
                        (Só Dono)
                      </span>
                    )}
                  </div>
                </button>
              ))}

              {/* Atalho para Configurações > Módulos */}
              <button
                type="button"
                data-testid="home-shortcut-settings"
                onClick={() => navigate('/configuracoes/modulos')}
                className="flex min-h-[88px] flex-col items-start justify-between rounded-xl border-2 border-border bg-surface-card p-3.5 text-left shadow-sm active:bg-brand-light active:border-brand-primary"
              >
                <span aria-hidden="true" className="text-2xl">
                  ⚙️
                </span>
                <span className="text-base font-bold text-ink-primary leading-tight">
                  Ligar/Desl. Módulos
                </span>
              </button>
            </div>
          ) : (
            <div data-testid="home-shortcuts-grid" className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-3">
              <button
                type="button"
                data-testid="home-shortcut-clients"
                onClick={() => navigate('/clientes')}
                className="flex min-h-[68px] w-full items-center justify-between rounded-xl border-2 border-border-strong bg-surface-card p-4 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light touch-manipulation"
              >
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="text-2xl">
                    🚗
                  </span>
                  <div>
                    <span className="block text-lg font-bold text-ink-primary">
                      Clientes e Veículos
                    </span>
                    <span className="block text-xs-safe text-ink-secondary">
                      Buscar placa ou cadastrar
                    </span>
                  </div>
                </div>
                <span aria-hidden="true" className="text-xl font-bold text-ink-secondary">
                  ›
                </span>
              </button>

              {visibleModules.map((mod) => (
                <button
                  key={mod.code}
                  type="button"
                  data-testid={`home-shortcut-${mod.code}`}
                  onClick={() => navigate(mod.route)}
                  className="flex min-h-[68px] w-full items-center justify-between rounded-xl border-2 border-border bg-surface-card p-4 text-left shadow-sm transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-95 active:bg-brand-light touch-manipulation"
                >
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="text-2xl">
                      {mod.icon}
                    </span>
                    <div>
                      <span className="block text-lg font-bold text-ink-primary">
                        {mod.employeeLabel || mod.shortLabel}
                      </span>
                      {mod.employeeSubLabel && (
                        <span className="block text-xs-safe text-ink-secondary">
                          {mod.employeeSubLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <span aria-hidden="true" className="text-xl font-bold text-ink-secondary">
                    ›
                  </span>
                </button>
              ))}
            </div>
          )}

          {!isLoadingModules && visibleModules.length === 0 && (
            <div
              data-testid="home-no-modules-banner"
              className="rounded-xl border-2 border-border bg-surface-card p-4 text-base text-ink-secondary"
            >
              {isOwner
                ? "Os módulos extras (Estoque, OS, Caixa) estão desligados nesta unidade. Toque em 'Ajustes > Módulos' se quiser ligá-los."
                : 'Apenas a consulta de Clientes e Veículos está ativa nesta unidade no momento.'}
            </div>
          )}
        </section>

        {/* Ação Principal no fluxo do conteúdo */}
        <div className="pt-1">
          <Button
            variant="primary"
            fullWidth
            data-testid="home-primary-action-button"
            onClick={() => navigate('/clientes/novo')}
          >
            + CADASTRAR CLIENTE / VEÍCULO
          </Button>
        </div>

        {/* Inspeção 3D de Pneus Mobile-First */}
        <section className="space-y-2">
          <InteractiveTire3D
            tireSize="175/70 R14 (Demonstração 3D)"
            treadDepthMm={3.8}
            condition="good"
          />
        </section>

        <PwaInstallBanner />
      </div>
    </AppShell>
  );
};
