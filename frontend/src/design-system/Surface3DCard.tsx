import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface Surface3DCardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  /** Intensidade máxima de inclinação em graus no desktop (padrão: 4deg) */
  maxTiltDeg?: number;
  /** Cor sutil do brilho especular no desktop */
  glowTone?: 'neutral' | 'emerald' | 'blue' | 'amber';
}

const GLOW_GRADIENT_BY_TONE: Record<NonNullable<Surface3DCardProps['glowTone']>, string> = {
  neutral: 'rgba(15, 23, 42, 0.06)',
  emerald: 'rgba(16, 185, 129, 0.11)',
  blue: 'rgba(37, 99, 235, 0.11)',
  amber: 'rgba(217, 119, 6, 0.11)',
};

/**
 * Superfície 3D leve GPU-only (Emil Kowalski / Mobile-First):
 * - Em desktop com mouse (@media (hover: hover) and (pointer: fine)) e sem reduced-motion:
 *   aplica perspective(900px) rotateX/rotateY sutil + brilho especular radial acompanhando o ponteiro.
 * - Em iOS / telas touch / prefers-reduced-motion:
 *   zero listeners de tilt e zero overhead de bateria, degradando para recoil tátil limpo active:scale-[0.985].
 */
export const Surface3DCard: React.FC<Surface3DCardProps> = ({
  interactive = false,
  maxTiltDeg = 4,
  glowTone = 'neutral',
  className = '',
  children,
  onClick,
  onKeyDown,
  role,
  tabIndex,
  style,
  ...rest
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [canTilt, setCanTilt] = useState(false);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; px: number; py: number; active: boolean }>({
    rx: 0,
    ry: 0,
    px: 50,
    py: 50,
    active: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const updateCapability = () => {
      setCanTilt(fineHover.matches && !reducedMotion.matches);
    };

    updateCapability();
    fineHover.addEventListener?.('change', updateCapability);
    reducedMotion.addEventListener?.('change', updateCapability);
    return () => {
      fineHover.removeEventListener?.('change', updateCapability);
      reducedMotion.removeEventListener?.('change', updateCapability);
    };
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!canTilt || e.pointerType !== 'mouse' || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const xRatio = (e.clientX - rect.left) / rect.width;
      const yRatio = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - yRatio) * maxTiltDeg * 2;
      const ry = (xRatio - 0.5) * maxTiltDeg * 2;

      setTilt({
        rx: Number(rx.toFixed(2)),
        ry: Number(ry.toFixed(2)),
        px: Math.round(xRatio * 100),
        py: Math.round(yRatio * 100),
        active: true,
      });
    },
    [canTilt, maxTiltDeg]
  );

  const handlePointerLeave = useCallback(() => {
    if (!canTilt) return;
    setTilt((prev) => (prev.active ? { rx: 0, ry: 0, px: 50, py: 50, active: false } : prev));
  }, [canTilt]);

  const isKeyboardInteractive = interactive && Boolean(onClick);

  const handleKeyDown: React.KeyboardEventHandler<HTMLDivElement> = (e) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (
      isKeyboardInteractive &&
      onClick &&
      e.target === e.currentTarget &&
      (e.key === 'Enter' || e.key === ' ')
    ) {
      e.preventDefault();
      onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
    }
  };

  const interactiveClasses = interactive
    ? 'cursor-pointer hover:border-border-strong hover:shadow-[0_6px_18px_rgba(9,9,11,0.07)] active:bg-surface-muted/60 active:scale-[0.985] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent'
    : '';

  const dynamicStyle: React.CSSProperties = canTilt
    ? {
        ...style,
        transform: tilt.active
          ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translate3d(0, -1px, 0)`
          : 'perspective(900px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)',
        transition: tilt.active
          ? 'transform 90ms ease-out, box-shadow 180ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease-out'
          : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 220ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease-out',
      }
    : { ...style };

  return (
    <div
      ref={cardRef}
      role={role ?? (isKeyboardInteractive ? 'button' : undefined)}
      tabIndex={tabIndex ?? (isKeyboardInteractive ? 0 : undefined)}
      onClick={onClick}
      onKeyDown={isKeyboardInteractive || onKeyDown ? handleKeyDown : undefined}
      onPointerMove={canTilt ? handlePointerMove : undefined}
      onPointerLeave={canTilt ? handlePointerLeave : undefined}
      style={dynamicStyle}
      className={`relative overflow-hidden rounded-lg border border-border bg-surface-card shadow-[0_1px_2px_rgba(9,9,11,0.04)] transition-tactile ${interactiveClasses} ${className}`}
      {...rest}
    >
      {canTilt && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            opacity: tilt.active ? 1 : 0,
            background: `radial-gradient(240px circle at ${tilt.px}% ${tilt.py}%, ${GLOW_GRADIENT_BY_TONE[glowTone]}, transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
};
