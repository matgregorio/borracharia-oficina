import React, { useEffect, useMemo, useState } from 'react';
import type { MotorcycleCompatibilityItem } from '../../../api/schema';
import { SystemIcon } from '../../../design-system';
import { triggerHapticFeedback } from '../../../utils/format';

interface FipeBrandEntry {
  code: string;
  brand: string;
  years: number[];
  models: string[];
}

interface FipeCatalogData {
  source: string;
  total_brands: number;
  total_models: number;
  brands: FipeBrandEntry[];
}

export interface MotorcycleCompatibilitySelectorProps {
  value: MotorcycleCompatibilityItem[];
  onChange: (items: MotorcycleCompatibilityItem[]) => void;
  disabled?: boolean;
}

export function formatMotorcycleCompatibilityLabel(item: MotorcycleCompatibilityItem): string {
  const base = `${item.brand} ${item.model}`.trim();
  if (item.year_start && item.year_end) {
    return item.year_start === item.year_end
      ? `${base} (${item.year_start})`
      : `${base} (${item.year_start}–${item.year_end})`;
  }
  if (item.year_start) {
    return `${base} (${item.year_start}+)`;
  }
  if (item.year_end) {
    return `${base} (até ${item.year_end})`;
  }
  return `${base} (Todos os anos)`;
}

const DEFAULT_YEARS = Array.from({ length: 47 }, (_, idx) => 2026 - idx); // 2026..1980

export const MotorcycleCompatibilitySelector: React.FC<MotorcycleCompatibilitySelectorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const [catalog, setCatalog] = useState<FipeCatalogData | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [yearStart, setYearStart] = useState('');
  const [yearEnd, setYearEnd] = useState('');

  useEffect(() => {
    let active = true;
    import('../../../data/motorcycles-fipe.json')
      .then((mod) => {
        if (active) {
          setCatalog((mod.default || mod) as FipeCatalogData);
        }
      })
      .catch(() => {
        // Fallback silencioso
      });
    return () => {
      active = false;
    };
  }, []);

  const brands = useMemo(() => catalog?.brands ?? [], [catalog]);

  const activeBrandEntry = useMemo(
    () => brands.find((b) => b.brand === selectedBrand) || null,
    [brands, selectedBrand]
  );

  const yearOptions = useMemo(() => {
    if (activeBrandEntry && activeBrandEntry.years.length > 0) {
      return activeBrandEntry.years;
    }
    return DEFAULT_YEARS;
  }, [activeBrandEntry]);

  // Busca rápida global por marca/modelo em todos os 2.056 modelos FIPE
  const quickMatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q && !selectedBrand) return [];

    const results: Array<{ brand: string; model: string }> = [];
    const tokens = q.split(/\s+/).filter(Boolean);

    for (const b of brands) {
      if (selectedBrand && b.brand !== selectedBrand) continue;
      for (const m of b.models) {
        const haystack = `${b.brand} ${m}`.toLowerCase();
        const matchesAll = tokens.every((t) => haystack.includes(t));
        if (matchesAll) {
          results.push({ brand: b.brand, model: m });
          if (results.length >= 12) return results;
        }
      }
    }
    return results;
  }, [brands, searchTerm, selectedBrand]);

  const handleAddCompatibility = (brandArg?: string, modelArg?: string) => {
    const targetBrand = (brandArg ?? selectedBrand).trim();
    const targetModel = (modelArg ?? selectedModel).trim();
    if (!targetBrand || !targetModel) return;

    const parsedStart = yearStart ? Number(yearStart) : null;
    const parsedEnd = yearEnd ? Number(yearEnd) : null;
    const normalizedStart =
      parsedStart && parsedEnd && parsedStart > parsedEnd ? parsedEnd : parsedStart;
    const normalizedEnd =
      parsedStart && parsedEnd && parsedStart > parsedEnd ? parsedStart : parsedEnd;

    const nextItem: MotorcycleCompatibilityItem = {
      brand: targetBrand,
      model: targetModel,
      year_start: normalizedStart,
      year_end: normalizedEnd,
    };

    const isDuplicate = value.some(
      (item) =>
        item.brand.toLowerCase() === nextItem.brand.toLowerCase() &&
        item.model.toLowerCase() === nextItem.model.toLowerCase() &&
        (item.year_start ?? null) === (nextItem.year_start ?? null) &&
        (item.year_end ?? null) === (nextItem.year_end ?? null)
    );

    if (!isDuplicate) {
      triggerHapticFeedback(20);
      onChange([...value, nextItem]);
    }

    setSearchTerm('');
    setSelectedModel('');
  };

  const handleRemove = (index: number) => {
    triggerHapticFeedback(15);
    onChange(value.filter((_, i) => i !== index));
  };

  return (
    <div
      data-testid="motorcycle-compatibility-selector"
      className="rounded-xl border border-amber-300/70 dark:border-amber-500/35 bg-amber-50/40 dark:bg-amber-500/10 p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="flex items-center gap-1.5 text-sm font-bold text-ink-primary">
            <SystemIcon name="motorcycle" className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Motos Compatíveis (Base FIPE)</span>
          </span>
          <p className="text-xs text-ink-secondary mt-0.5">
            Vincule 1 ou mais modelos/anos de moto em que esta peça serve.
            {catalog ? ` (${catalog.total_brands} marcas · ${catalog.total_models} modelos)` : ''}
          </p>
        </div>
        {value.length > 0 && (
          <span className="shrink-0 rounded-full border border-amber-400/60 bg-amber-100 dark:bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-900 dark:text-amber-200 tabular-nums">
            {value.length} {value.length === 1 ? 'moto' : 'motos'}
          </span>
        )}
      </div>

      {/* Busca instantânea + Filtro de Marca */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="min-w-0">
          <label
            htmlFor="moto-compat-search"
            className="block text-xs font-semibold text-ink-secondary mb-1"
          >
            Buscar modelo da moto
          </label>
          <input
            id="moto-compat-search"
            type="search"
            data-testid="moto-compat-search-input"
            value={searchTerm}
            disabled={disabled}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Ex.: CG 160, Bros, Fazer 250, XRE..."
            className="w-full min-h-[44px] rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
          />
        </div>

        <div className="min-w-0">
          <label
            htmlFor="moto-compat-brand"
            className="block text-xs font-semibold text-ink-secondary mb-1"
          >
            Filtrar por marca
          </label>
          <select
            id="moto-compat-brand"
            data-testid="moto-compat-brand-select"
            value={selectedBrand}
            disabled={disabled}
            onChange={(e) => {
              setSelectedBrand(e.target.value);
              setSelectedModel('');
            }}
            className="w-full min-h-[44px] rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
          >
            <option value="">Todas as marcas ({brands.length})</option>
            {brands.map((b) => (
              <option key={b.code} value={b.brand}>
                {b.brand} ({b.models.length})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Faixa de anos (opcional) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="min-w-0">
          <label
            htmlFor="moto-compat-year-start"
            className="block text-xs font-semibold text-ink-secondary mb-1"
          >
            Ano inicial (opcional)
          </label>
          <select
            id="moto-compat-year-start"
            data-testid="moto-compat-year-start"
            value={yearStart}
            disabled={disabled}
            onChange={(e) => setYearStart(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm text-ink-primary tabular-nums focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
          >
            <option value="">Qualquer ano</option>
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="moto-compat-year-end"
            className="block text-xs font-semibold text-ink-secondary mb-1"
          >
            Ano final (opcional)
          </label>
          <select
            id="moto-compat-year-end"
            data-testid="moto-compat-year-end"
            value={yearEnd}
            disabled={disabled}
            onChange={(e) => setYearEnd(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm text-ink-primary tabular-nums focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
          >
            <option value="">Qualquer ano</option>
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista de sugestões instantâneas da Base FIPE */}
      {quickMatches.length > 0 && (
        <div
          data-testid="moto-compat-results"
          className="max-h-48 overflow-y-auto rounded-xl border border-border bg-surface-card divide-y divide-border"
        >
          {quickMatches.map((match) => (
            <button
              key={`${match.brand}-${match.model}`}
              type="button"
              disabled={disabled}
              onClick={() => handleAddCompatibility(match.brand, match.model)}
              className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-surface-muted/70 active:scale-[0.99] transition-tactile touch-manipulation"
            >
              <span className="font-semibold text-ink-primary truncate">
                <span className="text-ink-secondary font-medium">{match.brand} · </span>
                {match.model}
              </span>
              <span className="shrink-0 rounded-md bg-amber-600 px-2 py-0.5 text-[11px] font-bold text-white">
                + Adicionar
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Chips de motos já vinculadas à peça */}
      {value.length > 0 && (
        <div data-testid="moto-compat-selected-list" className="flex flex-wrap gap-2 pt-1">
          {value.map((item, index) => (
            <span
              key={`${item.brand}-${item.model}-${item.year_start ?? 'any'}-${item.year_end ?? 'any'}-${index}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-surface-card px-2.5 py-1.5 text-xs font-semibold text-ink-primary shadow-xs"
            >
              <span>{formatMotorcycleCompatibilityLabel(item)}</span>
              <button
                type="button"
                disabled={disabled}
                aria-label={`Remover ${item.brand} ${item.model}`}
                data-testid={`moto-compat-remove-${index}`}
                onClick={() => handleRemove(index)}
                className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-surface-muted text-ink-secondary hover:bg-status-danger-bg hover:text-status-danger-text transition-colors"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
