import React, { useEffect, useRef } from 'react';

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

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !preventBackdropClose) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose, preventBackdropClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      aria-label={!ariaLabelledBy ? (title || 'Modal de confirmação') : undefined}
      data-testid={testId}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center animate-spring-fade"
    >
      {/* Backdrop semi-transparente com blur suave */}
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity"
        onClick={() => {
          if (!preventBackdropClose) {
            onClose();
          }
        }}
        aria-hidden="true"
      />

      {/* Conteúdo do Bottom Sheet / Drawer */}
      <div
        ref={sheetRef}
        className={`relative z-10 w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border-2 border-border-strong bg-surface-card p-5 pb-safe shadow-2xl animate-spring-up ${className}`}
      >
        {/* Pílula de arraste indicadora de gesto iOS */}
        {showDragHandle && (
          <div className="flex justify-center -mt-2 pb-3" aria-hidden="true">
            <div className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-600" />
          </div>
        )}

        {title && (
          <h2 className="text-xl font-bold text-ink-primary mb-3">
            {title}
          </h2>
        )}

        {children}
      </div>
    </div>
  );
};
