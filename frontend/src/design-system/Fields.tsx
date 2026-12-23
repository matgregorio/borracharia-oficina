import React, { useId, useState } from 'react';
import { normalizeLicensePlate } from '../utils/format';
import { SystemIcon } from './Icons';

export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  optionalLabel?: string;
  helperText?: string;
  error?: string | null;
  errorTestId?: string;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
}

export const TextField: React.FC<TextFieldProps> = ({
  label,
  optionalLabel,
  helperText,
  error,
  errorTestId,
  leftAddon,
  rightAddon,
  id,
  className = '',
  disabled,
  ...rest
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const hasError = Boolean(error);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    try {
      e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {
      // Ignora ambientes sem suporte a scrollIntoView
    }
    rest.onFocus?.(e);
  };

  return (
    <div className="w-full space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-ink-primary tracking-tight"
      >
        {label}{' '}
        {optionalLabel && (
          <span className="text-xs font-normal text-ink-secondary">
            ({optionalLabel})
          </span>
        )}
      </label>

      <div className="relative flex items-center">
        {leftAddon && (
          <div className="pointer-events-none absolute left-3 flex items-center text-sm font-mono font-semibold text-ink-secondary">
            {leftAddon}
          </div>
        )}
        <input
          id={inputId}
          disabled={disabled}
          aria-invalid={hasError}
          aria-describedby={hasError ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
          className={`min-h-[48px] w-full rounded-lg px-3.5 py-2.5 text-[16px] sm:text-sm font-normal text-ink-primary shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.25)] dark:[color-scheme:dark] placeholder:text-ink-disabled transition-colors focus:outline-none focus:ring-2 ${
            leftAddon ? 'pl-10' : ''
          } ${rightAddon ? 'pr-24' : ''} ${
            hasError
              ? 'border border-status-danger-solid bg-status-danger-bg/50 focus:border-status-danger-solid focus:ring-red-500/20 dark:focus:ring-red-500/30'
              : 'border border-border-strong bg-surface-card hover:border-zinc-400 dark:hover:border-zinc-500 focus:border-brand-primary dark:focus:border-brand-accent focus:ring-brand-primary/15 dark:focus:ring-brand-accent/25'
          } ${
            disabled ? 'cursor-not-allowed bg-surface-muted text-ink-secondary opacity-75' : ''
          } ${className}`}
          {...rest}
          onFocus={handleFocus}
        />
        {rightAddon && (
          <div className="absolute right-1.5 flex items-center">{rightAddon}</div>
        )}
      </div>

      {helperText && !hasError && (
        <p id={`${inputId}-helper`} className="text-xs text-ink-secondary">{helperText}</p>
      )}

      {hasError && (
        <p
          role="alert"
          id={`${inputId}-error`}
          data-testid={errorTestId}
          className="flex items-center gap-1.5 text-xs font-medium text-status-danger-text"
        >
          <SystemIcon name="alert-triangle" className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};

export interface PasswordInputProps extends Omit<TextFieldProps, 'type' | 'rightAddon'> {
  toggleTestId?: string;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  toggleTestId = 'login-password-toggle',
  ...props
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      rightAddon={
        <button
          type="button"
          data-testid={toggleTestId}
          onClick={() => setVisible((v) => !v)}
          className="min-h-[40px] min-w-[48px] rounded-md px-2.5 text-xs font-semibold text-ink-secondary transition-tactile active:scale-[0.95] touch-manipulation hover:bg-surface-muted hover:text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-accent"
        >
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      }
    />
  );
};

export interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  clearTestId?: string;
  inputTestId?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  label,
  value,
  onChange,
  onClear,
  clearTestId,
  inputTestId,
  placeholder = 'Placa (ABC1D23) ou nome do cliente',
  id,
  ...rest
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    try {
      e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch {
      // Ignora ambientes sem suporte a scrollIntoView
    }
    rest.onFocus?.(e);
  };

  return (
    <div className="w-full space-y-1.5" role="search">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 text-ink-secondary"
        >
          <SystemIcon name="search" className="h-4 w-4" />
        </span>
        <input
          id={inputId}
          type="search"
          data-testid={inputTestId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={label || 'Buscar'}
          className="min-h-[48px] w-full rounded-lg border border-border-strong bg-surface-card py-2.5 pl-10 pr-20 text-[16px] sm:text-sm font-normal text-ink-primary shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.25)] dark:[color-scheme:dark] placeholder:text-ink-disabled transition-colors hover:border-zinc-400 dark:hover:border-zinc-500 focus:border-brand-primary dark:focus:border-brand-accent focus:outline-none focus:ring-2 focus:ring-brand-primary/15 dark:focus:ring-brand-accent/25"
          {...rest}
          onFocus={handleFocus}
        />
        {value.length > 0 && (
          <button
            type="button"
            data-testid={clearTestId}
            onClick={() => {
              onChange('');
              onClear?.();
            }}
            aria-label="Limpar busca"
            className="absolute right-1.5 min-h-[40px] min-w-[48px] rounded-md px-2.5 text-xs font-semibold text-ink-secondary transition-tactile active:scale-[0.95] touch-manipulation hover:bg-surface-muted hover:text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-accent"
          >
            Limpar
          </button>
        )}
      </div>
    </div>
  );
};

export interface PlateInputProps extends Omit<TextFieldProps, 'onChange' | 'value'> {
  value: string;
  onChange: (normalizedPlate: string) => void;
}

export const PlateInput: React.FC<PlateInputProps> = ({ value, onChange, className = '', ...rest }) => {
  return (
    <TextField
      {...rest}
      value={value}
      onChange={(e) => onChange(normalizeLicensePlate(e.target.value))}
      autoCapitalize="characters"
      autoCorrect="off"
      spellCheck={false}
      maxLength={10}
      className={`font-mono text-lg font-bold uppercase tracking-widest ${className}`}
    />
  );
};

export interface MoneyInputProps extends Omit<TextFieldProps, 'onChange' | 'value' | 'leftAddon'> {
  value: string;
  onChange: (value: string) => void;
  quickChips?: { label: string; value: string; testId?: string }[];
}

export const MoneyInput: React.FC<MoneyInputProps> = ({
  value,
  onChange,
  quickChips,
  ...rest
}) => {
  return (
    <div className="space-y-2">
      <TextField
        {...rest}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode="decimal"
        leftAddon="R$"
        className="font-mono tabular-nums"
      />
      {quickChips && quickChips.length > 0 && (
        <div className="space-y-1">
          <span className="block text-xs font-medium text-ink-secondary">
            Valores rápidos:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {quickChips.map((chip) => (
              <button
                key={chip.value}
                type="button"
                data-testid={chip.testId}
                onClick={() => onChange(chip.value)}
                className={`min-h-[40px] rounded-md border px-3 py-1.5 font-mono text-xs font-semibold transition-tactile touch-manipulation active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent ${
                  value === chip.value
                    ? 'border-brand-accent bg-brand-accent/10 text-brand-accent dark:border-blue-400/60 dark:bg-blue-500/15 dark:text-blue-300'
                    : 'border-border-strong bg-surface-card text-ink-primary dark:shadow-[0_1px_3px_rgba(0,0,0,0.3)] hover:bg-surface-muted dark:hover:border-zinc-500 active:bg-surface-muted active:border-brand-primary'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
