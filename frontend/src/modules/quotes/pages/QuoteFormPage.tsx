import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../../../api/client';
import type {
  ClientResponse,
  ProductResponse,
  VehicleResponse,
  WorkOrderItemType,
} from '../../../api/schema';
import {
  useAiFormFill,
  type AiFormFillValues,
} from '../../../core/ai/AiFormFillContext';
import { AppShell } from '../../../core/layout/AppShell';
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
  normalizeLicensePlate,
  parseCurrencyBRLToNumber,
  triggerHapticFeedback,
} from '../../../utils/format';

interface QuoteDraftItem {
  id: string;
  item_type: WorkOrderItemType;
  product_id?: string;
  name: string;
  quantity: number;
  unit_price: string;
}

export const QuoteFormPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();

  const [clients, setClients] = useState<ClientResponse[]>([]);
  const [vehicles, setVehicles] = useState<VehicleResponse[]>([]);
  const [inventoryProducts, setInventoryProducts] = useState<ProductResponse[]>([]);

  const [clientId, setClientId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [description, setDescription] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [discount, setDiscount] = useState('');

  // Itens do orçamento
  const [items, setItems] = useState<QuoteDraftItem[]>([]);

  // Input de item atual
  const [currType, setCurrType] = useState<WorkOrderItemType>('SERVICE');
  const [currName, setCurrName] = useState('');
  const [currProdId, setCurrProdId] = useState('');
  const [currQty, setCurrQty] = useState('1');
  const [currPrice, setCurrPrice] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadData = async () => {
      try {
        const [cRes, vRes] = await Promise.all([
          apiClient.listClients({ page: 1, page_size: 100 }),
          apiClient.listVehicles({ page: 1, page_size: 100 }),
        ]);
        if (!mounted) return;
        setClients(cRes.items || []);
        setVehicles(vRes.items || []);
      } catch {
        // Fallback
      }
    };
    void loadData();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!activeUnit) return;
    void apiClient.listInventoryProducts(activeUnit.id, { page_size: 100 }).then((res) => {
      setInventoryProducts(res?.items || []);
    }).catch(() => null);
  }, [activeUnit]);

  const clientVehicles = clientId
    ? vehicles.filter((v) => v.client_id === clientId)
    : vehicles;

  const handleVehicleChange = (vId: string) => {
    setVehicleId(vId);
    const found = vehicles.find((v) => v.id === vId);
    if (found && (!clientId || clientId !== found.client_id)) {
      setClientId(found.client_id);
    }
  };

  const handleProductSelect = (selectedId: string) => {
    setCurrProdId(selectedId);
    const found = inventoryProducts.find((p) => p.id === selectedId);
    if (found) {
      setCurrName(found.is_tire && found.tire_measure ? `Pneu ${found.tire_measure} ${found.name}` : found.name);
      setCurrPrice(formatCurrencyBRL(found.sale_price).replace('R$', '').trim());
    }
  };

  const handleAddItem = () => {
    if (currType === 'PRODUCT' && !currProdId) {
      setErrorMessage('Selecione uma peça ou pneu do estoque.');
      return;
    }
    if (!currName.trim()) {
      setErrorMessage('Informe a descrição do serviço ou peça.');
      return;
    }
    const q = parseInt(currQty, 10);
    if (isNaN(q) || q <= 0) {
      setErrorMessage('A quantidade deve ser de no mínimo 1.');
      return;
    }
    const p = parseCurrencyBRLToNumber(currPrice);
    if (isNaN(p) || p < 0) {
      setErrorMessage('Informe um preço unitário válido.');
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        item_type: currType,
        product_id: currType === 'PRODUCT' ? currProdId : undefined,
        name: currName.trim(),
        quantity: q,
        unit_price: p.toFixed(2),
      },
    ]);

    setCurrName('');
    setCurrProdId('');
    setCurrQty('1');
    setCurrPrice('');
    setErrorMessage(null);
    triggerHapticFeedback(40);
  };

  const handleRemoveItem = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    triggerHapticFeedback(40);
  };

  const handleAiFormFill = useCallback(
    (values: AiFormFillValues): number => {
      let filledCount = 0;

      const rawPlate = values.license_plate;
      let matchedVehicle = false;
      if (rawPlate !== null && rawPlate !== undefined && String(rawPlate).trim() !== '') {
        const normalizedPlate = normalizeLicensePlate(String(rawPlate));
        if (normalizedPlate) {
          const foundVehicle =
            vehicles.find(
              (v) => normalizeLicensePlate(v.license_plate) === normalizedPlate
            ) ||
            vehicles.find((v) =>
              normalizeLicensePlate(v.license_plate).includes(normalizedPlate)
            );
          if (foundVehicle) {
            setVehicleId(foundVehicle.id);
            setClientId(foundVehicle.client_id);
            matchedVehicle = true;
            filledCount += 1;
          }
        }
      }

      if (!matchedVehicle) {
        const rawClientName = values.client_name;
        if (
          rawClientName !== null &&
          rawClientName !== undefined &&
          String(rawClientName).trim() !== ''
        ) {
          const needle = String(rawClientName).trim().toLowerCase();
          const foundClient = clients.find(
            (c) =>
              c.full_name.toLowerCase().includes(needle) ||
              (c.nickname && c.nickname.toLowerCase().includes(needle))
          );
          if (foundClient) {
            setClientId(foundClient.id);
            filledCount += 1;
          }
        }
      }

      const rawDesc = values.description;
      const descStr =
        rawDesc !== null && rawDesc !== undefined ? String(rawDesc).trim() : '';
      const rawNotes = values.notes;
      const notesStr =
        rawNotes !== null && rawNotes !== undefined ? String(rawNotes).trim() : '';

      if (descStr && notesStr) {
        setDescription(`${descStr} — Obs.: ${notesStr}`);
        filledCount += 2;
      } else if (descStr) {
        setDescription(descStr);
        filledCount += 1;
      } else if (notesStr) {
        setDescription((prev) =>
          prev.trim() ? `${prev.trim()} — Obs.: ${notesStr}` : notesStr
        );
        filledCount += 1;
      }

      const rawValidUntil = values.valid_until;
      if (
        rawValidUntil !== null &&
        rawValidUntil !== undefined &&
        String(rawValidUntil).trim() !== ''
      ) {
        const dateStr = String(rawValidUntil).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          setValidUntil(dateStr);
          filledCount += 1;
        }
      }

      const rawDiscount = values.discount;
      if (
        rawDiscount !== null &&
        rawDiscount !== undefined &&
        String(rawDiscount).trim() !== ''
      ) {
        const cleaned = String(rawDiscount).replace(/R\$/gi, '').trim();
        const num =
          typeof rawDiscount === 'number'
            ? rawDiscount
            : parseCurrencyBRLToNumber(cleaned);
        if (
          Number.isFinite(num) &&
          num >= 0 &&
          (num > 0 || /^0([.,]0+)?$/.test(cleaned))
        ) {
          setDiscount(num.toFixed(2).replace('.', ','));
          filledCount += 1;
        }
      }

      return filledCount;
    },
    [clients, vehicles]
  );

  useAiFormFill('quote_new', handleAiFormFill);

  const subtotal = items.reduce(
    (acc, it) => acc + it.quantity * parseFloat(it.unit_price),
    0
  );
  const discountVal = parseCurrencyBRLToNumber(discount) || 0;
  const total = Math.max(0, subtotal - discountVal);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;

    if (!clientId) {
      setErrorMessage('Selecione o cliente do orçamento.');
      return;
    }
    if (!vehicleId) {
      setErrorMessage('Selecione o veículo do orçamento.');
      return;
    }
    if (!description.trim()) {
      setErrorMessage('Descreva o objetivo do orçamento.');
      return;
    }
    if (items.length === 0) {
      setErrorMessage('Adicione pelo menos um item (serviço ou peça) no orçamento.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const created = await apiClient.createQuote(activeUnit.id, {
        client_id: clientId,
        vehicle_id: vehicleId,
        description: description.trim(),
        valid_until: validUntil || undefined,
        discount: discountVal > 0 ? discountVal.toFixed(2) : undefined,
        items: items.map((it) => ({
          item_type: it.item_type,
          product_id: it.product_id,
          name: it.name,
          quantity: it.quantity,
          unit_price: it.unit_price,
        })),
      });

      triggerHapticFeedback(40);
      navigate(`/orcamentos/${created.id}`, { replace: true });
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Não foi possível gerar o orçamento.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Novo Orçamento"
      backTo="/orcamentos"
      showBottomNav={false}
      bottomAction={
        <Button
          type="submit"
          form="quote-form"
          variant="primary"
          fullWidth
          isLoading={isSubmitting}
          loadingText="Gerando orçamento..."
          data-testid="quote-form-submit-button"
        >
          SALVAR ORÇAMENTO
        </Button>
      }
    >
      <form id="quote-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Cliente e Veículo */}
        <Card className="p-4 space-y-3">
          <h2 className="text-lg font-bold text-ink-primary">
            1. Cliente e Veículo
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="quote-vehicle-select"
                className="block text-lg font-semibold text-ink-primary"
              >
                Veículo / Placa *
              </label>
              <select
                id="quote-vehicle-select"
                data-testid="quote-form-vehicle-select"
                value={vehicleId}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleVehicleChange(e.target.value)}
                className="min-h-[56px] w-full rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              >
                <option value="">Selecione o veículo pela placa...</option>
                {clientVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.license_plate} — {v.brand} {v.model} ({v.client_name})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="quote-client-select"
                className="block text-lg font-semibold text-ink-primary"
              >
                Cliente Responsável *
              </label>
              <select
                id="quote-client-select"
                data-testid="quote-form-client-select"
                value={clientId}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setClientId(e.target.value)}
                className="min-h-[56px] w-full rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              >
                <option value="">Selecione o cliente...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="quote-description"
              className="block text-lg font-semibold text-ink-primary"
            >
              Descrição Geral do Orçamento *
            </label>
            <textarea
              id="quote-description"
              data-testid="quote-description-input"
              placeholder="Ex.: Troca preventiva de pneus e revisão de suspensão..."
              value={description}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>
        </Card>

        {/* Lançamento de Itens */}
        <Card className="p-4 space-y-3">
          <h2 className="text-lg font-bold text-ink-primary">
            2. Adicionar Itens ao Orçamento
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={currType === 'SERVICE'}
              onClick={() => {
                setCurrType('SERVICE');
                setCurrProdId('');
                setCurrName('');
                setCurrPrice('');
              }}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                currType === 'SERVICE'
                  ? 'border-brand-primary bg-brand-primary text-white dark:border-brand-accent dark:bg-brand-accent dark:text-white'
                  : 'border-border-strong bg-surface-card text-ink-primary'
              }`}
            >
              Mão de Obra
            </button>

            <button
              type="button"
              aria-pressed={currType === 'PRODUCT'}
              onClick={() => {
                setCurrType('PRODUCT');
                setCurrName('');
                setCurrPrice('');
              }}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-base font-bold transition-tactile active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                currType === 'PRODUCT'
                  ? 'border-brand-primary bg-brand-primary text-white dark:border-brand-accent dark:bg-brand-accent dark:text-white'
                  : 'border-border-strong bg-surface-card text-ink-primary'
              }`}
            >
              Peça / Pneu
            </button>
          </div>

          {currType === 'PRODUCT' ? (
            <div className="space-y-1.5">
              <label
                htmlFor="quote-item-product-select"
                className="block text-lg font-semibold text-ink-primary"
              >
                Peça / Pneu do estoque
              </label>
              <select
                id="quote-item-product-select"
                value={currProdId}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleProductSelect(e.target.value)}
                className="min-h-[56px] w-full rounded-xl border border-border-strong bg-surface-card px-3 py-2 text-[16px] sm:text-sm font-medium text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              >
                <option value="">Selecione um produto...</option>
                {inventoryProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.is_tire && p.tire_measure ? `[${p.tire_measure}] ` : ''}{p.name} — {formatCurrencyBRL(p.sale_price)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <TextField
              label="Descrição do Serviço"
              placeholder="Ex.: Balanceamento de 4 rodas"
              value={currName}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCurrName(e.target.value)}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextField
              label="Qtd"
              type="number"
              min={1}
              value={currQty}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCurrQty(e.target.value)}
            />
            <MoneyInput
              label="Preço Unit. (R$)"
              value={currPrice}
              onChange={setCurrPrice}
            />
          </div>

          <Button
            type="button"
            variant="secondary"
            fullWidth
            onClick={handleAddItem}
          >
            + Inserir Item no Orçamento
          </Button>

          {/* Lista de itens inseridos */}
          <div className="pt-2 space-y-2">
            {items.map((it) => (
              <div
                key={it.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-border bg-surface-bg text-sm font-medium"
              >
                <div>
                  <span className="font-bold text-ink-primary">
                    {it.item_type === 'SERVICE' ? '' : ''} {it.name}
                  </span>
                  <p className="text-xs-safe text-ink-secondary">
                    {it.quantity}x a {formatCurrencyBRL(it.unit_price)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-ink-primary">
                    {formatCurrencyBRL(it.quantity * parseFloat(it.unit_price))}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(it.id)}
                    aria-label={`Remover ${it.name || 'item'}`}
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-status-danger-text font-bold hover:bg-status-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Totais e Validade */}
        <Card className="p-4 space-y-3">
          <h2 className="text-lg font-bold text-ink-primary">
            3. Fechamento do Orçamento
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <MoneyInput
              label="Desconto em R$ (Opcional)"
              value={discount}
              onChange={setDiscount}
            />
            <TextField
              label="Validade da Proposta"
              type="date"
              value={validUntil}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValidUntil(e.target.value)}
            />
          </div>

          <div className="pt-2 border-t border-border flex items-center justify-between text-xl font-bold">
            <span>Total Previsto:</span>
            <span className="text-2xl text-brand-primary">
              {formatCurrencyBRL(total)}
            </span>
          </div>
        </Card>
      </form>
    </AppShell>
  );
};
