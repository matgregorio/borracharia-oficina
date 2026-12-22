import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SystemIcon } from '../../design-system';
import { triggerHapticFeedback } from '../../utils/format';

const STORAGE_KEY = 'oficina_ai_fab_pos';
const DRAG_THRESHOLD_PX = 8;
const MIN_Y = 96;
const DEFAULT_PILL_WIDTH = 186;
const DEFAULT_PILL_HEIGHT = 48;

type EdgeSide = 'left' | 'right';

interface PersistedFabPosition {
  edge: EdgeSide;
  yOffset: number;
}

export interface DraggableAiFabProps {
  isDrawerOpen: boolean;
  hasBottomNav?: boolean;
  hasBottomAction?: boolean;
  isFormScreen?: boolean;
  onOpenChat: () => void;
  onOpenQuickMic: () => void;
}

function getViewportSize(): { vw: number; vh: number } {
  if (typeof window === 'undefined') {
    return { vw: 390, vh: 844 };
  }
  const docEl = typeof document !== 'undefined' ? document.documentElement : null;
  return {
    vw: (docEl && docEl.clientWidth > 0 ? docEl.clientWidth : window.innerWidth) || 390,
    vh: (docEl && docEl.clientHeight > 0 ? docEl.clientHeight : window.innerHeight) || 844,
  };
}

function getEdgeMargin(vw: number): number {
  return vw >= 1024 ? 24 : 16;
}

function getBottomClearance(vw: number, hasBottomNav: boolean, hasBottomAction: boolean): number {
  if (vw >= 1024) {
    return hasBottomAction ? 104 : 80;
  }
  if (hasBottomNav && hasBottomAction) {
    return 216;
  }
  if (hasBottomAction) {
    return 168;
  }
  if (hasBottomNav) {
    return 148;
  }
  return 88;
}

function loadSavedPosition(): PersistedFabPosition | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedFabPosition>;
    if (
      (parsed.edge === 'left' || parsed.edge === 'right') &&
      typeof parsed.yOffset === 'number' &&
      Number.isFinite(parsed.yOffset)
    ) {
      return { edge: parsed.edge, yOffset: parsed.yOffset };
    }
  } catch {
    // ignore corrupted storage
  }
  return null;
}

function savePosition(pos: PersistedFabPosition): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // ignore quota/private mode errors
  }
}

function computeClampedCoordinates(
  edge: EdgeSide,
  desiredY: number,
  pillWidth: number,
  hasBottomNav: boolean,
  hasBottomAction: boolean
): { x: number; y: number } {
  const { vw, vh } = getViewportSize();
  const margin = getEdgeMargin(vw);
  const clearance = getBottomClearance(vw, hasBottomNav, hasBottomAction);
  const maxY = Math.max(MIN_Y, vh - clearance);
  const y = Math.min(Math.max(desiredY, MIN_Y), maxY);
  const maxX = Math.max(margin, vw - pillWidth - margin);
  const x = edge === 'left' ? margin : maxX;
  return { x, y };
}

export const DraggableAiFab: React.FC<DraggableAiFabProps> = ({
  isDrawerOpen,
  hasBottomNav = false,
  hasBottomAction = false,
  isFormScreen = false,
  onOpenChat,
  onOpenQuickMic,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pillSizeRef = useRef<{ width: number; height: number }>({
    width: DEFAULT_PILL_WIDTH,
    height: DEFAULT_PILL_HEIGHT,
  });

  const savedRef = useRef<PersistedFabPosition | null>(loadSavedPosition());
  const edgeRef = useRef<EdgeSide>(savedRef.current?.edge ?? 'right');

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const { vh, vw } = getViewportSize();
    const clearance = getBottomClearance(vw, hasBottomNav, hasBottomAction);
    const desiredY = savedRef.current ? savedRef.current.yOffset : vh - clearance;
    return computeClampedCoordinates(
      edgeRef.current,
      desiredY,
      DEFAULT_PILL_WIDTH,
      hasBottomNav,
      hasBottomAction
    );
  });

  const [isDragging, setIsDragging] = useState(false);
  const [hasMeasured, setHasMeasured] = useState(false);

  const posRef = useRef(pos);
  posRef.current = pos;

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    hasDragged: boolean;
  }>({
    active: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    startPosX: 0,
    startPosY: 0,
    hasDragged: false,
  });

  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);

  const syncToBounds = useCallback(() => {
    const el = containerRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        pillSizeRef.current = {
          width: rect.width,
          height: rect.height || DEFAULT_PILL_HEIGHT,
        };
      }
    }
    const { vw, vh } = getViewportSize();
    const clearance = getBottomClearance(vw, hasBottomNav, hasBottomAction);
    const saved = savedRef.current;
    const desiredY = saved ? saved.yOffset : vh - clearance;
    const next = computeClampedCoordinates(
      edgeRef.current,
      desiredY,
      pillSizeRef.current.width,
      hasBottomNav,
      hasBottomAction
    );
    setPos(next);
    setHasMeasured(true);
  }, [hasBottomAction, hasBottomNav]);

  useLayoutEffect(() => {
    if (isDrawerOpen) return;
    syncToBounds();
    const rafId = window.requestAnimationFrame(() => {
      syncToBounds();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isDrawerOpen, isFormScreen, syncToBounds]);

  useEffect(() => {
    if (typeof window === 'undefined' || isDrawerOpen) return;
    const el = containerRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        if (!dragStateRef.current.active) {
          syncToBounds();
        }
      });
      observer.observe(el);
    }
    const onResize = () => {
      if (!dragStateRef.current.active) {
        syncToBounds();
      }
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [isDrawerOpen, syncToBounds]);

  const dragListenersCleanupRef = useRef<(() => void) | null>(null);

  const cleanupDragListeners = useCallback(() => {
    if (dragListenersCleanupRef.current) {
      dragListenersCleanupRef.current();
      dragListenersCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupDragListeners();
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
      }
    };
  }, [cleanupDragListeners]);

  const finishDrag = useCallback(
    (pointerId: number) => {
      const drag = dragStateRef.current;
      if (!drag.active || drag.pointerId !== pointerId) return;

      const wasDragging = drag.hasDragged;
      drag.active = false;
      drag.pointerId = null;
      drag.hasDragged = false;
      cleanupDragListeners();

      const el = containerRef.current;
      if (el && el.hasPointerCapture?.(pointerId)) {
        try {
          el.releasePointerCapture(pointerId);
        } catch {
          // ignore
        }
      }

      setIsDragging(false);

      if (wasDragging) {
        const { vw, vh } = getViewportSize();
        const width = pillSizeRef.current.width || DEFAULT_PILL_WIDTH;
        const margin = getEdgeMargin(vw);
        const clearance = getBottomClearance(vw, hasBottomNav, hasBottomAction);
        const maxY = Math.max(MIN_Y, vh - clearance);

        const currentCenterX = posRef.current.x + width / 2;
        const snappedEdge: EdgeSide = currentCenterX < vw / 2 ? 'left' : 'right';
        const snappedX = snappedEdge === 'left' ? margin : Math.max(margin, vw - width - margin);
        const snappedY = Math.min(Math.max(posRef.current.y, MIN_Y), maxY);

        edgeRef.current = snappedEdge;
        const persisted: PersistedFabPosition = {
          edge: snappedEdge,
          yOffset: Math.round(snappedY),
        };
        savedRef.current = persisted;
        savePosition(persisted);
        setPos({ x: snappedX, y: snappedY });
        triggerHapticFeedback(15);

        suppressClickRef.current = true;
        if (suppressTimerRef.current !== null) {
          window.clearTimeout(suppressTimerRef.current);
        }
        suppressTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
          suppressTimerRef.current = null;
        }, 120);
      }
    },
    [cleanupDragListeners, hasBottomAction, hasBottomNav]
  );

  const handlePointerMoveShared = useCallback(
    (pointerId: number, clientX: number, clientY: number) => {
      const drag = dragStateRef.current;
      if (!drag.active || drag.pointerId !== pointerId) return;

      const dx = clientX - drag.startClientX;
      const dy = clientY - drag.startClientY;

      if (!drag.hasDragged) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        drag.hasDragged = true;
        suppressClickRef.current = true;
        setIsDragging(true);
        try {
          containerRef.current?.setPointerCapture?.(pointerId);
        } catch {
          // ignore if unsupported in jsdom/headless
        }
      }

      const { vw, vh } = getViewportSize();
      const width = pillSizeRef.current.width || DEFAULT_PILL_WIDTH;
      const margin = getEdgeMargin(vw);
      const clearance = getBottomClearance(vw, hasBottomNav, hasBottomAction);
      const maxX = Math.max(margin, vw - width - margin);
      const maxY = Math.max(MIN_Y, vh - clearance);

      const nextX = Math.min(Math.max(drag.startPosX + dx, margin), maxX);
      const nextY = Math.min(Math.max(drag.startPosY + dy, MIN_Y), maxY);
      setPos({ x: nextX, y: nextY });
    },
    [hasBottomAction, hasBottomNav]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const el = containerRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        pillSizeRef.current = {
          width: rect.width,
          height: rect.height || DEFAULT_PILL_HEIGHT,
        };
      }
    }

    cleanupDragListeners();

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: posRef.current.x,
      startPosY: posRef.current.y,
      hasDragged: false,
    };

    if (typeof window !== 'undefined') {
      const onWinMove = (ev: PointerEvent) => {
        handlePointerMoveShared(ev.pointerId, ev.clientX, ev.clientY);
      };
      const onWinUp = (ev: PointerEvent) => {
        finishDrag(ev.pointerId);
      };
      const onWinCancel = (ev: PointerEvent) => {
        finishDrag(ev.pointerId);
      };
      window.addEventListener('pointermove', onWinMove, { passive: true });
      window.addEventListener('pointerup', onWinUp);
      window.addEventListener('pointercancel', onWinCancel);
      dragListenersCleanupRef.current = () => {
        window.removeEventListener('pointermove', onWinMove);
        window.removeEventListener('pointerup', onWinUp);
        window.removeEventListener('pointercancel', onWinCancel);
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    handlePointerMoveShared(e.pointerId, e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    finishDrag(e.pointerId);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    finishDrag(e.pointerId);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  if (isDrawerOpen) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      data-testid="draggable-ai-fab"
      data-edge={edgeRef.current}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClickCapture={handleClickCapture}
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0) scale(${isDragging ? 1.04 : 1})`,
        opacity: hasMeasured ? 1 : 0,
      }}
      className={`fixed top-0 left-0 z-30 inline-flex min-h-[48px] items-center rounded-full border border-violet-400/55 bg-violet-600 text-white select-none touch-none will-change-transform ${
        isDragging
          ? 'transition-none shadow-[0_16px_36px_rgba(109,40,217,0.5)] cursor-grabbing'
          : 'transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-[0_8px_24px_rgba(109,40,217,0.38)] dark:shadow-[0_10px_28px_rgba(109,40,217,0.5)]'
      }`}
    >
      {/* Indicador visual discreto de arraste */}
      <span
        aria-hidden="true"
        className="pl-2.5 pr-0.5 flex items-center text-white/70 cursor-grab active:cursor-grabbing"
      >
        <SystemIcon name="grip" className="h-3.5 w-3.5 shrink-0" />
      </span>

      {/* Botão principal: Chat IA ou Preencher (em telas de formulário) */}
      <button
        type="button"
        data-testid="floating-ai-assistant-button"
        aria-label={
          isFormScreen
            ? 'Preencher campos com Assistente IA por texto, áudio ou foto'
            : 'Abrir Chat com IA por texto, áudio ou foto'
        }
        title={isFormScreen ? 'Preencher tela com IA' : 'Assistente IA (Texto, Áudio ou Foto)'}
        onClick={() => {
          if (suppressClickRef.current) return;
          triggerHapticFeedback(15);
          onOpenChat();
        }}
        className="inline-flex min-h-[48px] items-center gap-1.5 pl-1 pr-3 py-2 text-sm font-semibold text-white hover:bg-violet-500/80 active:bg-violet-700/80 active:scale-[0.96] transition-tactile touch-manipulation rounded-l-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      >
        <SystemIcon name="sparkles" className="h-4 w-4 shrink-0" />
        <span className="whitespace-nowrap">{isFormScreen ? 'Preencher' : 'Chat IA'}</span>
      </button>

      {/* Divisor vertical hairline 1px */}
      <span aria-hidden="true" className="h-6 w-px bg-white/25 shrink-0" />

      {/* Atalho 1-toque para gravação direta (Dirty-Hand UX) */}
      <button
        type="button"
        data-testid="floating-ai-quick-mic-button"
        aria-label="Falar agora com a IA (gravação direta)"
        title="1 toque para gravar áudio"
        onClick={() => {
          if (suppressClickRef.current) return;
          triggerHapticFeedback(20);
          onOpenQuickMic();
        }}
        className="inline-flex min-h-[48px] min-w-[46px] items-center justify-center px-3 py-2 text-white hover:bg-violet-500/80 active:bg-violet-700/80 active:scale-[0.94] transition-tactile touch-manipulation rounded-r-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      >
        <SystemIcon name="mic" className="h-4 w-4 shrink-0" />
      </button>
    </div>
  );
};
