import React, { useMemo, useState } from 'react';
import { CashMovementResponse } from '../../../api/schema';
import { Card } from '../../../design-system';
import { formatCurrencyBRL, triggerHapticFeedback } from '../../../utils/format';
import { formatCashPaymentMethod } from '../types';

interface FinanceAnimatedChartsProps {
  movements: CashMovementResponse[];
  totalInflows: number | string;
  totalOutflows: number | string;
  currentBalance: number | string;
}

interface DayBucket {
  key: string;
  label: string;
  inflows: number;
  outflows: number;
  net: number;
  count: number;
}

interface PaymentSlice {
  method: string;
  label: string;
  amount: number;
  pct: number;
  color: string;
  strokeClass: string;
  barClass: string;
}

const SLICE_PALETTE = [
  { color: '#10B981', strokeClass: 'text-emerald-500', barClass: 'bg-emerald-500' },
  { color: '#3B82F6', strokeClass: 'text-blue-500', barClass: 'bg-blue-500' },
  { color: '#F59E0B', strokeClass: 'text-amber-500', barClass: 'bg-amber-500' },
  { color: '#8B5CF6', strokeClass: 'text-violet-500', barClass: 'bg-violet-500' },
  { color: '#EC4899', strokeClass: 'text-pink-500', barClass: 'bg-pink-500' },
  { color: '#64748B', strokeClass: 'text-slate-500', barClass: 'bg-slate-500' },
];

function toNum(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function getDayKeyAndLabel(iso?: string): { key: string; label: string } {
  if (!iso) return { key: 'hoje', label: 'Hoje' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { key: 'hoje', label: 'Hoje' };
  const day = String(d.getDate()).padStart(2, '0');
  const mon = String(d.getMonth() + 1).padStart(2, '0');
  return {
    key: `${d.getFullYear()}-${mon}-${day}`,
    label: `${day}/${mon}`,
  };
}

export const FinanceAnimatedCharts: React.FC<FinanceAnimatedChartsProps> = ({
  movements,
  totalInflows,
  totalOutflows,
  currentBalance,
}) => {
  const [selectedDayIdx, setSelectedDayIdx] = useState<number | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);

  const inflowNum = toNum(totalInflows);
  const outflowNum = toNum(totalOutflows);
  const balanceNum = toNum(currentBalance);

  const dayBuckets = useMemo<DayBucket[]>(() => {
    const map = new Map<string, DayBucket>();
    for (const m of movements) {
      const { key, label } = getDayKeyAndLabel(m.created_at);
      const existing = map.get(key) || {
        key,
        label,
        inflows: 0,
        outflows: 0,
        net: 0,
        count: 0,
      };
      const amt = Math.abs(toNum(m.amount));
      if (m.type === 'INFLOW') existing.inflows += amt;
      else existing.outflows += amt;
      existing.net = existing.inflows - existing.outflows;
      existing.count += 1;
      map.set(key, existing);
    }

    const sorted = Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key)).slice(-7);
    if (sorted.length === 0) {
      return [
        {
          key: 'atual',
          label: 'Hoje',
          inflows: inflowNum,
          outflows: outflowNum,
          net: balanceNum,
          count: 0,
        },
      ];
    }
    return sorted;
  }, [movements, inflowNum, outflowNum, balanceNum]);

  const maxBarValue = useMemo(() => {
    const peak = Math.max(
      ...dayBuckets.map((d) => Math.max(d.inflows, d.outflows)),
      inflowNum,
      outflowNum,
      1
    );
    return peak * 1.1;
  }, [dayBuckets, inflowNum, outflowNum]);

  const paymentSlices = useMemo<PaymentSlice[]>(() => {
    const totals = new Map<string, number>();
    for (const m of movements) {
      if (m.type !== 'INFLOW') continue;
      const key = (m.payment_method || 'OTHER').toUpperCase();
      totals.set(key, (totals.get(key) || 0) + Math.abs(toNum(m.amount)));
    }
    const grandTotal = Array.from(totals.values()).reduce((s, v) => s + v, 0);
    if (grandTotal <= 0) return [];

    return Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([method, amount], idx) => {
        const pal = SLICE_PALETTE[idx % SLICE_PALETTE.length];
        return {
          method,
          label: formatCashPaymentMethod(method),
          amount,
          pct: (amount / grandTotal) * 100,
          ...pal,
        };
      });
  }, [movements]);

  const totalFlow = Math.max(inflowNum + outflowNum, 1);
  const inflowShare = (inflowNum / totalFlow) * 100;
  const outflowShare = (outflowNum / totalFlow) * 100;

  const activeDay =
    selectedDayIdx !== null && dayBuckets[selectedDayIdx]
      ? dayBuckets[selectedDayIdx]
      : dayBuckets[dayBuckets.length - 1];

  const activeSlice =
    selectedMethod !== null
      ? paymentSlices.find((s) => s.method === selectedMethod) || null
      : null;

  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  // Build donut ring stroke offsets safely
  const donutSegments = useMemo(() => {
    let accPct = 0;
    return paymentSlices.map((s) => {
      const dashLen = (s.pct / 100) * circumference;
      const dashOffset = -((accPct / 100) * circumference);
      accPct += s.pct;
      return { ...s, dashLen, dashOffset };
    });
  }, [paymentSlices, circumference]);

  const hasData = inflowNum > 0 || outflowNum > 0 || movements.length > 0;

  return (
    <div
      data-testid="finance-animated-charts"
      className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 animate-card-enter"
    >
      {/* Gráfico 1: Fluxo de Caixa (Entradas × Saídas) com barras GPU scaleY */}
      <Card className="lg:col-span-7 p-4 space-y-3 border border-border overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-ink-primary tracking-tight">
              Fluxo Financeiro (Entradas × Saídas)
            </h3>
            <p className="text-[11px] text-ink-secondary">
              Toque em uma barra para ver o detalhamento do dia
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Entradas
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
              <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
              Saídas
            </span>
          </div>
        </div>

        {/* HUD Tátil do Dia Selecionado */}
        <div
          data-testid="finance-chart-hud"
          aria-live="polite"
          className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-surface-muted/70 px-3 py-2 text-center"
        >
          <div className="min-w-0">
            <span className="block text-[10px] font-mono uppercase tracking-wider text-ink-secondary truncate">
              {activeDay.label} • Entr.
            </span>
            <span className="block font-mono text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums truncate">
              {formatCurrencyBRL(activeDay.inflows)}
            </span>
          </div>
          <div className="min-w-0 border-x border-border px-1">
            <span className="block text-[10px] font-mono uppercase tracking-wider text-ink-secondary truncate">
              Saídas
            </span>
            <span className="block font-mono text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-400 tabular-nums truncate">
              {formatCurrencyBRL(activeDay.outflows)}
            </span>
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] font-mono uppercase tracking-wider text-ink-secondary truncate">
              Saldo
            </span>
            <span
              className={`block font-mono text-xs sm:text-sm font-bold tabular-nums truncate ${
                activeDay.net >= 0
                  ? 'text-ink-primary'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatCurrencyBRL(activeDay.net)}
            </span>
          </div>
        </div>

        {/* Barras animadas (GPU transform: scaleY, zero reflow) */}
        <div className="relative pt-2 touch-pan-y">
          {!hasData ? (
            <div className="flex flex-col items-center justify-center py-7 text-center gap-2">
              <div className="h-12 w-12 rounded-2xl border border-border bg-surface-muted flex items-center justify-center animate-empty-float">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-6 w-6 text-ink-secondary"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 3v18h18" />
                  <path d="M7 15l4-4 3 3 5-6" />
                </svg>
              </div>
              <p className="text-xs font-semibold text-ink-primary">
                Aguardando movimentações no caixa
              </p>
              <p className="text-[11px] text-ink-secondary max-w-[260px]">
                Assim que você lançar entradas ou saídas, o gráfico animado será preenchido aqui.
              </p>
            </div>
          ) : (
            <div
              role="group"
              aria-label="Barras de entradas e saídas por dia"
              className="flex items-end justify-between gap-2 h-36 px-1 border-b border-border-strong/70"
            >
              {dayBuckets.map((bucket, idx) => {
                const isSelected = activeDay.key === bucket.key;
                const inScale = Math.max(0.03, Math.min(1, bucket.inflows / maxBarValue));
                const outScale = Math.max(0.03, Math.min(1, bucket.outflows / maxBarValue));

                return (
                  <button
                    key={bucket.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      triggerHapticFeedback(15);
                      setSelectedDayIdx(idx);
                    }}
                    className={`group flex-1 min-w-[34px] h-full flex flex-col items-center justify-end gap-1.5 rounded-t-lg px-1 pt-1 transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                      isSelected ? 'bg-surface-muted/80' : 'hover:bg-surface-muted/40'
                    }`}
                  >
                    <div className="w-full h-full flex items-end justify-center gap-1 pb-0.5">
                      <div
                        style={{
                          transform: `scaleY(${inScale})`,
                          transformOrigin: 'bottom center',
                          transition: `transform 520ms cubic-bezier(0.16, 1, 0.3, 1) ${idx * 45}ms`,
                        }}
                        className="w-3 sm:w-4 h-full rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 will-change-transform"
                      />
                      <div
                        style={{
                          transform: `scaleY(${outScale})`,
                          transformOrigin: 'bottom center',
                          transition: `transform 520ms cubic-bezier(0.16, 1, 0.3, 1) ${idx * 45 + 60}ms`,
                        }}
                        className="w-3 sm:w-4 h-full rounded-t-md bg-gradient-to-t from-rose-600 to-rose-400 will-change-transform"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {hasData && (
            <div className="flex items-center justify-between gap-2 px-1 pt-1.5">
              {dayBuckets.map((bucket) => {
                const isSelected = activeDay.key === bucket.key;
                return (
                  <span
                    key={`lbl-${bucket.key}`}
                    className={`flex-1 min-w-[34px] text-center font-mono text-[10.5px] tabular-nums transition-colors ${
                      isSelected ? 'font-bold text-ink-primary' : 'font-medium text-ink-secondary'
                    }`}
                  >
                    {bucket.label}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Barra proporcional Entradas vs Saídas (GPU scaleX) */}
        <div className="space-y-1 pt-1">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-ink-secondary">
            <span>Entradas {hasData ? `${inflowShare.toFixed(0)}%` : '0%'}</span>
            <span>Saídas {hasData ? `${outflowShare.toFixed(0)}%` : '0%'}</span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-muted border border-border">
            <div
              style={{
                width: `${hasData ? inflowShare : 0}%`,
                transformOrigin: 'left center',
                transition: 'transform 500ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className="h-full bg-emerald-500 animate-nav-indicator"
            />
            <div
              style={{
                width: `${hasData ? outflowShare : 0}%`,
                transformOrigin: 'left center',
                transition: 'transform 500ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className="h-full bg-rose-500 animate-nav-indicator"
            />
          </div>
        </div>
      </Card>

      {/* Gráfico 2: Distribuição por Forma de Pagamento (Donut Animado) */}
      <Card className="lg:col-span-5 p-4 space-y-3 border border-border">
        <div className="border-b border-border pb-2.5">
          <h3 className="text-sm font-bold text-ink-primary tracking-tight">
            Entradas por Pagamento
          </h3>
          <p className="text-[11px] text-ink-secondary">
            Toque para destacar PIX, dinheiro ou cartão
          </p>
        </div>

        {paymentSlices.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 gap-2 text-center">
            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              className="h-28 w-28"
            >
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                className="text-surface-muted"
              />
              <text
                x="60"
                y="57"
                textAnchor="middle"
                className="fill-ink-primary text-xs font-mono font-bold"
              >
                R$ 0,00
              </text>
              <text
                x="60"
                y="72"
                textAnchor="middle"
                className="fill-ink-secondary text-[9px] font-medium"
              >
                Sem entradas
              </text>
            </svg>
            <p className="text-[11px] text-ink-secondary">
              As entradas registradas aparecerão distribuídas por método aqui.
            </p>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-4">
            <div className="relative h-32 w-32 shrink-0">
              <svg
                viewBox="0 0 120 120"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label="Gráfico de distribuição de pagamentos"
              >
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="13"
                  className="text-surface-muted"
                />
                {donutSegments.map((seg) => {
                  const dimmed = selectedMethod !== null && selectedMethod !== seg.method;
                  return (
                    <circle
                      key={seg.method}
                      cx="60"
                      cy="60"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={selectedMethod === seg.method ? '15' : '13'}
                      strokeDasharray={`${seg.dashLen.toFixed(2)} ${circumference.toFixed(2)}`}
                      strokeDashoffset={seg.dashOffset.toFixed(2)}
                      strokeLinecap="butt"
                      onClick={() => {
                        triggerHapticFeedback(15);
                        setSelectedMethod((prev) => (prev === seg.method ? null : seg.method));
                      }}
                      style={{
                        opacity: dimmed ? 0.25 : 1,
                        transition:
                          'opacity 180ms ease-out, stroke-width 200ms cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                      className="cursor-pointer"
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-secondary truncate max-w-full">
                  {activeSlice ? activeSlice.label : 'Total'}
                </span>
                <span className="font-mono text-xs font-bold text-ink-primary tabular-nums">
                  {activeSlice
                    ? `${activeSlice.pct.toFixed(0)}%`
                    : formatCurrencyBRL(inflowNum)}
                </span>
              </div>
            </div>

            <div className="w-full space-y-2 flex-1">
              {paymentSlices.map((s, idx) => {
                const isActive = selectedMethod === s.method;
                return (
                  <button
                    key={s.method}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      triggerHapticFeedback(12);
                      setSelectedMethod((prev) => (prev === s.method ? null : s.method));
                    }}
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition-tactile active:scale-[0.98] touch-manipulation ${
                      isActive
                        ? 'border-brand-accent bg-surface-muted'
                        : 'border-transparent hover:bg-surface-muted/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: s.color }}
                          aria-hidden="true"
                        />
                        {s.label}
                      </span>
                      <span className="font-mono font-bold text-ink-primary tabular-nums shrink-0">
                        {formatCurrencyBRL(s.amount)}{' '}
                        <span className="text-[11px] font-medium text-ink-secondary">
                          ({s.pct.toFixed(0)}%)
                        </span>
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                      <div
                        style={{
                          width: `${Math.max(4, s.pct)}%`,
                          backgroundColor: s.color,
                          transformOrigin: 'left center',
                          transition: `transform 480ms cubic-bezier(0.16, 1, 0.3, 1) ${idx * 60}ms`,
                        }}
                        className="h-full rounded-full animate-nav-indicator"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
