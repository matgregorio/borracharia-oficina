import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type { ProductResponse, SupplierResponse } from '../../../api/schema';
import { useAuth } from '../../../core/auth/AuthContext';
import { AppShell, ForbiddenScreen } from '../../../core/layout/AppShell';
import { useUnit } from '../../../core/units/UnitContext';
import {
  AlertBanner,
  Button,
  Card,
  MoneyInput,
  TextField,
} from '../../../design-system';
import {
  formatCurrencyBRL,
  isAdminOrOwner,
  parseCurrencyBRLToNumber,
  toApiDecimalString,
  triggerHapticFeedback,
} from '../../../utils/format';
import { PURCHASE_QUICK_QUANTITIES } from '../types';

export const PurchaseFormPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedProductId = searchParams.get('product_id') || '';

  const { user, showToast } = useAuth();
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);

  const [productId, setProductId] = useState(preselectedProductId);
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState('0,00');
  const [updateProductCost, setUpdateProductCost] = useState(true);
  const [supplierId, setSupplierId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user && !isAdminOrOwner(user.role)) return;
    let mounted = true;
    const loadDependencies = async () => {
      if (!activeUnit) return;
      setIsLoading(true);
      try {
        const [prodList, supList] = await Promise.all([
          apiClient.listInventoryProducts(activeUnit.id, { page_size: 100 }),
          apiClient.listInventorySuppliers(activeUnit.id, { include_inactive: false }).catch(() => []),
        ]);

        if (!mounted) return;
        setProducts(prodList.items);
        setSuppliers(supList);

        // Se tem preselectedProductId, pré-preenche fornecedor e custo se disponíveis
        if (preselectedProductId) {
          const selected = prodList.items.find((p) => p.id === preselectedProductId);
          if (selected) {
            setProductId(selected.id);
            if ('cost_price' in selected && selected.cost_price) {
              setUnitCost(selected.cost_price.replace('.', ','));
            }
            if (selected.supplier_id) {
              setSupplierId(selected.supplier_id);
            }
          }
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

    void loadDependencies();
    return () => {
      mounted = false;
    };
  }, [activeUnit, preselectedProductId, user]);

  // Somente OWNER/SUPER_ADMIN pode acessar (após todos os hooks)
  if (user && !isAdminOrOwner(user.role)) {
    return <ForbiddenScreen reason="owner_only" />;
  }

  const handleProductChange = (idVal: string) => {
    setProductId(idVal);
    const found = products.find((p) => p.id === idVal);
    if (found) {
      if ('cost_price' in found && found.cost_price) {
        setUnitCost(found.cost_price.replace('.', ','));
      }
      if (found.supplier_id) {
        setSupplierId(found.supplier_id);
      }
    }
  };

  const handleQuickQty = (add: number) => {
    const current = Math.max(0, parseInt(quantity, 10) || 0);
    setQuantity(String(current + add));
  };

  const parsedQty = Math.max(0, parseInt(quantity, 10) || 0);
  const parsedCost = parseCurrencyBRLToNumber(unitCost);
  const totalCostNumber = parsedQty * parsedCost;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    setErrorMessage(null);

    if (!productId) {
      setErrorMessage('Selecione o produto ou pneu que entrou.');
      return;
    }

    if (parsedQty <= 0) {
      setErrorMessage('A quantidade comprada deve ser de no mínimo 1.');
      return;
    }

    if (parsedCost <= 0) {
      setErrorMessage('Informe o custo unitário pago pelo item.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiClient.createInventoryPurchase(activeUnit.id, {
        product_id: productId,
        quantity: parsedQty,
        unit_cost: toApiDecimalString(unitCost),
        update_product_cost: updateProductCost,
        supplier_id: supplierId || null,
        invoice_number: invoiceNumber.trim() || null,
        notes: notes.trim() || null,
      });

      triggerHapticFeedback(40);
      showToast(`✓ Entrada de ${parsedQty} un registrada com sucesso!`);
      navigate(`/estoque/produtos/${productId}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Não foi possível registrar a entrada. Tente novamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Entrada de Compra"
      backTo={productId ? `/estoque/produtos/${productId}` : '/estoque'}
      showBottomNav={false}
      bottomAction={
        <Button
          type="submit"
          form="purchase-form"
          variant="primary"
          fullWidth
          isLoading={isSubmitting}
          loadingText="Registrando entrada..."
          data-testid="purchase-form-submit-button"
        >
          Confirmar Entrada de Compra
        </Button>
      }
    >
      <form id="purchase-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div data-testid="purchase-form-error-banner">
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
            htmlFor="purchase-form-product-select"
            className="block text-lg font-semibold text-ink-primary"
          >
            Qual produto / pneu chegou? *
          </label>
          <select
            id="purchase-form-product-select"
            data-testid="purchase-form-product-select"
            value={productId}
            onChange={(e) => handleProductChange(e.target.value)}
            disabled={isLoading || isSubmitting}
            className="min-h-[56px] w-full rounded-xl border border-border bg-surface-card px-4 py-3 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
          >
            <option value="">Selecione um produto cadastrado...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.is_tire && p.tire_measure ? `Pneu ${p.tire_measure} - ` : ''}
                {p.name} (Saldo atual: {p.stock_quantity})
              </option>
            ))}
          </select>
        </div>

        {/* Quantidade que Chegou e Chips de Adição Rápida */}
        <Card className="p-4 space-y-3">
          <TextField
            label="Quantidade comprada *"
            placeholder="Ex.: 10"
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ''))}
            data-testid="purchase-form-quantity-input"
          />

          <div className="space-y-1">
            <span className="block text-xs-safe font-bold text-ink-secondary">
              Adicionar rápido:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PURCHASE_QUICK_QUANTITIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  data-testid={`purchase-qty-chip-${q}`}
                  onClick={() => handleQuickQty(q)}
                  className="min-h-[48px] rounded-xl border border-border-strong bg-surface-card text-base font-bold text-ink-primary transition-tactile active:bg-surface-muted active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent touch-manipulation"
                >
                  +{q}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Custo Unitário e Total da Compra */}
        <Card className="p-4 space-y-3">
          <MoneyInput
            label="Custo Unitário Pago (R$) *"
            value={unitCost}
            onChange={setUnitCost}
            data-testid="purchase-form-unit-cost-input"
          />

          {/* Resumo do Total da Compra */}
          <div
            data-testid="purchase-form-total-cost-preview"
            className="rounded-xl border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 p-3 flex items-center justify-between"
          >
            <div>
              <span className="block text-xs-safe font-bold text-emerald-800 dark:text-emerald-300 uppercase">
                Total da Compra ({parsedQty} un)
              </span>
              <span className="text-2xl font-bold text-emerald-900 dark:text-emerald-100 tabular-nums">
                {formatCurrencyBRL(totalCostNumber)}
              </span>
            </div>
          </div>

          {/* Opção para atualizar preço de custo no cadastro */}
          <label className="flex min-h-[48px] items-center gap-3 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={updateProductCost}
              onChange={(e) => setUpdateProductCost(e.target.checked)}
              data-testid="purchase-form-update-cost-toggle"
              className="h-6 w-6 shrink-0 rounded-lg border border-border-strong text-brand-primary focus:ring-brand-primary"
            />
            <span className="text-base font-semibold text-ink-primary">
              Atualizar o preço de custo no cadastro deste produto
            </span>
          </label>
        </Card>

        {/* Fornecedor e Documento */}
        <Card className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="purchase-form-supplier-select"
                className="block text-lg font-semibold text-ink-primary"
              >
                Fornecedor / Distribuidor (opcional)
              </label>
              <select
                id="purchase-form-supplier-select"
                data-testid="purchase-form-supplier-select"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="min-h-[56px] w-full rounded-xl border border-border bg-surface-card px-4 py-3 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              >
                <option value="">Não informado</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <TextField
              label="Número da Nota / Recibo"
              optionalLabel="opcional"
              placeholder="Ex.: NF 123456"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              data-testid="purchase-form-invoice-input"
            />
          </div>

          <TextField
            label="Observações da Compra"
            optionalLabel="opcional"
            placeholder="Ex.: Pneus comprados com desconto à vista"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            data-testid="purchase-form-notes-input"
          />
        </Card>
      </form>
    </AppShell>
  );
};
