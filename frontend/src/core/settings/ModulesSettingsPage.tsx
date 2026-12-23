import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import {
  AlertBanner,
  Button,
  ModuleSwitchCard,
  SkeletonCard,
} from '../../design-system';
import { isSuperAdmin, triggerHapticFeedback } from '../../utils/format';
import { useAuth } from '../auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../layout/AppShell';
import {
  CanonicalModuleCode,
  MODULE_CATALOG,
  MODULE_CODES_ORDER,
  MODULE_NAME_MAP,
} from '../registry';
import { useUnit } from '../units/UnitContext';

export const ModulesSettingsPage: React.FC = () => {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();
  const {
    activeUnit,
    modules,
    isLoadingModules,
    selectUnitBySlug,
    refreshModules,
  } = useUnit();

  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [showFiscalConfigShortcut, setShowFiscalConfigShortcut] = useState(false);
  const [togglingCode, setTogglingCode] = useState<string | null>(null);

  if (!isSuperAdmin(user?.role)) {
    return <ForbiddenScreen reason="super_admin_only" />;
  }

  const activeSlug = activeUnit?.slug || 'borracharia';
  const isBorracharia = activeSlug === 'borracharia';

  const handleSwitchUnit = async (slug: 'borracharia' | 'mecanica_motos') => {
    setConflictMessage(null);
    setShowFiscalConfigShortcut(false);
    await selectUnitBySlug(slug);
  };

  const handleToggleModule = async (moduleCode: string, nextEnabled: boolean) => {
    if (!activeUnit || togglingCode) return;

    setConflictMessage(null);
    setShowFiscalConfigShortcut(false);
    setTogglingCode(moduleCode);

    const def = MODULE_CATALOG[moduleCode as CanonicalModuleCode];
    const friendlyName = def?.name || moduleCode;

    try {
      await apiClient.updateUnitModule(activeUnit.id, moduleCode, {
        is_enabled: nextEnabled,
      });
      await refreshModules(activeUnit.id);
      triggerHapticFeedback(40);

      if (nextEnabled) {
        showToast(`✓ Módulo "${friendlyName}" ligado na unidade ${activeUnit.name}.`);
      } else {
        showToast(
          `✓ Módulo "${friendlyName}" desligado na unidade ${activeUnit.name}. Seus dados continuam salvos.`
        );
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (
          err.status === 409 &&
          moduleCode === 'fiscal' &&
          err.code === 'FISCAL_CONFIG_INCOMPLETE'
        ) {
          setConflictMessage(
            err.message ||
              'Não é possível ligar Nota Fiscal ainda. Preencha os dados fiscais e o certificado desta unidade antes de ativar.'
          );
          setShowFiscalConfigShortcut(true);
        } else {
          setConflictMessage(err.message);
        }
      } else {
        setConflictMessage(
          'Não foi possível atualizar o módulo agora. Confira a conexão e tente de novo.'
        );
      }
    } finally {
      setTogglingCode(null);
    }
  };

  // Order modules according to canonical catalog order
  const sortedModules = [...modules].sort((a, b) => {
    const idxA = MODULE_CODES_ORDER.indexOf(a.module_code as CanonicalModuleCode);
    const idxB = MODULE_CODES_ORDER.indexOf(b.module_code as CanonicalModuleCode);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  return (
    <AppShell title="Módulos da Unidade" backTo="/configuracoes" showBottomNav={true}>
      <div className="space-y-4">
        {/* Seletor de unidade na tela de Módulos */}
        <div className="space-y-2">
          <p className="text-base font-bold text-ink-primary">
            Configurar módulos de qual unidade?
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={isBorracharia}
              data-testid="modules-unit-switch-borracharia"
              onClick={() => void handleSwitchUnit('borracharia')}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold flex items-center justify-center gap-1.5 transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                isBorracharia
                  ? 'border-unit-borracharia-dark bg-unit-borracharia text-white'
                  : 'border-border bg-surface-card text-ink-primary'
              }`}
            >
              <span aria-hidden="true"></span>
              <span>BORRACHARIA {isBorracharia ? '✓' : ''}</span>
            </button>

            <button
              type="button"
              aria-pressed={!isBorracharia}
              data-testid="modules-unit-switch-mecanica_motos"
              onClick={() => void handleSwitchUnit('mecanica_motos')}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold flex items-center justify-center gap-1.5 transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                !isBorracharia
                  ? 'border-unit-mecanica-dark bg-unit-mecanica text-white'
                  : 'border-border bg-surface-card text-ink-primary'
              }`}
            >
              <span aria-hidden="true"></span>
              <span>MOTOS {!isBorracharia ? '✓' : ''}</span>
            </button>
          </div>
        </div>

        <AlertBanner
          variant="info"
          message={`Você está ligando/desligando funções apenas para: ${(
            activeUnit?.name || 'BORRACHARIA'
          ).toUpperCase()}. Desligar um módulo esconde ele do menu, mas não apaga nenhum dado salvo.`}
        />

        {conflictMessage && (
          <div className="space-y-3">
            <AlertBanner
              variant="danger"
              message={conflictMessage}
              testId="module-conflict-banner"
              onClose={() => {
                setConflictMessage(null);
                setShowFiscalConfigShortcut(false);
              }}
            />
            {showFiscalConfigShortcut && (
              <Button
                type="button"
                variant="primary"
                size="default"
                fullWidth
                data-testid="module-fiscal-configure-shortcut"
                onClick={() => navigate('/configuracoes/fiscal')}
              >
                Configurar Nota Fiscal agora
              </Button>
            )}
          </div>
        )}

        {isLoadingModules && sortedModules.length === 0 ? (
          <div
            className="space-y-3 md:space-y-0 md:grid md:grid-cols-2 md:gap-4"
            aria-busy="true"
          >
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : (
          <div className="space-y-3 md:space-y-0 md:grid md:grid-cols-2 md:gap-4">
            {sortedModules.map((mod) => {
              const def = MODULE_CATALOG[mod.module_code as CanonicalModuleCode];
              return (
                <ModuleSwitchCard
                  key={mod.module_code}
                  module={mod}
                  friendlyName={def?.name || mod.name}
                  friendlyDescription={def?.description || mod.description}
                  icon={def?.icon || ''}
                  moduleNameMap={MODULE_NAME_MAP}
                  isLoading={togglingCode === mod.module_code}
                  onToggle={(code, next) => void handleToggleModule(code, next)}
                />
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
