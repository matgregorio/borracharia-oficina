import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type {
  InventoryAlertsResponse,
  ProductCategory,
  ProductOwnerResponse,
  ProductResponse,
} from '../../../api/schema';
import { useAuth } from '../../../core/auth/AuthContext';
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
import { formatCurrencyBRL, isAdminOrOwner } from '../../../utils/format';
import {
  CATEGORY_DEFINITIONS,
  TIRE_CONDITION_DEFINITIONS,
} from '../types';

type FilterTab = 'ALL' | 'TIRES' | 'LOW_STOCK';

export const InventoryListPage: React.FC = () => {
  const { user } = useAuth();
  const { activeUnit } = useUnit();
  const navigate = useNavigate();
  const isOwner = isAdminOrOwner(user?.role);

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [alerts, setAlerts] = useState<InventoryAlertsResponse | null>(null);
  const [totalProducts, setTotalProducts] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');

  const loadData = useCallback(async () => {
    if (!activeUnit) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const categoryParam: ProductCategory | undefined =
        activeFilter === 'TIRES' ? 'TIRE' : undefined;
      const lowStockParam = activeFilter === 'LOW_STOCK' ? true : undefined;

      const [productsRes, alertsRes] = await Promise.all([
        apiClient.listInventoryProducts(activeUnit.id, {
          q: searchQuery.trim() || undefined,
          category: categoryParam,
          low_stock_only: lowStockParam,
          page: 1,
          page_size: 100,
        }),
        apiClient.getInventoryAlerts(activeUnit.id).catch(() => null),
      ]);

      setProducts(productsRes?.items || []);
      setTotalProducts(productsRes?.total || 0);
      if (alertsRes) {
        setAlerts(alertsRes);
      }
    } catch (err) {
      setProducts([]);
      setTotalProducts(0);
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar o estoque. Tente novamente.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, activeFilter, searchQuery]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const tiresCount = (products || []).filter((p) => p.is_tire).length;
  const criticalCount = alerts
    ? alerts.low_stock_count + alerts.out_of_stock_count
    : (products || []).filter((p) => p.is_low_stock).length;

  return (
    <AppShell
      title="Estoque — Peças e Pneus"
      showBottomNav={true}
    >
      <div className="space-y-4">
        {/* Campo de Busca em Destaque */}
        <SearchInput
          label="Buscar peça, pneu ou medida"
          placeholder="Ex.: 175/70, Pirelli ou óleo"
          value={searchQuery}
          onChange={setSearchQuery}
          onClear={() => setSearchQuery('')}
          inputTestId="inventory-search-input"
          clearTestId="inventory-search-clear"
        />

        {/* Chips de Filtros Rápidos (gap-3) */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <button
            type="button"
            data-testid="inventory-filter-all"
            onClick={() => setActiveFilter('ALL')}
            className={`min-h-[46px] rounded-xl border px-2 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] touch-manipulation ${
              activeFilter === 'ALL'
                ? 'border-brand-primary dark:border-brand-accent bg-brand-primary dark:bg-brand-accent text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-muted/60'
            }`}
          >
            Todos ({totalProducts}) {activeFilter === 'ALL' ? '✓' : ''}
          </button>

          <button
            type="button"
            data-testid="inventory-filter-tires"
            onClick={() => setActiveFilter('TIRES')}
            className={`min-h-[46px] rounded-xl border px-2 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] touch-manipulation ${
              activeFilter === 'TIRES'
                ? 'border-brand-primary dark:border-brand-accent bg-brand-primary dark:bg-brand-accent text-white shadow-xs'
                : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-muted/60'
            }`}
          >
            Pneus ({tiresCount}) {activeFilter === 'TIRES' ? '✓' : ''}
          </button>

          <button
            type="button"
            data-testid="inventory-filter-low-stock"
            onClick={() => setActiveFilter('LOW_STOCK')}
            className={`min-h-[46px] rounded-xl border px-2 py-2 text-xs-safe font-bold transition-tactile active:scale-[0.96] touch-manipulation ${
              activeFilter === 'LOW_STOCK'
                ? 'border-amber-600 bg-amber-600 text-white shadow-xs'
                : criticalCount > 0
                ? 'border-amber-400 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 font-bold'
                : 'border-border-strong bg-surface-card text-ink-primary hover:bg-surface-muted/60'
            }`}
          >
            Baixo ({criticalCount}) {activeFilter === 'LOW_STOCK' ? '✓' : ''}
          </button>
        </div>

        {/* Banner de Alerta de Estoque Baixo / Zerado */}
        {criticalCount > 0 && (
          <div data-testid="inventory-low-stock-alert-banner">
            <AlertBanner
              variant="warning"
              message={`Atenção: ${criticalCount} item(ns) com estoque baixo ou zerado nesta unidade.`}
            />
          </div>
        )}

        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Ações Administrativas de Estoque (Somente OWNER) */}
        {isOwner && (
          <div className="space-y-3 pt-1">
            <Button
              variant="primary"
              fullWidth
              data-testid="inventory-product-new-button"
              onClick={() => navigate('/estoque/produtos/novo')}
            >
              + CADASTRAR PRODUTO / PNEU
            </Button>

            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                size="default"
                data-testid="inventory-purchase-new-shortcut"
                onClick={() => navigate('/estoque/compras/nova')}
              >
                Entrada de Compra
              </Button>

              <Button
                variant="secondary"
                size="default"
                data-testid="inventory-suppliers-shortcut"
                onClick={() => navigate('/estoque/fornecedores')}
              >
                Fornecedores
              </Button>
            </div>

            <Button
              variant="secondary"
              size="default"
              fullWidth
              data-testid="inventory-movements-shortcut"
              onClick={() => navigate('/estoque/movimentacoes')}
            >
              Histórico de Movimentações
            </Button>
          </div>
        )}

        {/* Atalho para funcionário ver histórico de movimentações da oficina */}
        {!isOwner && (
          <Button
            variant="secondary"
            size="default"
            fullWidth
            data-testid="inventory-movements-shortcut"
            onClick={() => navigate('/estoque/movimentacoes')}
          >
            Ver Histórico de Movimentações
          </Button>
        )}

        {/* Lista de Produtos e Pneus */}
        <section className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold uppercase tracking-wide text-ink-secondary">
              Itens em Estoque ({products.length})
            </h2>
          </div>

          {isLoading ? (
            <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4" aria-busy="true">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : products.length === 0 ? (
            <div data-testid="inventory-empty-state">
              <EmptyState
                icon="inventory"
                title={
                  searchQuery.trim()
                    ? `Nenhum produto encontrado para "${searchQuery.trim()}"`
                    : 'Estoque vazio nesta unidade'
                }
                description={
                  searchQuery.trim()
                    ? 'Confira se digitou a medida correta ou tente buscar por outro termo.'
                    : isOwner
                    ? 'Comece cadastrando pneus, câmaras ou peças tocando no botão acima.'
                    : 'Nenhuma peça cadastrada nesta unidade até o momento.'
                }
                action={
                  isOwner && !searchQuery.trim() ? (
                    <Button
                      variant="primary"
                      fullWidth
                      onClick={() => navigate('/estoque/produtos/novo')}
                    >
                      + Cadastrar primeiro produto
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div data-testid="inventory-products-list" className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
              {products.map((p) => {
                const isTire = p.is_tire;
                const ownerProduct = isOwner ? (p as ProductOwnerResponse) : null;
                const categoryDef = CATEGORY_DEFINITIONS[p.category];

                return (
                  <Card
                    key={p.id}
                    data-testid="inventory-product-card"
                    className="p-4 space-y-3 transition-tactile active:border-brand-primary"
                  >
                    <div
                      data-testid={`inventory-product-card-${p.id}`}
                      data-product-id={p.id}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/estoque/produtos/${p.id}`);
                        }
                      }}
                      onClick={() => navigate(`/estoque/produtos/${p.id}`)}
                      className="cursor-pointer space-y-2.5 focus:outline-none focus:ring-2 focus:ring-brand-primary rounded-lg"
                    >
                      {/* Topo do cartão: Categoria/Ícone e Selo de Saldo */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span aria-hidden="true" className="text-2xl">
                              {categoryDef?.icon || ''}
                            </span>
                            <span className="text-xs-safe font-bold uppercase tracking-wider text-ink-secondary">
                              {categoryDef?.label || p.category}
                              {p.sku ? ` • SKU: ${p.sku}` : ''}
                            </span>
                          </div>

                          <h3 className="text-xl font-bold text-ink-primary leading-tight">
                            {isTire && p.tire_measure ? (
                              <span>
                                PNEU {p.tire_measure}
                              </span>
                            ) : (
                              p.name
                            )}
                          </h3>

                          {isTire && (
                            <p className="text-base text-ink-secondary">
                              {p.tire_brand ? `${p.tire_brand} ` : ''}
                              {p.tire_model ? `${p.tire_model} ` : ''}
                              {p.tire_condition && (
                                <span
                                  className={`inline-block ml-1 px-2 py-0.5 rounded text-xs-safe font-bold border ${
                                    TIRE_CONDITION_DEFINITIONS[p.tire_condition]?.badgeClass ||
                                    'bg-surface-muted text-ink-secondary border-border'
                                  }`}
                                >
                                  {TIRE_CONDITION_DEFINITIONS[p.tire_condition]?.label ||
                                    p.tire_condition}
                                </span>
                              )}
                            </p>
                          )}
                        </div>

                        {/* Selo de Saldo em Estoque */}
                        <div
                          data-testid={`inventory-card-stock-${p.id}`}
                          className={`flex flex-col items-end px-3 py-1.5 rounded-xl border text-right ${
                            p.stock_quantity <= 0
                              ? 'border-status-danger-border bg-status-danger-bg text-status-danger-text'
                              : p.is_low_stock
                              ? 'border-amber-400 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 font-bold'
                              : 'border-border bg-surface-bg text-ink-primary'
                          }`}
                        >
                          <span className="text-xs-safe font-bold uppercase">Saldo</span>
                          <span className="text-xl font-bold tabular-nums">
                            {p.stock_quantity} {(p.unit_measure || 'un').toLowerCase()}
                          </span>
                          {p.is_low_stock && (
                            <span className="text-xs-safe font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                              Mínimo: {p.min_stock_quantity}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Localização e Preço de Venda */}
                      <div className="flex items-center justify-between pt-1 border-t border-border">
                        <div className="text-base text-ink-secondary">
                          {p.location ? (
                            <span>{p.location}</span>
                          ) : (
                            <span className="text-xs-safe">Sem prateleira</span>
                          )}
                        </div>

                        <div className="text-right">
                          <span className="block text-xs-safe font-bold text-ink-secondary uppercase">
                            Preço de Venda
                          </span>
                          <span
                            data-testid={`inventory-card-sale-price-${p.id}`}
                            className="text-xl font-bold text-ink-primary"
                          >
                            {formatCurrencyBRL(p.sale_price)}
                          </span>
                        </div>
                      </div>

                      {/* Bloco de Custo e Lucro — EXCLUSIVO PARA OWNER */}
                      {isOwner && ownerProduct?.cost_price && (
                        <div
                          data-testid={`inventory-card-cost-margin-${p.id}`}
                          className="rounded-lg border border-border bg-surface-muted p-2 text-xs-safe font-bold text-ink-primary flex items-center justify-between tabular-nums"
                        >
                          <span>Custo: {formatCurrencyBRL(ownerProduct.cost_price)}</span>
                          <span className="text-emerald-800 dark:text-emerald-300">
                            Lucro: {formatCurrencyBRL(ownerProduct.margin_amount)} ({ownerProduct.margin_percent}%)
                          </span>
                        </div>
                      )}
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
