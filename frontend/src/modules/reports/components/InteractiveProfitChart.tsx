import React, { useState, useRef, useMemo } from 'react';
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

const CHART_WIDTH = 360;
const CHART_HEIGHT = 180;
const CHART_PADDING = { top: 20, right: 16, bottom: 30, left: 16 } as const;
const CHART_INNER_WIDTH = CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right;
const CHART_INNER_HEIGHT = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;

export const InteractiveProfitChart: React.FC<InteractiveProfitChartProps> = ({
  data,
  title = 'Evolução Financeira (Receitas vs Lucro)',
  badge,
  className = '',
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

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
        CHART_PADDING.left +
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

    // Achar o ponto mais próximo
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

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      handlePointer(e.touches[0].clientX);
    }
  };

  const activePoint = activeIndex !== null ? points[activeIndex] : points[points.length - 1];

  return (
    <div
      data-testid="interactive-profit-chart"
      className={`rounded-lg border border-border bg-surface-card p-4 shadow-[0_1px_2px_rgba(9,9,11,0.04)] select-none ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink-primary tracking-tight">{title}</h3>
            {badge && (
              <span className="rounded bg-surface-muted border border-border px-2 py-0.5 font-mono text-xs font-medium text-ink-secondary">
                {badge}
              </span>
            )}
          </div>
          <p className="text-xs text-ink-secondary">
            Deslize ou passe o cursor sobre a curva para inspecionar os valores
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium">
          <span className="flex items-center gap-1.5 text-ink-primary">
            <span className="h-2 w-2 rounded-full bg-zinc-900" aria-hidden="true" /> Receita
          </span>
          <span className="flex items-center gap-1.5 text-status-success-text">
            <span className="h-2 w-2 rounded-full bg-status-success-solid" aria-hidden="true" /> Lucro Líquido
          </span>
        </div>
      </div>

      {/* HUD de inspeção tátil em tempo real */}
      {activePoint && (
        <div
          data-testid="chart-scrubber-hud"
          className="my-3 flex items-center justify-between gap-2 rounded-lg bg-surface-bg px-3 py-2 text-xs border border-border"
        >
          <div>
            <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              {activePoint.label}
            </span>
            <span className="font-mono font-semibold text-ink-primary tabular-nums">
              Bruto: {formatCurrencyBRL(activePoint.revenue)}
            </span>
          </div>
          <div className="text-right">
            <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              Lucro Líquido
            </span>
            <span
              className={`font-mono text-sm font-bold tabular-nums ${
                activePoint.profit >= 0 ? 'text-status-success-text' : 'text-status-danger-text'
              }`}
            >
              {formatCurrencyBRL(activePoint.profit)}
            </span>
          </div>
        </div>
      )}

      {/* SVG Canvas com Touch Scrubbing */}
      <div className="relative touch-none">
        <svg
          ref={svgRef}
          role="img"
          aria-label={title}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="w-full h-auto overflow-visible cursor-crosshair"
          onTouchStart={handleTouchMove}
          onTouchMove={handleTouchMove}
          onMouseMove={(e) => handlePointer(e.clientX)}
          onMouseLeave={() => setActiveIndex(null)}
        >
          <defs>
            <linearGradient id="profitFillGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#15803D" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#15803D" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Linhas horizontais de grade sutil */}
          <line
            x1={CHART_PADDING.left}
            y1={CHART_PADDING.top + CHART_INNER_HEIGHT}
            x2={CHART_WIDTH - CHART_PADDING.right}
            y2={CHART_PADDING.top + CHART_INNER_HEIGHT}
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <line
            x1={CHART_PADDING.left}
            y1={CHART_PADDING.top + CHART_INNER_HEIGHT / 2}
            x2={CHART_WIDTH - CHART_PADDING.right}
            y2={CHART_PADDING.top + CHART_INNER_HEIGHT / 2}
            stroke="#E2E8F0"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          {minVal < 0 && (
            <line
              x1={CHART_PADDING.left}
              y1={zeroY}
              x2={CHART_WIDTH - CHART_PADDING.right}
              y2={zeroY}
              stroke="#94A3B8"
              strokeWidth="1.25"
              strokeDasharray="2 2"
            />
          )}

          {/* Área sombreada do Lucro */}
          {profitArea && <path d={profitArea} fill="url(#profitFillGrad)" />}

          {/* Curva de Receita */}
          {revenuePath && (
            <path
              d={revenuePath}
              fill="none"
              stroke="#1E40AF"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Curva de Lucro */}
          {profitPath && (
            <path
              d={profitPath}
              fill="none"
              stroke="#15803D"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Linha vertical e pontos de foco do Scrubber */}
          {activePoint && (
            <g>
              <line
                x1={activePoint.x}
                y1={CHART_PADDING.top}
                x2={activePoint.x}
                y2={CHART_PADDING.top + CHART_INNER_HEIGHT}
                stroke="#64748B"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.yRevenue}
                r="5"
                fill="#1E40AF"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.yProfit}
                r="6"
                fill={activePoint.profit >= 0 ? '#15803D' : '#B91C1C'}
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
            </g>
          )}

          {/* Rótulos do Eixo X */}
          {points.map((p) => (
            <text
              key={p.label}
              x={p.x}
              y={CHART_HEIGHT - 8}
              textAnchor="middle"
              className="text-[10px] font-semibold fill-slate-600 select-none"
            >
              {p.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
};
