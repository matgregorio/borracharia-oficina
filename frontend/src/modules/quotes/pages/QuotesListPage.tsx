import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type { QuoteResponse, QuoteStatus } from '../../../api/schema';
import { AppShell } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  SearchInput,
  SkeletonCard,
} from '../../../design-system';
import { formatCurrencyBRL } from '../../../utils/format';

export const QUOTE_STATUS_DEFINITIONS: Record<
  QuoteStatus,
  { label: string; badgeClass: string; icon: string }
> = {
  DRAFT: {
    label: 'Rascunho',
    badgeClass: 'border-border-strong bg-surface-muted text-ink-secondary',
    icon: '',
  },
  OPEN: {
    label: 'Aberto',
    badgeClass: 'border-amber-400 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 font-bold',
    icon: '●',
  },
  APPROVED: {
    label: 'Aprovado',
    badgeClass: 'border-blue-400 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-500/15 text-blue-900 dark:text-blue-200 font-bold',
    icon: '●',
  },
  REJECTED: {
    label: 'Recusado',
    badgeClass: 'border-rose-400 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/15 text-rose-900 dark:text-rose-200 font-bold',
    icon: '×',
  },
  CONVERTED: {
    label: 'Convertido em OS',
    badgeClass: 'border-emerald-400 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 font-bold',
    icon: '',
  },
};

export const QuotesListPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [quotes, setQuotes] = useState<QuoteResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('ALL');

  const loadQuotes = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const statusParam: QuoteStatus | undefined =
        activeFilter === 'ALL' ? undefined : (activeFilter as QuoteStatus);

      const res = await apiClient.listQuotes(activeUnit.id, {
        search: searchQuery.trim() || undefined,
        status: statusParam,
        page: 1,
        page_size: 100,
      });

      setQuotes(res?.items || []);
    } catch (err) {
      setQuotes([]);
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Não foi possível carregar os orçamentos.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, activeFilter, searchQuery]);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

  return (
    <AppShell title="Orçamentos" showBottomNav={true}>
      <div className="space-y-4">
        {/* Campo de Busca de Orçamentos */}
        <SearchInput
          label="Buscar por cliente, placa ou número"
          placeholder="Ex.: ORC-0012 ou ABC-1D23"
          value={searchQuery}
          onChange={setSearchQuery}
          onClear={() => setSearchQuery('')}
          data-testid="quotes-search-input"
        />

        {/* Filtros de Status (grid fluido 2x2 no mobile para zero corte e zero scrollbar) */}
        <div
          data-testid="quotes-filter-bar"
          className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={activeFilter === 'ALL'}
            data-testid="quotes-filter-ALL"
            onClick={() => setActiveFilter('ALL')}
            className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs-safe font-semibold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeFilter === 'ALL'
                ? 'border-brand-primary dark:border-brand-accent bg-brand-primary dark:bg-brand-accent text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-muted/60'
            }`}
          >
            Todos ({quotes.length}) {activeFilter === 'ALL' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeFilter === 'OPEN'}
            data-testid="quotes-filter-OPEN"
            onClick={() => setActiveFilter('OPEN')}
            className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs-safe font-semibold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeFilter === 'OPEN'
                ? 'border-status-warning-border bg-status-warning-solid text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-muted/60'
            }`}
          >
            ● Abertos {activeFilter === 'OPEN' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeFilter === 'APPROVED'}
            data-testid="quotes-filter-APPROVED"
            onClick={() => setActiveFilter('APPROVED')}
            className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs-safe font-semibold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeFilter === 'APPROVED'
                ? 'border-status-info-border bg-status-info-solid text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-muted/60'
            }`}
          >
            ● Aprovados {activeFilter === 'APPROVED' ? '✓' : ''}
          </button>

          <button
            type="button"
            aria-pressed={activeFilter === 'CONVERTED'}
            data-testid="quotes-filter-CONVERTED"
            onClick={() => setActiveFilter('CONVERTED')}
            className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs-safe font-semibold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              activeFilter === 'CONVERTED'
                ? 'border-status-success-border bg-status-success-solid text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-muted/60'
            }`}
          >
            Convertidos {activeFilter === 'CONVERTED' ? '✓' : ''}
          </button>
        </div>

        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Botão Novo Orçamento */}
        <div className="space-y-3 pt-1">
          <Button
            variant="primary"
            fullWidth
            data-testid="quotes-new-button"
            onClick={() => navigate('/orcamentos/novo')}
          >
            + NOVO ORÇAMENTO
          </Button>

          <Button
            variant="secondary"
            fullWidth
            size="default"
            data-testid="quotes-back-to-os-shortcut"
            onClick={() => navigate('/ordens-servico')}
          >
            Ir para Ordens de Serviço (OS)
          </Button>
        </div>

        {/* Lista de Orçamentos */}
        <section className="space-y-3 pt-2">
          <h2 className="text-lg font-bold uppercase tracking-wide text-ink-secondary">
            Orçamentos Cadastrados ({quotes.length})
          </h2>

          {isLoading ? (
            <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4" aria-busy="true">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : quotes.length === 0 ? (
            <div data-testid="quotes-empty-state">
              <EmptyState
                icon="quotes"
                title="Nenhum orçamento encontrado"
                description="Crie propostas comerciais rápidas para seus clientes tocando no botão acima."
                action={
                  <Button
                    variant="primary"
                    fullWidth
                    onClick={() => navigate('/orcamentos/novo')}
                  >
                    + Criar primeiro orçamento
                  </Button>
                }
              />
            </div>
          ) : (
            <div data-testid="quotes-list" className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
              {quotes.map((q) => {
                const statusDef = QUOTE_STATUS_DEFINITIONS[q.status] || {
                  label: q.status,
                  badgeClass: 'border-border-strong bg-surface-muted text-ink-secondary',
                  icon: '●',
                };
                const formattedNumber = `ORC-${String(q.number).padStart(4, '0')}`;

                return (
                  <Card
                    key={q.id}
                    data-testid={`quote-card-${q.id}`}
                    className="p-4 space-y-3 transition-tactile active:border-brand-primary"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/orcamentos/${q.id}`);
                        }
                      }}
                      onClick={() => navigate(`/orcamentos/${q.id}`)}
                      className="cursor-pointer space-y-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent rounded-lg"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xl font-bold text-ink-primary">
                              {formattedNumber}
                            </span>
                            <span className="rounded-md border border-border-strong bg-surface-muted px-2 py-0.5 text-xs-safe font-bold uppercase text-ink-primary">
                              {q.vehicle_plate}
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-ink-primary leading-snug mt-1">
                            {q.client_name}
                          </h3>
                        </div>

                        <div
                          className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs-safe font-bold ${statusDef.badgeClass}`}
                        >
                          <span>{statusDef.icon}</span>
                          <span>{statusDef.label}</span>
                        </div>
                      </div>

                      <p className="text-base text-ink-secondary line-clamp-2">
                        {q.description}
                      </p>

                      <div className="flex items-center justify-between pt-2 border-t border-border">
                        <span className="text-xs-safe text-ink-secondary font-medium">
                          {q.items?.length || 0} item(ns)
                        </span>

                        <span className="text-xl font-bold text-brand-primary dark:text-blue-300 tabular-nums">
                          {formatCurrencyBRL(q.total_amount)}
                        </span>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};
