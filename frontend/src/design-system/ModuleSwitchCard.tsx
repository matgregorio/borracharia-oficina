import React from 'react';
import type { UnitModuleResponse } from '../api/schema';
import { Button } from './Button';

export interface ModuleSwitchCardProps {
  module: UnitModuleResponse;
  friendlyName: string;
  friendlyDescription: string;
  icon: string;
  moduleNameMap: Record<string, string>;
  isLoading: boolean;
  onToggle: (moduleCode: string, nextEnabled: boolean) => void;
}

export const ModuleSwitchCard: React.FC<ModuleSwitchCardProps> = ({
  module,
  friendlyName,
  friendlyDescription,
  icon,
  moduleNameMap,
  isLoading,
  onToggle,
}) => {
  const { module_code, is_enabled, depends_on, active_dependents, owner_only } = module;
  const isFiscal = module_code === 'fiscal';

  const dependsOnNames = depends_on.map((code) => moduleNameMap[code] || code);
  const activeDependentsNames = active_dependents.map((code) => moduleNameMap[code] || code);

  return (
    <div
      data-testid={`module-card-${module_code}`}
      className="rounded-xl border-2 border-border bg-surface-card p-4 space-y-3 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-lg font-bold text-ink-primary">
          <span aria-hidden="true" className="text-xl">
            {icon}
          </span>
          <span>{friendlyName}</span>
        </div>

        <span
          data-testid={`module-status-${module_code}`}
          className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1 text-xs-safe font-bold ${
            is_enabled
              ? 'border-status-success-border bg-status-success-bg text-status-success-text'
              : 'border-border-strong bg-surface-muted text-ink-secondary'
          }`}
        >
          {is_enabled ? '● LIGADO' : '○ DESLIGADO'}
        </span>
      </div>

      <p className="text-base text-ink-secondary">{friendlyDescription}</p>

      <div className="flex flex-wrap gap-2 text-xs-safe font-semibold">
        {owner_only && (
          <span className="rounded-lg bg-amber-100 border border-amber-700 px-2.5 py-1 text-amber-900">
            🔒 Visível só para Donos
          </span>
        )}
        {isFiscal && !is_enabled && (
          <span className="rounded-lg bg-slate-200 border border-slate-600 px-2.5 py-1 text-ink-primary">
            🔒 Exige configuração fiscal
          </span>
        )}
        {dependsOnNames.length > 0 && (
          <span className="text-ink-secondary">
            Precisa de: <strong>{dependsOnNames.join(', ')}</strong>
          </span>
        )}
        {activeDependentsNames.length > 0 && (
          <span className="text-ink-secondary">
            Usado por: <strong>{activeDependentsNames.join(', ')}</strong>
          </span>
        )}
      </div>

      <div className="pt-1">
        <Button
          variant={is_enabled ? 'secondary' : 'primary'}
          size="default"
          fullWidth
          isLoading={isLoading}
          loadingText="Atualizando..."
          data-testid={`module-toggle-${module_code}`}
          onClick={() => onToggle(module_code, !is_enabled)}
        >
          {is_enabled ? 'Desligar módulo' : 'Ligar módulo'}
        </Button>
      </div>
    </div>
  );
};
