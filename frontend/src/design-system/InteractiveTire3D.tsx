import React, { useState, useRef, useEffect, useCallback } from 'react';

export interface InteractiveTire3DProps {
  tireSize?: string;
  treadDepthMm?: number | string | null;
  condition?: 'good' | 'warning' | 'critical';
  onInspectPoint?: (point: string) => void;
  className?: string;
}

export const InteractiveTire3D: React.FC<InteractiveTire3DProps> = ({
  tireSize = '175/70 R14 84T',
  treadDepthMm = 4.2,
  condition = 'good',
  onInspectPoint,
  className = '',
}) => {
  const safeTreadDepth = Number(treadDepthMm ?? 4.2);
  const displayTreadDepth = Number.isFinite(safeTreadDepth) ? safeTreadDepth : 4.2;

  const [rotation, setRotation] = useState<{ x: number; y: number }>({ x: 10, y: 35 });
  const [isDragging, setIsDragging] = useState(false);
  const lastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Status de desgaste do pneu
  const statusConfig = {
    good: {
      label: 'Banda em Bom Estado (Seguro)',
      badgeClass: 'bg-status-success-bg text-status-success-text border-status-success-border',
      color: '#15803D',
      icon: '✅',
    },
    warning: {
      label: 'Atenção: Meia Vida',
      badgeClass: 'bg-status-warning-bg text-status-warning-text border-status-warning-border',
      color: '#B45309',
      icon: '⚠️',
    },
    critical: {
      label: 'Crítico: Abaixo do TWI (Trocar)',
      badgeClass: 'bg-status-danger-bg text-status-danger-text border-status-danger-border',
      color: '#B91C1C',
      icon: '🚨',
    },
  }[condition];

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    try {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      // safe fallback for JSDOM or environments without pointer capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const deltaX = e.clientX - lastPosRef.current.x;
    const deltaY = e.clientY - lastPosRef.current.y;

    lastPosRef.current = { x: e.clientX, y: e.clientY };

    setRotation((prev) => ({
      x: Math.max(-45, Math.min(45, prev.x - deltaY * 0.4)),
      y: (((prev.y + deltaX * 0.5) % 360) + 360) % 360,
    }));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    try {
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture release error if already released or unsupported
    }
  };

  // Rotação suave contínua via rAF (~15fps) pausada automaticamente fora de foco/viewport ou com reduced motion
  useEffect(() => {
    if (isDragging) return;
    if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') return;

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    if (mediaQuery?.matches) return;

    let rafId: number | null = null;
    let lastFrameTime = 0;
    let isElementVisible = true;
    let isDocumentVisible = typeof document !== 'undefined' ? !document.hidden : true;

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (timestamp: number) => {
      if (!isElementVisible || !isDocumentVisible) {
        rafId = null;
        return;
      }

      if (lastFrameTime === 0 || timestamp - lastFrameTime >= 66) {
        lastFrameTime = timestamp;
        setRotation((prev) => ({
          ...prev,
          y: (prev.y + 0.5) % 360,
        }));
      }

      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null && isElementVisible && isDocumentVisible && !mediaQuery?.matches) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const handleVisibilityChange = () => {
      isDocumentVisible = !document.hidden;
      if (isDocumentVisible) {
        startLoop();
      } else {
        stopLoop();
      }
    };

    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    mediaQuery?.addEventListener?.('change', handleReducedMotionChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && containerRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isElementVisible = entry ? entry.isIntersecting : true;
          if (isElementVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.1 }
      );
      observer.observe(containerRef.current);
    }

    startLoop();

    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      mediaQuery?.removeEventListener?.('change', handleReducedMotionChange);
      observer?.disconnect();
    };
  }, [isDragging]);

  const handleResetView = useCallback(() => {
    setRotation({ x: 10, y: 35 });
  }, []);

  return (
    <div
      data-testid="interactive-tire-3d-widget"
      className={`relative overflow-hidden rounded-2xl border-2 border-border-strong bg-gradient-to-b from-slate-900 to-slate-950 p-4 text-white shadow-xl ${className}`}
    >
      {/* Top Header com identificação e status TWI */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Inspeção 3D do Pneu / Roda
          </span>
          <h3 className="text-lg font-bold text-white tracking-wide">{tireSize}</h3>
        </div>
        <div
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${statusConfig.badgeClass}`}
        >
          <span aria-hidden="true">{statusConfig.icon}</span>
          <span>{displayTreadDepth.toFixed(1)} mm</span>
        </div>
      </div>

      {/* Dica de interação mobile com touch gesture */}
      <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
        <span className="flex items-center gap-1">
          <span className="inline-block animate-pulse">👆</span> Arraste para girar em 360°
        </span>
        <button
          type="button"
          onClick={handleResetView}
          className="rounded px-2 py-0.5 text-xs text-brand-light hover:underline active:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          Centralizar
        </button>
      </div>

      {/* Viewport 3D com aceleração de hardware (GPU) */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: 'none' }}
        className="relative my-4 flex h-56 w-full cursor-grab active:cursor-grabbing items-center justify-center select-none"
      >
        <div
          style={{
            perspective: 800,
            transformStyle: 'preserve-3d',
          }}
          className="relative flex items-center justify-center"
        >
          {/* Objeto 3D: Pneu com Roda e Sulcos */}
          <div
            style={{
              transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
              transformStyle: 'preserve-3d',
              transition: isDragging ? 'none' : 'transform 120ms ease-out',
            }}
            className="relative h-44 w-44 rounded-full will-change-transform"
          >
            {/* Banda Externa do Pneu (Borracha vulcanizada) */}
            <div
              style={{
                boxShadow:
                  'inset 0 0 24px rgba(0,0,0,0.9), 0 12px 30px rgba(0,0,0,0.7), 0 0 10px rgba(255,255,255,0.08)',
              }}
              className="absolute inset-0 rounded-full border-8 border-slate-800 bg-gradient-to-tr from-stone-900 via-neutral-800 to-stone-900"
            >
              {/* Marcações da banda de rodagem com TWI */}
              <div className="absolute inset-2 rounded-full border-2 border-dashed border-slate-700/60" />
              <div className="absolute inset-4 rounded-full border border-slate-800/80" />
            </div>

            {/* Aro / Rotação Central da Roda de Aço/Liga */}
            <div
              style={{
                boxShadow: 'inset 0 4px 12px rgba(0,0,0,0.8), 0 2px 8px rgba(0,0,0,0.5)',
              }}
              className="absolute inset-8 rounded-full border-4 border-slate-600 bg-gradient-to-br from-slate-400 via-slate-600 to-slate-800 flex items-center justify-center"
            >
              {/* Raios / Furacão da Roda */}
              <div className="relative h-16 w-16 rounded-full border-2 border-slate-400 bg-slate-900 flex items-center justify-center">
                {/* Cubo central e Parafusos */}
                <div className="h-6 w-6 rounded-full bg-slate-300 shadow-inner flex items-center justify-center">
                  <div className="h-2 w-2 rounded-full bg-slate-700" />
                </div>
                {/* 4 parafusos ao redor */}
                <span className="absolute top-1 h-1.5 w-1.5 rounded-full bg-amber-200 shadow" />
                <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-amber-200 shadow" />
                <span className="absolute left-1 h-1.5 w-1.5 rounded-full bg-amber-200 shadow" />
                <span className="absolute right-1 h-1.5 w-1.5 rounded-full bg-amber-200 shadow" />
              </div>
            </div>

            {/* Indicador interativo de ponto de desgaste / TWI */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspectPoint?.('sulco_central');
              }}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label="Inspecionar sulco central e TWI"
              title="Sulco de escoamento e TWI"
              className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center justify-center p-3 -m-3 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500" />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Diagnóstico Rápido e Medição */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-2.5 text-xs text-slate-300 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-base" aria-hidden="true">
            🔍
          </span>
          <span>
            Profundidade: <strong>{displayTreadDepth.toFixed(1)} mm</strong> (Mínimo legal Contran: 1.6 mm)
          </span>
        </div>
        <span className="font-semibold text-slate-400">
          {rotation.y.toFixed(0)}°
        </span>
      </div>
    </div>
  );
};
