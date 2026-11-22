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

  const heightClass = size === 'lg' ? 'min-h-[56px] px-5 py-3 text-lg' : 'min-h-[48px] px-4 py-2.5 text-base';
  const widthClass = fullWidth ? 'w-full' : '';

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-brand-primary text-white border-2 border-transparent shadow-md font-bold active:bg-brand-primary-pressed active:scale-[0.96] active:shadow-sm',
    secondary:
      'bg-surface-card text-ink-primary border-2 border-border-strong font-semibold active:bg-brand-light active:border-brand-primary active:scale-[0.96] active:shadow-none',
    danger:
      'bg-status-danger-solid text-white border-2 border-transparent shadow-md font-bold active:bg-red-800 active:scale-[0.96] active:shadow-sm',
    whatsapp:
      'bg-whatsapp text-white border-2 border-transparent shadow-md font-bold active:bg-whatsapp-pressed active:scale-[0.96] active:shadow-sm',
  };

  const disabledClasses =
    'disabled:bg-surface-muted disabled:text-ink-disabled disabled:border-border disabled:shadow-none disabled:cursor-not-allowed disabled:scale-100 disabled:active:scale-100';

  const loadingClasses = isLoading ? 'cursor-wait opacity-95' : '';

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading}
      className={`inline-flex items-center justify-center gap-2.5 rounded-xl transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] select-none touch-manipulation will-change-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${heightClass} ${widthClass} ${variantClasses[variant]} ${disabledClasses} ${loadingClasses} ${className}`}
      {...rest}
    >
      {isLoading ? (
        <>
          <span
            aria-hidden="true"
            className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          <span>{loadingText || children}</span>
        </>
      ) : (
        <>
          {leftIcon && <span aria-hidden="true">{leftIcon}</span>}
          <span>{children}</span>
        </>
      )}
    </button>
  );
};
