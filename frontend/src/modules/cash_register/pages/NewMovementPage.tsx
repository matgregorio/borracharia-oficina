import React, { useCallback, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { CashMovementType } from '../../../api/schema';
import {
  useAiFormFill,
  type AiFormFillValues,
} from '../../../core/ai/AiFormFillContext';
import { useUnit } from '../../../core/units/UnitContext';
import { AppShell } from '../../../core/layout/AppShell';
import { AlertBanner, Button, Card } from '../../../design-system';
import { parseCurrencyBRLToNumber } from '../../../utils/format';

const PAYMENT_METHOD_ALIASES: Record<string, string> = {
  CASH: 'CASH',
  DINHEIRO: 'CASH',
  PIX: 'PIX',
  DEBIT_CARD: 'DEBIT_CARD',
  DEBIT: 'DEBIT_CARD',
  CARTAO_DEBITO: 'DEBIT_CARD',
  DEBITO: 'DEBIT_CARD',
  CREDIT_CARD: 'CREDIT_CARD',
  CREDIT: 'CREDIT_CARD',
  CARTAO_CREDITO: 'CREDIT_CARD',
  CREDITO: 'CREDIT_CARD',
};

const OUTFLOW_CATEGORIES = [
  'Marmita / Almoço',
  'Café / Água',
  'Peça no Concorrente',
  'Combustível',
  'Vale Funcionário',
  'Outro',
];

const INFLOW_CATEGORIES = [
  'Venda Balcão',
  'Serviço Rápido Avulso',
  'Aporte Troco',
  'Outro',
];

export const NewMovementPage: React.FC = () => {
  const { activeUnit } = useUnit();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialType: CashMovementType =
    searchParams.get('type') === 'OUTFLOW' ? 'OUTFLOW' : 'INFLOW';

  const [type, setType] = useState<CashMovementType>(initialType);
  const [amount, setAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('CASH');
  const [category, setCategory] = useState<string>(
    initialType === 'OUTFLOW' ? OUTFLOW_CATEGORIES[0] : INFLOW_CATEGORIES[0]
  );
  const [description, setDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const categories = type === 'OUTFLOW' ? OUTFLOW_CATEGORIES : INFLOW_CATEGORIES;

  const handleAiFormFill = useCallback(
    (values: AiFormFillValues): number => {
      let filledCount = 0;
      let effectiveType: CashMovementType = type;

      const rawType = values.movement_type ?? values.type;
      if (rawType !== null && rawType !== undefined && String(rawType).trim() !== '') {
        const normalizedType = String(rawType).trim().toUpperCase();
        if (normalizedType === 'INFLOW' || normalizedType === 'OUTFLOW') {
          effectiveType = normalizedType;
          setType(normalizedType);
          filledCount += 1;
        }
      }

      const targetCategories =
        effectiveType === 'OUTFLOW' ? OUTFLOW_CATEGORIES : INFLOW_CATEGORIES;

      const rawAmount = values.amount;
      if (
        rawAmount !== null &&
        rawAmount !== undefined &&
        String(rawAmount).trim() !== ''
      ) {
        const cleaned = String(rawAmount).replace(/R\$/gi, '').trim();
        const num =
          typeof rawAmount === 'number'
            ? rawAmount
            : parseCurrencyBRLToNumber(cleaned);
        if (Number.isFinite(num) && num > 0) {
          setAmount(num.toFixed(2).replace('.', ','));
          filledCount += 1;
        }
      }

      const rawPaymentMethod = values.payment_method;
      if (
        rawPaymentMethod !== null &&
        rawPaymentMethod !== undefined &&
        String(rawPaymentMethod).trim() !== ''
      ) {
        const key = String(rawPaymentMethod)
          .trim()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toUpperCase()
          .replace(/[\s-]+/g, '_');
        const mapped = PAYMENT_METHOD_ALIASES[key];
        if (mapped) {
          setPaymentMethod(mapped);
          filledCount += 1;
        }
      }

      const rawCategory = values.category;
      if (
        rawCategory !== null &&
        rawCategory !== undefined &&
        String(rawCategory).trim() !== ''
      ) {
        const catStr = String(rawCategory).trim();
        const catLower = catStr.toLowerCase();
        const matchedChip = targetCategories.find(
          (c) =>
            c.toLowerCase() === catLower ||
            c.toLowerCase().includes(catLower) ||
            catLower.includes(c.toLowerCase())
        );
        setCategory(matchedChip || catStr);
        filledCount += 1;
      } else if (effectiveType !== type) {
        setCategory(targetCategories[0]);
      }

      const rawDescription = values.description;
      if (
        rawDescription !== null &&
        rawDescription !== undefined &&
        String(rawDescription).trim() !== ''
      ) {
        setDescription(String(rawDescription).trim());
        filledCount += 1;
      }

      return filledCount;
    },
    [type]
  );

  useAiFormFill('cash_movement_new', handleAiFormFill);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;

    const trimmedAmount = amount.trim();
    const amountNum = parseCurrencyBRLToNumber(trimmedAmount);
    if (!trimmedAmount || !/^\d[\d.,]*$/.test(trimmedAmount) || amountNum <= 0) {
      setErrorMessage('Informe um valor válido maior que zero.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await apiClient.createCashMovement(activeUnit.id, {
        type,
        amount: amountNum,
        payment_method: paymentMethod,
        category,
        description: description.trim() || category,
      });
      navigate('/caixa');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Falha ao registrar movimentação.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Nova Movimentação"
      backTo="/caixa"
      showBottomNav={false}
      bottomAction={
        <Button
          type="button"
          variant="primary"
          fullWidth
          disabled={isSubmitting}
          isLoading={isSubmitting}
          data-testid="cash-movement-submit-button"
          onClick={handleSubmit}
        >
          SALVAR MOVIMENTAÇÃO
        </Button>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <AlertBanner
            variant="danger"
            message={errorMessage}
            onClose={() => setErrorMessage(null)}
          />
        )}

        {/* Tipo de Movimentação */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-pressed={type === 'INFLOW'}
            data-testid="cash-movement-type-inflow"
            onClick={() => {
              setType('INFLOW');
              setCategory(INFLOW_CATEGORIES[0]);
            }}
            className={`min-h-[52px] rounded-xl border px-3 py-2 text-sm font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              type === 'INFLOW'
                ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 shadow-sm'
                : 'border-border-strong bg-surface-card text-ink-secondary hover:bg-surface-bg'
            }`}
          >
            ● Entrada
          </button>

          <button
            type="button"
            aria-pressed={type === 'OUTFLOW'}
            data-testid="cash-movement-type-outflow"
            onClick={() => {
              setType('OUTFLOW');
              setCategory(OUTFLOW_CATEGORIES[0]);
            }}
            className={`min-h-[52px] rounded-xl border px-3 py-2 text-sm font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              type === 'OUTFLOW'
                ? 'border-rose-600 dark:border-rose-500 bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200 shadow-sm'
                : 'border-border-strong bg-surface-card text-ink-secondary hover:bg-surface-bg'
            }`}
          >
            ● Saída / Despesa
          </button>
        </div>

        <Card className="space-y-4 p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="movement-amount"
                className="block text-sm font-bold text-ink-primary mb-1"
              >
                Valor (R$) *
              </label>
              <input
                id="movement-amount"
                type="text"
                inputMode="decimal"
                data-testid="cash-movement-amount-input"
                value={amount}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAmount(e.target.value)}
                placeholder="0,00"
                required
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            </div>

            <div>
              <label
                htmlFor="payment-method"
                className="block text-sm font-bold text-ink-primary mb-1"
              >
                Forma de Pagamento
              </label>
              <select
                id="payment-method"
                data-testid="cash-payment-method-select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              >
                <option value="CASH">Dinheiro</option>
                <option value="PIX">Pix</option>
                <option value="DEBIT_CARD">Cartão Débito</option>
                <option value="CREDIT_CARD">Cartão Crédito</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-ink-secondary mb-2">
              Categoria / Motivo Rápido:
            </span>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={category === cat}
                  onClick={() => setCategory(cat)}
                  className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs font-bold transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                    category === cat
                      ? 'border-brand-primary dark:border-brand-accent bg-brand-light dark:bg-brand-accent/15 text-brand-primary dark:text-blue-200'
                      : 'border-border-strong bg-surface-card text-ink-secondary hover:bg-surface-bg'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="movement-description"
              className="block text-sm font-bold text-ink-primary mb-1"
            >
              Descrição Livre (opcional)
            </label>
            <input
              id="movement-description"
              type="text"
              data-testid="cash-movement-description-input"
              value={description}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDescription(e.target.value)}
              placeholder="Ex.: Marmita do Zé e do João..."
              className="w-full min-h-[48px] rounded-xl border border-border-strong bg-surface-card p-3 text-[16px] sm:text-sm text-ink-primary transition-colors focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>
        </Card>
      </form>
    </AppShell>
  );
};
