import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'whatsapp';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  loadingText?: string;
  fullWidth?: boolean;
  size?: 'default' | 'lg';
  leftIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  isLoading = false,
  loadingText,
  fullWidth = false,
  size = 'lg',
  leftIcon,
  disabled,
  children,
  className = '',
  type = 'button',
  ...rest
}) => {
  const isDisabled = Boolean(disabled || isLoading);

  const heightClass =
    size === 'lg'
      ? 'min-h-[50px] px-4 py-2.5 text-base font-semibold tracking-tight'
      : 'min-h-[48px] px-3.5 py-2 text-sm font-medium';
  const widthClass = fullWidth ? 'w-full' : '';

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-brand-primary text-white border border-brand-primary shadow-sm hover:bg-brand-primary-pressed hover:-translate-y-[0.5px] active:bg-brand-primary-pressed active:translate-y-0 active:scale-[0.96] dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100 dark:hover:bg-white dark:active:bg-zinc-200',
    secondary:
      'bg-surface-card text-ink-primary border border-border-strong shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.3)] hover:bg-surface-muted hover:-translate-y-[0.5px] active:bg-surface-muted active:translate-y-0 active:border-zinc-400 dark:active:border-zinc-500 active:scale-[0.96]',
    danger:
      'bg-status-danger-solid text-white border border-status-danger-solid shadow-sm hover:bg-red-700 hover:-translate-y-[0.5px] active:bg-red-800 active:translate-y-0 active:scale-[0.96]',
    whatsapp:
      'bg-whatsapp text-white border border-whatsapp shadow-sm hover:bg-whatsapp-pressed hover:-translate-y-[0.5px] active:bg-whatsapp-pressed active:translate-y-0 active:scale-[0.96]',
  };

  const disabledClasses =
    'disabled:bg-surface-muted disabled:text-ink-disabled disabled:border-border disabled:shadow-none disabled:cursor-not-allowed disabled:translate-y-0 disabled:scale-100 disabled:active:scale-100 dark:disabled:bg-surface-muted dark:disabled:text-ink-disabled dark:disabled:border-border';

  const loadingClasses = isLoading ? 'cursor-wait opacity-95' : '';

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg transition-tactile select-none touch-manipulation will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface-bg ${heightClass} ${widthClass} ${variantClasses[variant]} ${disabledClasses} ${loadingClasses} ${className}`}
      {...rest}
    >
      {isLoading ? (
        <>
          <span
            aria-hidden="true"
            className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          <span>{loadingText || children}</span>
        </>
      ) : (
        <>
          {leftIcon && <span aria-hidden="true" className="inline-flex items-center">{leftIcon}</span>}
          <span>{children}</span>
        </>
      )}
    </button>
  );
};
