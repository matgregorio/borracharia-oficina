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
  className?: string;
}

export const InteractiveProfitChart: React.FC<InteractiveProfitChartProps> = ({
  data,
  title = 'Evolução Financeira (Receitas vs Lucro)',
  className = '',
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const width = 360;
  const height = 180;
  const padding = { top: 20, right: 16, bottom: 30, left: 16 };

  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxVal = useMemo(() => {
    if (!data.length) return 1000;
    const peak = Math.max(...data.map((d) => Math.max(d.revenue, d.expense, d.profit, 0)));
    return peak > 0 ? peak * 1.15 : 1000;
  }, [data]);

  const points = useMemo(() => {
    if (!data.length) return [];
    return data.map((d, i) => {
      const x = padding.left + (i / Math.max(data.length - 1, 1)) * chartWidth;
      const yRevenue = padding.top + chartHeight - (Math.max(d.revenue, 0) / maxVal) * chartHeight;
      const yProfit = padding.top + chartHeight - (Math.max(d.profit, 0) / maxVal) * chartHeight;
      return { x, yRevenue, yProfit, ...d };
    });
  }, [data, chartWidth, chartHeight, padding, maxVal]);

  const revenuePath = useMemo(() => {
    if (!points.length) return '';
    return points.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yRevenue.toFixed(1)}`, '');
  }, [points]);

  const profitPath = useMemo(() => {
    if (!points.length) return '';
    return points.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yProfit.toFixed(1)}`, '');
  }, [points]);

  const profitArea = useMemo(() => {
    if (!points.length) return '';
    const bottom = padding.top + chartHeight;
    const firstX = points[0].x.toFixed(1);
    const lastX = points[points.length - 1].x.toFixed(1);
    return `${profitPath} L ${lastX} ${bottom} L ${firstX} ${bottom} Z`;
  }, [points, profitPath, padding, chartHeight]);

  const handlePointer = (clientX: number) => {
    if (!svgRef.current || !data.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relativeX = clientX - rect.left;
    const normalizedX = (relativeX / rect.width) * width;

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
      className={`rounded-2xl border-2 border-border-strong bg-surface-card p-4 shadow-sm select-none ${className}`}
    >
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h3 className="text-base font-bold text-ink-primary">{title}</h3>
          <p className="text-xs text-ink-secondary">Deslize o dedo sobre o gráfico para inspecionar</p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="flex items-center gap-1 text-brand-primary">
            <span className="h-2.5 w-2.5 rounded-full bg-brand-primary" /> Receita
          </span>
          <span className="flex items-center gap-1 text-status-success-solid">
            <span className="h-2.5 w-2.5 rounded-full bg-status-success-solid" /> Lucro Líquido
          </span>
        </div>
      </div>

      {/* HUD de inspeção tátil em tempo real */}
      {activePoint && (
        <div
          data-testid="chart-scrubber-hud"
          className="my-3 flex items-center justify-between rounded-xl bg-surface-bg p-2.5 text-xs-safe border border-border"
        >
          <div>
            <span className="block text-xs font-bold uppercase text-ink-secondary">
              {activePoint.label}
            </span>
            <span className="font-semibold text-brand-primary">
              Bruto: {formatCurrencyBRL(activePoint.revenue)}
            </span>
          </div>
          <div className="text-right">
            <span className="block text-xs font-bold uppercase text-ink-secondary">
              Lucro Líquido
            </span>
            <span
              className={`text-sm font-bold ${
                activePoint.profit >= 0 ? 'text-status-success-solid' : 'text-status-danger-solid'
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
          viewBox={`0 0 ${width} ${height}`}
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
            x1={padding.left}
            y1={padding.top + chartHeight}
            x2={width - padding.right}
            y2={padding.top + chartHeight}
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <line
            x1={padding.left}
            y1={padding.top + chartHeight / 2}
            x2={width - padding.right}
            y2={padding.top + chartHeight / 2}
            stroke="#E2E8F0"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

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
                y1={padding.top}
                x2={activePoint.x}
                y2={padding.top + chartHeight}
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
                fill="#15803D"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
            </g>
          )}

          {/* Rótulos do Eixo X */}
          {points.map((p, idx) => (
            <text
              key={idx}
              x={p.x}
              y={height - 8}
              textAnchor="middle"
              className="text-[10px] font-semibold fill-slate-500 select-none"
            >
              {p.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
};
