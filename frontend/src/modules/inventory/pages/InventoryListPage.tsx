import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type {
  AiPurchaseForecastResponse,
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
  BottomSheetModal,
  Button,
  Card,
  EmptyState,
  SearchInput,
  SkeletonCard,
  SystemIcon,
} from '../../../design-system';
import { formatCurrencyBRL, isAdminOrOwner } from '../../../utils/format';
import {
  CATEGORY_DEFINITIONS,
  TIRE_CONDITION_DEFINITIONS,
} from '../types';
import { formatMotorcycleCompatibilityLabel } from '../components/MotorcycleCompatibilitySelector';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';

type FilterTab = 'ALL' | 'TIRES' | 'LOW_STOCK';

export const InventoryListPage: React.FC = () => {
  const { user, showToast } = useAuth();
  const { activeUnit } = useUnit();
  const navigate = useNavigate();
  const isOwner = isAdminOrOwner(user?.role);
  const isMotoUnit = activeUnit?.slug === 'mecanica_motos';

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [alerts, setAlerts] = useState<InventoryAlertsResponse | null>(null);
  const [totalProducts, setTotalProducts] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [barcodeScannerOpen, setBarcodeScannerOpen] = useState(false);

  const [forecastOpen, setForecastOpen] = useState(false);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [forecastData, setForecastData] = useState<AiPurchaseForecastResponse | null>(null);

  useEffect(() => {
    if (isMotoUnit && activeFilter === 'TIRES') {
      setActiveFilter('ALL');
    }
  }, [isMotoUnit, activeFilter]);

  const loadPurchaseForecast = useCallback(async () => {
    if (!activeUnit) return;
    setForecastLoading(true);
    setForecastError(null);
    try {
      const res = await apiClient.getAiPurchaseForecast(activeUnit.id);
      setForecastData(res);
    } catch (err) {
      setForecastError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível gerar a estimativa de compras agora.'
      );
    } finally {
      setForecastLoading(false);
    }
  }, [activeUnit]);

  const handleOpenForecast = () => {
    setForecastOpen(true);
    void loadPurchaseForecast();
  };

  const handleCopyForecastList = async () => {
    if (!forecastData || forecastData.items.length === 0) return;
    const lines = [
      `Lista de Compras Estimada — ${activeUnit?.name || 'Oficina'}`,
      '',
      ...forecastData.items.map(
        (it, idx) =>
          `${idx + 1}. ${it.product_name} — ${it.suggested_qty} un (est. ${formatCurrencyBRL(
            it.estimated_total_cost
          )})`
      ),
      '',
      `Total estimado: ${formatCurrencyBRL(forecastData.total_estimated_cost)}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Lista de compras copiada!');
    } catch {
      showToast('Não foi possível copiar automaticamente.');
    }
  };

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
      title={isMotoUnit ? 'Estoque — Peças e Insumos' : 'Estoque — Peças e Pneus'}
      showBottomNav={true}
    >
      <div className="space-y-4">
        {/* Campo de Busca em Destaque + Leitor de Código de Barras */}
        <div className="flex items-end gap-2">
          <div className="flex-1 min-w-0">
            <SearchInput
              label={isMotoUnit ? 'Buscar peça, moto, óleo ou código' : 'Buscar peça, pneu ou medida'}
              placeholder={isMotoUnit ? 'Ex.: CG 160, kit relação, pastilha, código' : 'Ex.: 175/70, Pirelli ou código'}
              value={searchQuery}
              onChange={setSearchQuery}
              onClear={() => setSearchQuery('')}
              inputTestId="inventory-search-input"
              clearTestId="inventory-search-clear"
            />
          </div>
          <button
            type="button"
            data-testid="inventory-barcode-scan-button"
            aria-label="Ler código de barras pela câmera"
            title="Ler código de barras pela câmera"
            onClick={() => setBarcodeScannerOpen(true)}
            className="min-h-[48px] min-w-[48px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface-card px-3 text-xs font-bold text-ink-primary hover:bg-surface-muted transition-tactile active:scale-[0.96] touch-manipulation"
          >
            <SystemIcon name="camera" className="h-4 w-4 text-brand-accent shrink-0" />
            <span className="hidden sm:inline">Ler Código</span>
          </button>
        </div>

        {/* Chips de Filtros Rápidos (gap-3) */}
        <div className={`grid gap-2.5 sm:gap-3 ${isMotoUnit ? 'grid-cols-2' : 'grid-cols-3'}`}>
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

          {!isMotoUnit && (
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
          )}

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

        {/* Ações Administrativas de Estoque (Somente OWNER/SUPER_ADMIN) */}
        {isOwner && (
          <div className="space-y-3 pt-1">
            <Button
              variant="primary"
              fullWidth
              data-testid="inventory-product-new-button"
              onClick={() => navigate('/estoque/produtos/novo')}
            >
              {isMotoUnit ? '+ CADASTRAR PEÇA / PRODUTO' : '+ CADASTRAR PRODUTO / PNEU'}
            </Button>

            <button
              type="button"
              data-testid="inventory-ai-forecast-button"
              onClick={handleOpenForecast}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-violet-300 dark:border-violet-500/40 bg-violet-50 dark:bg-violet-500/15 px-4 py-2.5 text-sm font-bold text-violet-900 dark:text-violet-200 hover:bg-violet-100 dark:hover:bg-violet-500/25 active:scale-[0.98] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              <SystemIcon name="sparkles" className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-300" />
              <span>Estimar Próxima Lista de Compras (IA)</span>
            </button>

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
                      {/* Topo do cartão: Foto (se houver), Categoria/Nome e Selo de Saldo */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          {p.photo_url && (
                            <img
                              src={p.photo_url}
                              alt={p.name}
                              loading="lazy"
                              data-testid={`inventory-card-photo-${p.id}`}
                              className="h-14 w-14 shrink-0 rounded-xl border border-border object-cover bg-surface-muted"
                            />
                          )}
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span aria-hidden="true" className="text-2xl">
                                {categoryDef?.icon || ''}
                              </span>
                              <span className="text-xs-safe font-bold uppercase tracking-wider text-ink-secondary truncate">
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

                            {p.compatible_motorcycles && p.compatible_motorcycles.length > 0 && (
                              <div
                                data-testid={`inventory-card-motos-${p.id}`}
                                className="flex flex-wrap gap-1 pt-0.5"
                              >
                                {p.compatible_motorcycles.slice(0, 3).map((m, idx) => (
                                  <span
                                    key={`${m.brand}-${m.model}-${idx}`}
                                    className="inline-flex items-center rounded-md border border-amber-300/60 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:text-amber-200"
                                  >
                                    {formatMotorcycleCompatibilityLabel(m)}
                                  </span>
                                ))}
                                {p.compatible_motorcycles.length > 3 && (
                                  <span className="inline-flex items-center rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary">
                                    +{p.compatible_motorcycles.length - 3} motos
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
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

      <BottomSheetModal
        isOpen={forecastOpen}
        onClose={() => setForecastOpen(false)}
        title="Próxima Lista de Compras (IA)"
        testId="ai-purchase-forecast-modal"
        className="max-h-[90vh] max-h-[90dvh]"
      >
        <div className="space-y-4">
          {forecastLoading ? (
            <div className="space-y-2.5" aria-busy="true">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : forecastError ? (
            <AlertBanner variant="danger" message={forecastError} />
          ) : forecastData ? (
            <>
              <div className="rounded-xl border border-violet-200 dark:border-violet-500/35 bg-violet-50/80 dark:bg-violet-500/15 p-3.5 text-xs text-violet-950 dark:text-violet-100 leading-relaxed">
                {forecastData.summary}
              </div>

              {forecastData.items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted/40 p-5 text-center text-xs text-ink-secondary">
                  Nenhum item urgente de reposição identificado no momento.
                </div>
              ) : (
                <div className="space-y-2 max-h-[45dvh] overflow-y-auto pr-0.5">
                  {forecastData.items.map((item, idx) => {
                    const urgBadge =
                      item.urgency === 'HIGH'
                        ? 'border-status-danger-border bg-status-danger-bg text-status-danger-text'
                        : item.urgency === 'MEDIUM'
                        ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200'
                        : 'border-blue-200 dark:border-blue-500/35 bg-blue-50 dark:bg-blue-500/15 text-blue-800 dark:text-blue-200';
                    const urgLabel =
                      item.urgency === 'HIGH'
                        ? 'Urgente'
                        : item.urgency === 'MEDIUM'
                        ? 'Média'
                        : 'Preventiva';
                    return (
                      <div
                        key={`${item.product_id || item.product_name}-${idx}`}
                        className="rounded-xl border border-border bg-surface-card p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-ink-primary leading-tight">
                            {item.product_name}
                          </span>
                          <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold ${urgBadge}`}>
                            {urgLabel}
                          </span>
                        </div>
                        <p className="text-xs text-ink-secondary">{item.reason}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs tabular-nums">
                          <span className="text-ink-secondary">
                            Atual: <strong className="text-ink-primary">{item.current_stock}</strong> · Mín:{' '}
                            <strong className="text-ink-primary">{item.min_stock}</strong>
                          </span>
                          <span className="font-bold text-ink-primary">
                            Comprar {item.suggested_qty} un · {formatCurrencyBRL(item.estimated_total_cost)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/70 px-3.5 py-2.5 text-sm">
                <span className="font-semibold text-ink-secondary">Total Estimado:</span>
                <span className="font-bold text-ink-primary tabular-nums">
                  {formatCurrencyBRL(forecastData.total_estimated_cost)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {forecastData.items.length > 0 && (
                  <Button
                    variant="primary"
                    size="default"
                    fullWidth
                    onClick={() => void handleCopyForecastList()}
                  >
                    Copiar Lista
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="default"
                  fullWidth
                  onClick={() => void loadPurchaseForecast()}
                >
                  Atualizar Estimativa
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </BottomSheetModal>
      <BarcodeScannerModal
        isOpen={barcodeScannerOpen}
        onClose={() => setBarcodeScannerOpen(false)}
        onDetected={(code) => {
          setSearchQuery(code);
          showToast(`Código lido: ${code}`);
        }}
        title="Escanear Código de Barras (Estoque)"
      />
    </AppShell>
  );
};
