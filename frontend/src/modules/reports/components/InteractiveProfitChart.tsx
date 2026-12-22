import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatCurrencyBRL } from '../../../utils/format';

export interface ChartDataPoint {
  label: string;
  revenue: number;
  expense: number;
  profit: number;
}

export interface InteractiveProfitChartProps {
  data: ChartDataPoint[];
  title?: string;
  badge?: string;
  className?: string;
}

type HighlightSeries = 'all' | 'revenue' | 'profit';

const CHART_WIDTH = 360;
const CHART_HEIGHT = 180;
const CHART_PADDING = { top: 20, right: 20, bottom: 30, left: 20 } as const;
const CHART_INNER_WIDTH = CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right;
const CHART_INNER_HEIGHT = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;

export const InteractiveProfitChart: React.FC<InteractiveProfitChartProps> = ({
  data,
  title = 'Evolução Financeira (Receitas vs. Lucro)',
  badge,
  className = '',
}) => {
  const gradientId = useId().replace(/:/g, '');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [highlightSeries, setHighlightSeries] = useState<HighlightSeries>('all');
  const svgRef = useRef<SVGSVGElement>(null);
  const touchOriginRef = useRef<{ x: number; y: number } | null>(null);

  const sanitizedData = useMemo(
    () =>
      data.map((d) => ({
        label: d.label,
        revenue: Number(d.revenue) || 0,
        expense: Number(d.expense) || 0,
        profit: Number(d.profit) || 0,
      })),
    [data]
  );

  // Chave determinística para reexecutar stroke draw-in e resetar scrubber ao trocar período ou unidade
  const dataSignature = useMemo(
    () =>
      `${sanitizedData.length}#${sanitizedData
        .map((d) => `${d.label}:${d.revenue}:${d.expense}:${d.profit}`)
        .join('|')}`,
    [sanitizedData]
  );

  useEffect(() => {
    setActiveIndex(null);
  }, [dataSignature]);

  const { minVal, valueRange, zeroY } = useMemo(() => {
    if (!sanitizedData.length) {
      return {
        minVal: 0,
        valueRange: 1000,
        zeroY: CHART_PADDING.top + CHART_INNER_HEIGHT,
      };
    }

    const peak = Math.max(
      ...sanitizedData.map((d) => Math.max(d.revenue, d.expense, d.profit, 0))
    );
    const trough = Math.min(0, ...sanitizedData.map((d) => d.profit));
    const computedMax = peak > 0 ? peak * 1.15 : trough < 0 ? 0 : 1000;
    const computedMin = trough < 0 ? trough * 1.15 : 0;
    const computedRange = computedMax - computedMin || 1000;
    const computedZeroY =
      CHART_PADDING.top +
      CHART_INNER_HEIGHT -
      ((0 - computedMin) / computedRange) * CHART_INNER_HEIGHT;

    return {
      minVal: computedMin,
      valueRange: computedRange,
      zeroY: computedZeroY,
    };
  }, [sanitizedData]);

  const points = useMemo(() => {
    if (!sanitizedData.length) return [];
    return sanitizedData.map((d, i) => {
      const x =
        sanitizedData.length === 1
          ? CHART_PADDING.left + CHART_INNER_WIDTH / 2
          : CHART_PADDING.left +
            (i / Math.max(sanitizedData.length - 1, 1)) * CHART_INNER_WIDTH;
      const yRevenue =
        CHART_PADDING.top +
        CHART_INNER_HEIGHT -
        ((d.revenue - minVal) / valueRange) * CHART_INNER_HEIGHT;
      const yProfit =
        CHART_PADDING.top +
        CHART_INNER_HEIGHT -
        ((d.profit - minVal) / valueRange) * CHART_INNER_HEIGHT;
      return { x, yRevenue, yProfit, ...d };
    });
  }, [sanitizedData, minVal, valueRange]);

  const revenuePath = useMemo(() => {
    if (!points.length) return '';
    return points.reduce(
      (acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yRevenue.toFixed(1)}`,
      ''
    );
  }, [points]);

  const profitPath = useMemo(() => {
    if (!points.length) return '';
    return points.reduce(
      (acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yProfit.toFixed(1)}`,
      ''
    );
  }, [points]);

  const profitArea = useMemo(() => {
    if (!points.length) return '';
    const baseline = zeroY.toFixed(1);
    const firstX = points[0].x.toFixed(1);
    const lastX = points[points.length - 1].x.toFixed(1);
    return `${profitPath} L ${lastX} ${baseline} L ${firstX} ${baseline} Z`;
  }, [points, profitPath, zeroY]);

  const handlePointer = (clientX: number) => {
    if (!svgRef.current || !points.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width) return;

    const relativeX = clientX - rect.left;
    const normalizedX = (relativeX / rect.width) * CHART_WIDTH;

    let closestIdx = 0;
    let minDist = Infinity;
    points.forEach((p, idx) => {
      const dist = Math.abs(p.x - normalizedX);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = idx;
      }
    });

    setActiveIndex(closestIdx);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      const touch = e.touches[0];
      touchOriginRef.current = { x: touch.clientX, y: touch.clientY };
      handlePointer(touch.clientX);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 0) return;
    const touch = e.touches[0];
    if (touchOriginRef.current) {
      const dx = Math.abs(touch.clientX - touchOriginRef.current.x);
      const dy = Math.abs(touch.clientY - touchOriginRef.current.y);
      // Preserva scroll vertical natural no iPhone se gesto for predominantemente vertical
      if (dy > dx * 1.4 && dy > 10) {
        return;
      }
    }
    handlePointer(touch.clientX);
  };

  const handleTouchEnd = () => {
    touchOriginRef.current = null;
  };

  const safeActiveIndex =
    activeIndex !== null && points.length > 0
      ? Math.min(Math.max(activeIndex, 0), points.length - 1)
      : null;

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (!points.length) return;
    const current = safeActiveIndex !== null ? safeActiveIndex : points.length - 1;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveIndex(Math.max(0, current - 1));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveIndex(Math.min(points.length - 1, current + 1));
    } else if (e.key === 'Escape') {
      setActiveIndex(null);
    }
  };

  const toggleSeries = (target: 'revenue' | 'profit') => {
    setHighlightSeries((prev) => (prev === target ? 'all' : target));
  };

  const activePoint =
    points.length > 0
      ? safeActiveIndex !== null
        ? points[safeActiveIndex]
        : points[points.length - 1]
      : undefined;
  const revenueOpacity = highlightSeries === 'profit' ? 0.22 : 1;
  const profitOpacity = highlightSeries === 'revenue' ? 0.22 : 1;

  return (
    <div
      data-testid="interactive-profit-chart"
      className={`rounded-lg border border-border bg-surface-card p-4 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] select-none ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink-primary tracking-tight">{title}</h3>
            {badge && (
              <span className="rounded bg-surface-muted border border-border px-2 py-0.5 font-mono text-xs font-medium text-ink-secondary">
                {badge}
              </span>
            )}
          </div>
          <p className="text-xs text-ink-secondary">
            Deslize horizontalmente ou toque nos pontos para inspecionar
          </p>
        </div>

        {/* Legendas interativas para destacar séries sem reflow */}
        <div className="flex items-center gap-1.5 text-xs font-medium" role="group" aria-label="Séries do gráfico">
          <button
            type="button"
            aria-pressed={highlightSeries === 'revenue'}
            onClick={() => toggleSeries('revenue')}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              highlightSeries === 'revenue'
                ? 'border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-500/40 dark:bg-blue-950/50 dark:text-blue-200 font-semibold'
                : 'border-transparent text-ink-primary hover:bg-surface-muted'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-blue-700 dark:bg-blue-400" aria-hidden="true" />
            <span>Receita</span>
          </button>
          <button
            type="button"
            aria-pressed={highlightSeries === 'profit'}
            onClick={() => toggleSeries('profit')}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 transition-tactile active:scale-[0.96] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
              highlightSeries === 'profit'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-200 font-semibold'
                : 'border-transparent text-status-success-text hover:bg-surface-muted'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
            <span>Lucro Líquido</span>
          </button>
        </div>
      </div>

      {/* HUD de inspeção tátil em tempo real */}
      {activePoint && (
        <div
          data-testid="chart-scrubber-hud"
          aria-live="polite"
          className="my-3 flex items-center justify-between gap-2 rounded-lg bg-surface-bg/95 dark:bg-zinc-900/90 px-3 py-2 text-xs text-ink-primary border border-border"
        >
          <div className="min-w-0">
            <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-secondary tabular-nums truncate">
              {activePoint.label}
            </span>
            <span className="block font-mono text-xs font-semibold text-ink-primary tabular-nums whitespace-nowrap">
              Bruto: {formatCurrencyBRL(activePoint.revenue)}
            </span>
          </div>
          <div className="text-right shrink-0">
            <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              Lucro Líquido
            </span>
            <span
              className={`block font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                activePoint.profit >= 0 ? 'text-status-success-text' : 'text-status-danger-text'
              }`}
            >
              {formatCurrencyBRL(activePoint.profit)}
            </span>
          </div>
        </div>
      )}

      {/* SVG Canvas com Touch Scrubbing horizontal preservando scroll vertical (touch-pan-y) */}
      <div className="relative touch-pan-y">
        <svg
          ref={svgRef}
          role="img"
          tabIndex={points.length > 0 ? 0 : undefined}
          aria-label={title}
          data-signature={dataSignature}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="w-full h-auto overflow-visible cursor-crosshair focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent rounded-md"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onPointerDown={(e) => {
            if (e.pointerType !== 'touch') {
              handlePointer(e.clientX);
            }
          }}
          onMouseMove={(e) => handlePointer(e.clientX)}
          onMouseLeave={() => setActiveIndex(null)}
          onKeyDown={handleKeyDown}
        >
          <defs>
            <linearGradient
              id={`profitFillGrad-${gradientId}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
              className="text-emerald-600 dark:text-emerald-400"
            >
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Linhas horizontais de grade sutil */}
          <line
            x1={CHART_PADDING.left}
            y1={CHART_PADDING.top + CHART_INNER_HEIGHT}
            x2={CHART_WIDTH - CHART_PADDING.right}
            y2={CHART_PADDING.top + CHART_INNER_HEIGHT}
            stroke="currentColor"
            className="text-border-strong"
            strokeWidth="1.5"
          />
          <line
            x1={CHART_PADDING.left}
            y1={CHART_PADDING.top + CHART_INNER_HEIGHT / 2}
            x2={CHART_WIDTH - CHART_PADDING.right}
            y2={CHART_PADDING.top + CHART_INNER_HEIGHT / 2}
            stroke="currentColor"
            className="text-border"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          {minVal < 0 && (
            <line
              x1={CHART_PADDING.left}
              y1={zeroY}
              x2={CHART_WIDTH - CHART_PADDING.right}
              y2={zeroY}
              stroke="currentColor"
              className="text-ink-disabled"
              strokeWidth="1.25"
              strokeDasharray="2 2"
            />
          )}

          {/* Grupo determinístico de curvas SVG (reexecuta draw-in ao trocar dataset respeitando reduced-motion) */}
          <g key={`curves-${dataSignature}`}>
            {/* Área sombreada do Lucro com fade suave e opacidade isolada para destaque de série */}
            {profitArea && (
              <g style={{ opacity: profitOpacity, transition: 'opacity 180ms ease-out' }}>
                <path
                  key={`area-${dataSignature}`}
                  d={profitArea}
                  fill={`url(#profitFillGrad-${gradientId})`}
                  className="animate-chart-area"
                />
              </g>
            )}

            {/* Curva de Receita com stroke-dashoffset draw-in GPU-safe */}
            {revenuePath && (
              <g style={{ opacity: revenueOpacity, transition: 'opacity 180ms ease-out' }}>
                <path
                  key={`rev-${dataSignature}`}
                  d={revenuePath}
                  pathLength={1000}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-blue-700 dark:text-blue-400 animate-chart-draw"
                />
              </g>
            )}

            {/* Curva de Lucro com stroke-dashoffset draw-in GPU-safe */}
            {profitPath && (
              <g style={{ opacity: profitOpacity, transition: 'opacity 180ms ease-out' }}>
                <path
                  key={`prof-${dataSignature}`}
                  d={profitPath}
                  pathLength={1000}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-emerald-700 dark:text-emerald-400 animate-chart-draw"
                />
              </g>
            )}
          </g>

          {/* Linha vertical e pontos de foco do Scrubber com transição spring GPU-only */}
          {activePoint && (
            <g>
              <g
                style={{
                  transform: `translateX(${activePoint.x.toFixed(1)}px)`,
                  transition: 'transform 140ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                }}
              >
                <line
                  x1={0}
                  y1={CHART_PADDING.top}
                  x2={0}
                  y2={CHART_PADDING.top + CHART_INNER_HEIGHT}
                  stroke="currentColor"
                  className="text-ink-secondary/70"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
              </g>
              <g
                style={{
                  transform: `translate(${activePoint.x.toFixed(1)}px, ${activePoint.yRevenue.toFixed(1)}px)`,
                  opacity: revenueOpacity,
                  transition: 'transform 140ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms ease-out',
                }}
              >
                <circle
                  cx={0}
                  cy={0}
                  r="4.5"
                  className="fill-blue-700 dark:fill-blue-400 stroke-surface-card"
                  strokeWidth="2"
                />
              </g>
              <g
                style={{
                  transform: `translate(${activePoint.x.toFixed(1)}px, ${activePoint.yProfit.toFixed(1)}px)`,
                  opacity: profitOpacity,
                  transition: 'transform 140ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms ease-out',
                }}
              >
                <circle
                  cx={0}
                  cy={0}
                  r="10"
                  className={
                    activePoint.profit >= 0
                      ? 'fill-emerald-600 dark:fill-emerald-400'
                      : 'fill-red-600 dark:fill-red-400'
                  }
                  opacity="0.18"
                />
                <circle
                  cx={0}
                  cy={0}
                  r="5.5"
                  className={`${
                    activePoint.profit >= 0
                      ? 'fill-emerald-600 dark:fill-emerald-400'
                      : 'fill-red-600 dark:fill-red-400'
                  } stroke-surface-card`}
                  strokeWidth="2.25"
                />
              </g>
            </g>
          )}

          {/* Rótulos do Eixo X nítidos em 390px com tabular-nums */}
          {points.map((p, idx) => {
            const isHighlighted =
              safeActiveIndex !== null ? safeActiveIndex === idx : idx === points.length - 1;
            return (
              <text
                key={`${p.label}-${idx}`}
                x={p.x}
                y={CHART_HEIGHT - 8}
                textAnchor="middle"
                fontSize="10.5"
                fill="currentColor"
                style={{ fontVariantNumeric: 'tabular-nums' }}
                className={`tabular-nums select-none transition-colors duration-150 ${
                  isHighlighted ? 'font-bold text-ink-primary' : 'font-semibold text-ink-secondary'
                }`}
              >
                {p.label}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
