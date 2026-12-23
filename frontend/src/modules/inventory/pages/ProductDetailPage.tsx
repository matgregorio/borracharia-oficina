import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type {
  ProductOwnerResponse,
  ProductPriceHistoryResponse,
  ProductResponse,
  StockMovementResponse,
} from '../../../api/schema';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import { AlertBanner, Button, Card, SkeletonCard } from '../../../design-system';
import {
  formatCurrencyBRL,
  formatDateBR,
  isAdminOrOwner,
} from '../../../utils/format';
import {
  CATEGORY_DEFINITIONS,
  STOCK_MOVEMENT_TYPE_LABELS,
  TIRE_CONDITION_DEFINITIONS,
} from '../types';
import { formatMotorcycleCompatibilityLabel } from '../components/MotorcycleCompatibilitySelector';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { activeUnit, enabledModuleCodes } = useUnit();
  const navigate = useNavigate();
  const isOwner = isAdminOrOwner(user?.role);
  const isFiscalEnabled = enabledModuleCodes.has('fiscal');

  const [product, setProduct] = useState<ProductResponse | null>(null);
  const [movements, setMovements] = useState<StockMovementResponse[]>([]);
  const [priceHistory, setPriceHistory] = useState<ProductPriceHistoryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadProduct = useCallback(async () => {
    if (!activeUnit || !id) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [prodRes, movRes, histRes] = await Promise.all([
        apiClient.getInventoryProduct(activeUnit.id, id),
        apiClient.listInventoryMovements(activeUnit.id, {
          product_id: id,
          page: 1,
          page_size: 5,
        }).catch(() => null),
        isOwner
          ? apiClient.listProductPriceHistory(activeUnit.id, id).catch(() => [])
          : Promise.resolve([]),
      ]);

      setProduct(prodRes);
      if (movRes) {
        setMovements(movRes.items);
      }
      setPriceHistory(Array.isArray(histRes) ? histRes : []);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar o produto.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeUnit, id, isOwner]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  if (isLoading) {
    return (
      <AppShell title="Detalhes do Produto" backTo="/estoque" showBottomNav={false}>
        <div className="space-y-4" aria-busy="true">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </AppShell>
    );
  }

  if (!product || errorMessage) {
    return (
      <AppShell title="Detalhes do Produto" backTo="/estoque" showBottomNav={false}>
        <div className="space-y-4">
          <AlertBanner
            variant="danger"
            message={errorMessage || 'Produto não encontrado nesta unidade.'}
          />
          <Button variant="primary" fullWidth onClick={() => navigate('/estoque')}>
            Voltar para o Estoque
          </Button>
        </div>
      </AppShell>
    );
  }

  const isMotoUnit = activeUnit?.slug === 'mecanica_motos';
  const isTire = product.is_tire && !isMotoUnit;
  const ownerProduct = isOwner ? (product as ProductOwnerResponse) : null;
  const categoryDef = CATEGORY_DEFINITIONS[product.category];

  return (
    <AppShell
      title={isTire && product.tire_measure ? `Pneu ${product.tire_measure}` : product.name}
      backTo="/estoque"
      showBottomNav={false}
      bottomAction={
        isOwner ? (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              size="default"
              data-testid="product-detail-adjust-button"
              onClick={() => navigate(`/estoque/ajustes/novo?product_id=${product.id}`)}
            >
              Ajustar
            </Button>
            <Button
              variant="primary"
              size="default"
              data-testid="product-detail-purchase-button"
              onClick={() => navigate(`/estoque/compras/nova?product_id=${product.id}`)}
            >
              Dar Entrada
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {/* Cartão de Identificação Principal */}
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="text-xs-safe font-bold uppercase tracking-wider text-ink-secondary">
                {categoryDef?.icon || ''} {categoryDef?.label || product.category}
                {product.sku ? ` • SKU: ${product.sku}` : ''}
              </span>
              <h1
                data-testid="product-detail-name"
                className="text-2xl font-bold text-ink-primary leading-tight mt-0.5"
              >
                {product.name}
              </h1>
            </div>

            {isOwner && (
              <Button
                variant="secondary"
                size="default"
                data-testid="product-detail-edit-button"
                onClick={() => navigate(`/estoque/produtos/${product.id}/editar`)}
              >
                Editar
              </Button>
            )}
          </div>

          {/* Foto do Produto */}
          {product.photo_url && (
            <div className="overflow-hidden rounded-xl border border-border bg-surface-muted">
              <img
                src={product.photo_url}
                alt={product.name}
                data-testid="product-detail-photo"
                className="max-h-64 w-full object-contain bg-surface-bg"
              />
            </div>
          )}

          {/* Motos Compatíveis (Base FIPE) */}
          {product.compatible_motorcycles && product.compatible_motorcycles.length > 0 && (
            <div
              data-testid="product-detail-compatible-motorcycles"
              className="rounded-xl border border-amber-300/70 dark:border-amber-500/35 bg-amber-50/50 dark:bg-amber-500/10 p-3 space-y-2"
            >
              <span className="block text-xs-safe font-bold uppercase text-amber-900 dark:text-amber-200">
                Motos Compatíveis ({product.compatible_motorcycles.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {product.compatible_motorcycles.map((m, idx) => (
                  <span
                    key={`${m.brand}-${m.model}-${idx}`}
                    className="inline-flex items-center rounded-lg border border-amber-300 dark:border-amber-500/40 bg-surface-card px-2.5 py-1 text-xs font-semibold text-ink-primary"
                  >
                    {formatMotorcycleCompatibilityLabel(m)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Especificação de Pneu */}
          {isTire && (
            <div className="rounded-xl border border-border-strong bg-surface-bg p-3 space-y-1.5">
              <span className="text-xs-safe font-bold uppercase text-ink-secondary">
                Dados Técnicos do Pneu
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid="product-detail-tire-measure"
                  className="text-xl font-bold text-ink-primary"
                >
                  {product.tire_measure || 'Medida não informada'}
                </span>

                {product.tire_condition && (
                  <span
                    data-testid="product-detail-tire-condition"
                    className={`px-2.5 py-0.5 rounded-lg border text-xs-safe font-bold ${
                      TIRE_CONDITION_DEFINITIONS[product.tire_condition]?.badgeClass ||
                      'bg-surface-muted text-ink-secondary border-border'
                    }`}
                  >
                    {TIRE_CONDITION_DEFINITIONS[product.tire_condition]?.label ||
                      product.tire_condition}
                  </span>
                )}
              </div>
              <p className="text-base text-ink-secondary">
                {product.tire_brand ? `Marca: ${product.tire_brand}` : ''}
                {product.tire_model ? ` • Modelo: ${product.tire_model}` : ''}
              </p>
            </div>
          )}

          {/* Saldo e Localização */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-xl border border-border bg-surface-bg p-3">
              <span className="block text-xs-safe font-bold text-ink-secondary uppercase">
                Saldo Atual
              </span>
              <span
                data-testid="product-detail-stock-quantity"
                className={`text-2xl font-bold tabular-nums ${
                  product.stock_quantity <= 0
                    ? 'text-status-danger-text'
                    : product.is_low_stock
                    ? 'text-amber-800 dark:text-amber-300'
                    : 'text-ink-primary'
                }`}
              >
                {product.stock_quantity} {(product.unit_measure || 'un').toLowerCase()}
              </span>
              {product.stock_quantity <= 0 && (
                <span className="block mt-1 px-2 py-0.5 rounded text-xs-safe font-bold bg-status-danger-bg text-status-danger-text border border-status-danger-border text-center">
                  × ESGOTADO
                </span>
              )}
              {product.is_low_stock && product.stock_quantity > 0 && (
                <span className="block mt-1 px-2 py-0.5 rounded text-xs-safe font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-500/40 text-center">
                  ESTOQUE BAIXO
                </span>
              )}
              <span
                data-testid="product-detail-min-stock"
                className="block text-xs-safe text-ink-secondary font-medium pt-1"
              >
                Mínimo de alerta: {product.min_stock_quantity}
              </span>
            </div>

            <div className="rounded-xl border border-border bg-surface-bg p-3">
              <span className="block text-xs-safe font-bold text-ink-secondary uppercase">
                Localização
              </span>
              <span
                data-testid="product-detail-location"
                className="text-lg font-bold text-ink-primary"
              >
                {product.location || 'Não cadastrada'}
              </span>
              <span className="block text-xs-safe text-ink-secondary">
                Prateleira / Gaveta
              </span>
            </div>
          </div>

          {/* Preço de Venda */}
          <div className="rounded-xl border border-brand-primary/40 dark:border-brand-accent/50 bg-brand-light dark:bg-brand-accent/15 p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-base font-bold text-brand-primary dark:text-blue-200 uppercase">
              Preço de Venda
            </span>
            <span
              data-testid="product-detail-sale-price"
              className="text-2xl font-bold text-brand-primary dark:text-blue-100 tabular-nums"
            >
              {formatCurrencyBRL(product.sale_price)}
            </span>
          </div>

          {/* BLOCO FINANCEIRO — EXCLUSIVO PARA OWNER */}
          {isOwner && ownerProduct?.cost_price && (
            <div
              data-testid="product-detail-financial-block"
              className="rounded-xl border border-border-strong bg-surface-muted p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs-safe font-bold uppercase text-ink-secondary">
                  Painel de Lucratividade (Dono)
                </span>
                <span className="text-xs-safe font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums">
                  {ownerProduct.margin_percent}% Margem
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-base">
                <div>
                  <span className="block text-xs-safe text-ink-secondary font-medium">
                    Preço de Custo (Pago)
                  </span>
                  <span
                    data-testid="product-detail-cost-price"
                    className="text-lg font-bold text-ink-primary tabular-nums"
                  >
                    {formatCurrencyBRL(ownerProduct.cost_price)}
                  </span>
                </div>

                <div>
                  <span className="block text-xs-safe text-ink-secondary font-medium">
                    Lucro Bruto em R$
                  </span>
                  <span
                    data-testid="product-detail-margin-amount"
                    className="text-lg font-bold text-emerald-800 dark:text-emerald-300 tabular-nums"
                  >
                    {formatCurrencyBRL(ownerProduct.margin_amount)}
                  </span>
                </div>
              </div>

              <div className="border-t border-border-strong pt-1 text-xs-safe text-ink-secondary">
                Margem calculada:{' '}
                <span
                  data-testid="product-detail-margin-percent"
                  className="font-bold text-ink-primary"
                >
                  {ownerProduct.margin_percent}%
                </span>{' '}
                sobre o valor de venda.
              </div>
            </div>
          )}

          {/* HISTÓRICO DE PREÇOS DE CUSTO E VENDA (OWNER / SUPER_ADMIN) */}
          {isOwner && (
            <div
              data-testid="product-price-history-card"
              className="rounded-xl border border-border bg-surface-bg p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs-safe font-bold uppercase text-ink-secondary">
                  Histórico de Preços (Custo e Venda)
                </span>
                <span className="font-mono text-[11px] font-semibold text-ink-secondary tabular-nums">
                  {priceHistory.length} registro(s)
                </span>
              </div>

              {priceHistory.length === 0 ? (
                <p className="text-xs text-ink-secondary">
                  Nenhuma alteração de preço registrada ainda.
                </p>
              ) : (
                <div className="space-y-2">
                  {priceHistory.slice(0, 10).map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-border bg-surface-card p-2.5 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink-primary">
                          {entry.reason || 'Atualização de preço'}
                        </span>
                        <span className="font-mono text-[11px] text-ink-secondary tabular-nums">
                          {formatDateBR(entry.created_at)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 tabular-nums">
                        <div>
                          <span className="block text-[11px] text-ink-secondary">Custo</span>
                          <span className="font-bold text-ink-primary">
                            {entry.previous_cost_price !== null
                              ? `${formatCurrencyBRL(entry.previous_cost_price)} → `
                              : ''}
                            {formatCurrencyBRL(entry.new_cost_price)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-ink-secondary">Venda</span>
                          <span className="font-bold text-emerald-700 dark:text-emerald-300">
                            {entry.previous_sale_price !== null
                              ? `${formatCurrencyBRL(entry.previous_sale_price)} → `
                              : ''}
                            {formatCurrencyBRL(entry.new_sale_price)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* DADOS FISCAIS — VISÍVEL SOMENTE QUANDO O MÓDULO FISCAL ESTIVER LIGADO */}
          {isFiscalEnabled && (
            <div
              data-testid="product-detail-fiscal-section"
              className="rounded-xl border border-border bg-surface-bg p-3.5 space-y-2"
            >
              <span className="block text-xs-safe font-bold uppercase text-ink-secondary">
                Dados Fiscais (Nota Fiscal)
              </span>

              <div className="grid grid-cols-2 gap-3 text-base">
                <div>
                  <span className="block text-xs-safe text-ink-secondary font-medium">
                    NCM
                  </span>
                  <span
                    data-testid="product-detail-ncm"
                    className="text-base font-bold text-ink-primary break-all"
                  >
                    {product.ncm || 'Não informado'}
                  </span>
                </div>

                <div>
                  <span className="block text-xs-safe text-ink-secondary font-medium">
                    CFOP
                  </span>
                  <span
                    data-testid="product-detail-cfop"
                    className="text-base font-bold text-ink-primary break-all"
                  >
                    {product.cfop || 'Não informado'}
                  </span>
                </div>

                <div>
                  <span className="block text-xs-safe text-ink-secondary font-medium">
                    CEST
                  </span>
                  <span
                    data-testid="product-detail-cest"
                    className="text-base font-bold text-ink-primary break-all"
                  >
                    {product.cest || 'Não informado'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Histórico de Movimentações Recentes */}
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-ink-primary">
              Últimas Movimentações
            </h2>
            <Button
              variant="secondary"
              size="default"
              data-testid="product-detail-history-button"
              onClick={() =>
                navigate(`/estoque/movimentacoes?product_id=${product.id}`)
              }
            >
              Ver Todas
            </Button>
          </div>

          <div
            data-testid="product-detail-movements-list"
            className="space-y-2 divide-y divide-border"
          >
            {movements.length === 0 ? (
              <p className="text-base text-ink-secondary py-2">
                Nenhuma movimentação registrada para este item ainda.
              </p>
            ) : (
              movements.map((m) => {
                const typeDef = STOCK_MOVEMENT_TYPE_LABELS[m.movement_type];
                const isPositive = m.quantity_delta > 0;

                return (
                  <div key={m.id} className="pt-2 flex flex-wrap items-center justify-between gap-2 text-base">
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-ink-primary">
                        <span>{typeDef?.icon || ''}</span>
                        <span>{typeDef?.label || m.movement_type}</span>
                      </div>
                      <p className="text-xs-safe text-ink-secondary">
                        {formatDateBR(m.created_at)} • {m.reason}
                      </p>
                    </div>

                    <div className="text-right">
                      <span
                        className={`text-lg font-bold tabular-nums ${
                          isPositive ? 'text-emerald-700 dark:text-emerald-400' : 'text-status-danger-text'
                        }`}
                      >
                        {isPositive ? `+${m.quantity_delta}` : m.quantity_delta}
                      </span>
                      <span className="block text-xs-safe text-ink-secondary font-medium">
                        Novo saldo: {m.new_quantity}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </AppShell>
  );
};
