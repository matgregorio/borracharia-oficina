import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type { ProductResponse } from '../../../api/schema';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import { AlertBanner, Button, Card, TextField } from '../../../design-system';
import { isAdminOrOwner, triggerHapticFeedback } from '../../../utils/format';
import { ADJUSTMENT_REASON_SUGGESTIONS } from '../types';

type AdjustmentMode = 'SUBTRACTION' | 'ADDITION' | 'EXACT_COUNT';

export const AdjustmentFormPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedProductId = searchParams.get('product_id') || '';

  const { user, showToast } = useAuth();
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [productId, setProductId] = useState(preselectedProductId);
  const [mode, setMode] = useState<AdjustmentMode>('SUBTRACTION');
  const [inputValue, setInputValue] = useState('1');
  const [reason, setReason] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user && !isAdminOrOwner(user.role)) return;
    let mounted = true;
    const loadProducts = async () => {
      if (!activeUnit) return;
      setIsLoading(true);
      try {
        const prodList = await apiClient.listInventoryProducts(activeUnit.id, {
          page_size: 100,
        });
        if (!mounted) return;
        setProducts(prodList.items);
        if (preselectedProductId) {
          setProductId(preselectedProductId);
        }
      } catch (err) {
        if (mounted) {
          setErrorMessage(
            err instanceof ApiError ? err.message : 'Não foi possível carregar os produtos.'
          );
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    void loadProducts();
    return () => {
      mounted = false;
    };
  }, [activeUnit, preselectedProductId, user]);

  // Somente OWNER/SUPER_ADMIN pode acessar (após todos os hooks)
  if (user && !isAdminOrOwner(user.role)) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  const selectedProduct = products.find((p) => p.id === productId);
  const currentStock = selectedProduct ? selectedProduct.stock_quantity : 0;
  const numValue = Math.max(0, parseInt(inputValue, 10) || 0);

  // Calcula novo saldo e delta
  let calculatedNewStock = currentStock;
  let calculatedDelta = 0;

  if (mode === 'SUBTRACTION') {
    calculatedDelta = -numValue;
    calculatedNewStock = currentStock - numValue;
  } else if (mode === 'ADDITION') {
    calculatedDelta = numValue;
    calculatedNewStock = currentStock + numValue;
  } else {
    // EXACT_COUNT
    calculatedNewStock = numValue;
    calculatedDelta = numValue - currentStock;
  }

  const isNegativeStock = calculatedNewStock < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    setErrorMessage(null);

    if (!productId) {
      setErrorMessage('Selecione o produto a ajustar.');
      return;
    }

    if (!reason.trim() || reason.trim().length < 3) {
      setErrorMessage('Informe o motivo do ajuste (mínimo de 3 letras).');
      return;
    }

    if (isNegativeStock) {
      setErrorMessage(
        `O ajuste resultaria em saldo negativo (${calculatedNewStock}). O estoque não pode ficar abaixo de zero.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'EXACT_COUNT') {
        await apiClient.createInventoryAdjustment(activeUnit.id, {
          product_id: productId,
          new_quantity: calculatedNewStock,
          reason: reason.trim(),
        });
      } else {
        await apiClient.createInventoryAdjustment(activeUnit.id, {
          product_id: productId,
          quantity_delta: calculatedDelta,
          reason: reason.trim(),
        });
      }

      triggerHapticFeedback(40);
      showToast('✓ Estoque ajustado com sucesso!');
      navigate(`/estoque/produtos/${productId}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Não foi possível registrar o ajuste. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Ajustar Estoque"
      backTo={productId ? `/estoque/produtos/${productId}` : '/estoque'}
      showBottomNav={false}
      bottomAction={
        <Button
          type="submit"
          form="adjustment-form"
          variant="primary"
          fullWidth
          disabled={isNegativeStock}
          isLoading={isSubmitting}
          loadingText="Salvando ajuste..."
          data-testid="adjustment-form-submit-button"
        >
          Salvar Ajuste de Estoque
        </Button>
      }
    >
      <form id="adjustment-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div data-testid="adjustment-form-error-banner">
            <AlertBanner
              variant="danger"
              message={errorMessage}
              onClose={() => setErrorMessage(null)}
            />
          </div>
        )}

        {/* Escolha do Produto */}
        <div className="space-y-1.5">
          <label
            htmlFor="adjustment-form-product-select"
            className="block text-lg font-semibold text-ink-primary"
          >
            Qual item você quer ajustar? *
          </label>
          <select
            id="adjustment-form-product-select"
            data-testid="adjustment-form-product-select"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            disabled={isLoading || isSubmitting}
            className="min-h-[56px] w-full rounded-xl border border-border bg-surface-card px-4 py-3 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
          >
            <option value="">Selecione um produto...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.is_tire && p.tire_measure ? `Pneu ${p.tire_measure} - ` : ''}
                {p.name} (Saldo atual: {p.stock_quantity})
              </option>
            ))}
          </select>
        </div>

        {/* Modo de Ajuste */}
        <div className="space-y-2">
          <span
            id="adjustment-mode-label"
            className="block text-base font-semibold text-ink-primary"
          >
            Qual tipo de acerto você vai fazer? *
          </span>
          <div role="group" aria-labelledby="adjustment-mode-label" className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={mode === 'SUBTRACTION'}
                data-testid="adjustment-mode-subtraction"
                onClick={() => setMode('SUBTRACTION')}
                className={`min-h-[56px] rounded-xl border p-3 text-base font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                  mode === 'SUBTRACTION'
                    ? 'border-status-danger-border bg-status-danger-solid text-white'
                    : 'border-border-strong bg-surface-card text-ink-primary'
                }`}
              >
                - Saída / Perda {mode === 'SUBTRACTION' ? '✓' : ''}
              </button>

              <button
                type="button"
                aria-pressed={mode === 'ADDITION'}
                data-testid="adjustment-mode-addition"
                onClick={() => setMode('ADDITION')}
                className={`min-h-[56px] rounded-xl border p-3 text-base font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                  mode === 'ADDITION'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-border-strong bg-surface-card text-ink-primary'
                }`}
              >
                + Sobra / Entrada {mode === 'ADDITION' ? '✓' : ''}
              </button>
            </div>

            <button
              type="button"
              aria-pressed={mode === 'EXACT_COUNT'}
              data-testid="adjustment-mode-exact-count"
              onClick={() => {
                setMode('EXACT_COUNT');
                setInputValue(String(currentStock));
              }}
              className={`w-full min-h-[48px] rounded-xl border p-2.5 text-base font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                mode === 'EXACT_COUNT'
                  ? 'border-brand-primary dark:border-brand-accent bg-brand-primary dark:bg-brand-accent text-white'
                  : 'border-border-strong bg-surface-card text-ink-primary'
              }`}
            >
              Definir Contagem Exata {mode === 'EXACT_COUNT' ? '✓' : ''}
            </button>
          </div>
        </div>

        {/* Quantidade a Alterar */}
        <Card className="p-4 space-y-3">
          <TextField
            label={
              mode === 'EXACT_COUNT'
                ? 'Quantidade total contada na oficina *'
                : mode === 'SUBTRACTION'
                ? 'Quantas unidades saíram / foram perdidas? *'
                : 'Quantas unidades sobraram / entraram? *'
            }
            placeholder="Ex.: 1"
            inputMode="numeric"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value.replace(/\D/g, ''))}
            data-testid="adjustment-form-quantity-input"
          />

          {/* Prévia do Novo Saldo Resultante */}
          <div
            data-testid="adjustment-form-new-balance-preview"
            className={`rounded-xl border p-3.5 space-y-1 ${
              isNegativeStock
                ? 'border-status-danger-border bg-status-danger-bg text-status-danger-text'
                : 'border-border-strong bg-surface-muted text-ink-primary'
            }`}
          >
            <div className="flex items-center justify-between text-base tabular-nums">
              <span>Saldo anterior:</span>
              <span className="font-bold">{currentStock} un</span>
            </div>

            <div className="flex items-center justify-between text-base tabular-nums">
              <span>Variação:</span>
              <span className={`font-bold ${calculatedDelta >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                {calculatedDelta >= 0 ? `+${calculatedDelta}` : calculatedDelta} un
              </span>
            </div>

            <div className="border-t border-border-strong pt-1 flex items-center justify-between text-lg font-bold tabular-nums">
              <span>Novo saldo resultante:</span>
              <span className={isNegativeStock ? 'text-red-700 dark:text-red-400' : 'text-ink-primary'}>
                {calculatedNewStock} un
              </span>
            </div>

            {isNegativeStock && (
              <p role="alert" className="text-xs-safe font-bold text-status-danger-text pt-1">
                Erro: o saldo não pode ficar negativo. Ajuste a quantidade.
              </p>
            )}
          </div>
        </Card>

        {/* Motivo Obrigatório do Ajuste */}
        <Card className="p-4 space-y-3">
          <div className="space-y-1">
            <span className="block text-base font-semibold text-ink-primary">
              Motivos rápidos:
            </span>
            <div className="flex flex-wrap gap-2">
              {ADJUSTMENT_REASON_SUGGESTIONS.map((s) => {
                const isSelected = reason === s.label;
                return (
                  <button
                    key={s.slug}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`adjustment-reason-chip-${s.slug}`}
                    onClick={() => setReason(s.label)}
                    className={`min-h-[48px] rounded-xl border px-3 py-1.5 text-xs-safe font-bold transition-tactile active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation ${
                      isSelected
                        ? 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                        : 'border-border-strong bg-surface-card text-ink-primary'
                    }`}
                  >
                    {s.label} {isSelected ? '✓' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <TextField
            label="Motivo do ajuste *"
            placeholder="Ex.: Pneu avariado na montagem ou contagem física"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            data-testid="adjustment-form-reason-input"
            helperText="Obrigatório registrar a justificativa para a auditoria."
          />
        </Card>
      </form>
    </AppShell>
  );
};
