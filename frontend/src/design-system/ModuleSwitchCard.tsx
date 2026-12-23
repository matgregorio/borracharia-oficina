import React from 'react';
import type { UnitModuleResponse } from '../api/schema';
import { Button } from './Button';
import { SystemIcon } from './Icons';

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
      className="rounded-lg border border-border bg-surface-card p-4 space-y-3 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] transition-tactile"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 text-base font-semibold text-ink-primary">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-ink-secondary"
          >
            <SystemIcon name={icon || module_code} className="h-4 w-4" />
          </span>
          <span>{friendlyName}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            aria-hidden="true"
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-tactile ${
              is_enabled
                ? 'border-emerald-600/30 bg-emerald-600 dark:border-emerald-400/40 dark:bg-emerald-500'
                : 'border-border-strong bg-zinc-200 dark:border-zinc-600 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white dark:bg-zinc-100 shadow-xs transition-transform duration-150 ${
                is_enabled ? 'translate-x-[18px]' : 'translate-x-0.5'
              }`}
            />
          </span>

          <span
            data-testid={`module-status-${module_code}`}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-xs font-semibold ${
              is_enabled
                ? 'border-status-success-border bg-status-success-bg text-status-success-text dark:border-emerald-500/35 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-border bg-surface-muted text-ink-secondary dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-400'
            }`}
          >
            {is_enabled ? '● LIGADO' : '○ DESLIGADO'}
          </span>
        </div>
      </div>

      <p className="text-sm text-ink-secondary leading-relaxed">{friendlyDescription}</p>

      <div className="flex flex-wrap gap-2 text-xs font-medium">
        {owner_only && (
          <span className="inline-flex items-center gap-1 rounded-md bg-status-warning-bg border border-status-warning-border px-2 py-0.5 text-status-warning-text">
            <SystemIcon name="lock" className="h-3 w-3" />
            <span>Visível só para Donos</span>
          </span>
        )}
        {isFiscal && !is_enabled && (
          <span className="inline-flex items-center gap-1 rounded-md bg-surface-muted border border-border-strong px-2 py-0.5 text-ink-primary">
            <SystemIcon name="lock" className="h-3 w-3" />
            <span>Exige configuração fiscal</span>
          </span>
        )}
        {dependsOnNames.length > 0 && (
          <span className="text-ink-secondary">
            Requer: <strong className="text-ink-primary">{dependsOnNames.join(', ')}</strong>
          </span>
        )}
        {activeDependentsNames.length > 0 && (
          <span className="text-ink-secondary">
            Dependentes ativos: <strong className="text-ink-primary">{activeDependentsNames.join(', ')}</strong>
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
