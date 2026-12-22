import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface BottomSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  ariaLabelledBy?: string;
  children: React.ReactNode;
  showDragHandle?: boolean;
  preventBackdropClose?: boolean;
  className?: string;
  testId?: string;
}

const DISMISS_DISTANCE_PX = 88;
const DISMISS_VELOCITY_PX_MS = 0.55;
const MIN_FLICK_DISTANCE_PX = 32;

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.closest('[inert]')) return false;
    if (el.tabIndex < 0) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    return true;
  });
}

export const BottomSheetModal: React.FC<BottomSheetModalProps> = ({
  isOpen,
  onClose,
  title,
  ariaLabelledBy,
  children,
  showDragHandle = true,
  preventBackdropClose = false,
  className = '',
  testId = 'bottom-sheet-modal',
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startY: number;
    startTime: number;
    lastY: number;
    pointerId: number | null;
  }>({
    active: false,
    startY: 0,
    startTime: 0,
    lastY: 0,
    pointerId: null,
  });

  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setDragOffsetY(0);
      setIsDragging(false);
      dragStateRef.current.active = false;
      return;
    }

    const activeElement =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const sheetEl = sheetRef.current;

    if (activeElement && (!sheetEl || !sheetEl.contains(activeElement))) {
      previousActiveElementRef.current = activeElement;
    }

    if (sheetEl && !sheetEl.contains(document.activeElement)) {
      const focusables = getFocusableElements(sheetEl);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
      } else {
        sheetEl.focus({ preventScroll: true });
      }
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalOverflow;
      const prevEl = previousActiveElementRef.current;
      previousActiveElementRef.current = null;
      if (prevEl && prevEl.isConnected) {
        prevEl.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !preventBackdropClose) {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab') {
        const container = sheetRef.current;
        if (!container) return;

        const focusables = getFocusableElements(container);
        if (focusables.length === 0) {
          event.preventDefault();
          container.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;

        if (event.shiftKey) {
          if (!active || active === first || !container.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !container.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, preventBackdropClose]);

  const startDrag = useCallback((clientY: number, pointerId: number | null = null) => {
    dragStateRef.current = {
      active: true,
      startY: clientY,
      startTime: performance.now(),
      lastY: clientY,
      pointerId,
    };
    setIsDragging(true);
  }, []);

  const moveDrag = useCallback(
    (clientY: number) => {
      const state = dragStateRef.current;
      if (!state.active) return;

      state.lastY = clientY;
      const rawDelta = clientY - state.startY;

      if (rawDelta < 0) {
        // Resistência elástica sutil ao puxar para cima (estilo Vaul / iOS Sheet)
        setDragOffsetY(Math.max(-18, rawDelta * 0.16));
      } else if (preventBackdropClose) {
        // Bloqueado: aplica resistência elástica forte sem permitir fechamento
        setDragOffsetY(Math.min(36, rawDelta * 0.18));
      } else {
        setDragOffsetY(rawDelta);
      }
    },
    [preventBackdropClose]
  );

  const endDrag = useCallback(() => {
    const state = dragStateRef.current;
    if (!state.active) return;

    const deltaY = state.lastY - state.startY;
    const elapsedMs = Math.max(1, performance.now() - state.startTime);
    const velocity = deltaY / elapsedMs;

    state.active = false;
    state.pointerId = null;
    setIsDragging(false);

    const shouldDismiss =
      !preventBackdropClose &&
      (deltaY >= DISMISS_DISTANCE_PX ||
        (velocity >= DISMISS_VELOCITY_PX_MS && deltaY >= MIN_FLICK_DISTANCE_PX));

    if (shouldDismiss) {
      setDragOffsetY(0);
      onClose();
      return;
    }

    setDragOffsetY(0);
  }, [onClose, preventBackdropClose]);

  const handleDragHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    startDrag(e.clientY, e.pointerId);
  };

  const handleDragHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    if (
      dragStateRef.current.pointerId !== null &&
      e.pointerId !== dragStateRef.current.pointerId
    ) {
      return;
    }
    moveDrag(e.clientY);
  };

  const handleDragHandlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
    endDrag();
  };

  const handleSheetTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dragStateRef.current.active || e.touches.length !== 1) return;
    const scrollTop = sheetRef.current?.scrollTop ?? 0;
    if (scrollTop <= 0) {
      startDrag(e.touches[0].clientY, null);
    }
  };

  const handleSheetTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || e.touches.length !== 1) return;
    const deltaY = e.touches[0].clientY - dragStateRef.current.startY;
    if (deltaY > 0) {
      moveDrag(e.touches[0].clientY);
    }
  };

  const handleSheetTouchEnd = () => {
    if (!dragStateRef.current.active) return;
    endDrag();
  };

  if (!isOpen) return null;

  const backdropOpacity =
    dragOffsetY > 0 ? Math.max(0.18, 1 - dragOffsetY / 320) : 1;

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      aria-label={!ariaLabelledBy ? title || 'Modal de confirmação' : undefined}
      data-testid={testId}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center animate-spring-fade"
    >
      {/* Backdrop semi-transparente com blur suave e atenuação proporcional ao swipe */}
      <div
        data-testid="bottom-sheet-backdrop"
        className="fixed inset-0 bg-zinc-950/60 dark:bg-black/75 backdrop-blur-sm transition-opacity duration-150"
        style={{
          opacity: backdropOpacity,
          WebkitBackdropFilter: 'blur(4px)',
          backdropFilter: 'blur(4px)',
        }}
        onClick={() => {
          if (!preventBackdropClose) {
            onClose();
          }
        }}
        aria-hidden="true"
      />

      {/* Conteúdo do Bottom Sheet / Drawer com física GPU 60/120fps */}
      <div
        ref={sheetRef}
        tabIndex={-1}
        onTouchStart={handleSheetTouchStart}
        onTouchMove={handleSheetTouchMove}
        onTouchEnd={handleSheetTouchEnd}
        onTouchCancel={handleSheetTouchEnd}
        style={{
          transform:
            dragOffsetY !== 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
          transition: isDragging
            ? 'none'
            : 'transform 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className={`relative z-10 w-full max-w-lg max-h-[92vh] max-h-[92dvh] supports-[height:100dvh]:max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-border bg-surface-card p-5 pb-safe shadow-2xl dark:shadow-[0_18px_48px_rgba(0,0,0,0.65)] dark:ring-1 dark:ring-white/[0.06] will-change-transform focus:outline-none ${
          dragOffsetY === 0 && !isDragging ? 'animate-spring-up' : ''
        } ${className}`}
      >
        {/* Pílula de arraste tátil iOS (swipe-to-dismiss) */}
        {showDragHandle && (
          <div
            data-testid="bottom-sheet-drag-handle"
            onPointerDown={handleDragHandlePointerDown}
            onPointerMove={handleDragHandlePointerMove}
            onPointerUp={handleDragHandlePointerEnd}
            onPointerCancel={handleDragHandlePointerEnd}
            className="flex justify-center items-center -mt-2 mb-2 min-h-[28px] touch-none cursor-grab active:cursor-grabbing select-none"
            aria-hidden="true"
          >
            <div
              className={`h-1.5 w-10 rounded-full transition-tactile ${
                isDragging
                  ? 'scale-x-[1.2] bg-zinc-400 dark:bg-zinc-500'
                  : 'scale-x-100 bg-border-strong dark:bg-zinc-600'
              }`}
            />
          </div>
        )}

        {title && (
          <h2 className="text-lg font-semibold text-ink-primary tracking-tight mb-3">
            {title}
          </h2>
        )}

        {children}
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalNode, document.body);
  }

  return modalNode;
};
