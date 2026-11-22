import React, { useId, useState } from 'react';
import { normalizeLicensePlate } from '../utils/format';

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
        className="block text-lg font-semibold text-ink-primary"
      >
        {label}{' '}
        {optionalLabel && (
          <span className="text-xs-safe font-medium text-ink-secondary">
            ({optionalLabel})
          </span>
        )}
      </label>

      <div className="relative flex items-center">
        {leftAddon && (
          <div className="pointer-events-none absolute left-3.5 flex items-center text-lg font-bold text-ink-secondary">
            {leftAddon}
          </div>
        )}
        <input
          id={inputId}
          disabled={disabled}
          aria-invalid={hasError}
          aria-describedby={hasError ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
          className={`min-h-[56px] w-full rounded-xl px-4 py-3 text-lg font-medium text-ink-primary placeholder:text-ink-disabled focus:outline-none focus:ring-4 ${
            leftAddon ? 'pl-12' : ''
          } ${rightAddon ? 'pr-24' : ''} ${
            hasError
              ? 'border-2 border-status-danger-border bg-red-50 focus:border-status-danger-border focus:ring-red-200'
              : 'border-2 border-border bg-surface-card focus:border-brand-primary focus:ring-blue-200'
          } ${
            disabled ? 'cursor-not-allowed bg-surface-muted text-ink-secondary' : ''
          } ${className}`}
          {...rest}
          onFocus={handleFocus}
        />
        {rightAddon && (
          <div className="absolute right-2 flex items-center">{rightAddon}</div>
        )}
      </div>

      {helperText && !hasError && (
        <p id={`${inputId}-helper`} className="text-xs-safe font-medium text-ink-secondary">{helperText}</p>
      )}

      {hasError && (
        <p
          role="alert"
          id={`${inputId}-error`}
          data-testid={errorTestId}
          className="flex items-center gap-1.5 text-xs-safe font-semibold text-status-danger-text"
        >
          <span aria-hidden="true">[!]</span>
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
          className="min-h-[48px] min-w-[48px] rounded-lg px-3 text-xs-safe font-bold text-brand-primary hover:bg-brand-light focus:outline-none focus:ring-2 focus:ring-brand-primary"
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
        <label htmlFor={inputId} className="block text-lg font-semibold text-ink-primary">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 text-xl"
        >
          🔍
        </span>
        <input
          id={inputId}
          type="search"
          data-testid={inputTestId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={label || 'Buscar'}
          className="min-h-[56px] w-full rounded-xl border-2 border-border-strong bg-surface-card py-3 pl-11 pr-24 text-lg font-medium text-ink-primary placeholder:text-ink-disabled focus:border-brand-primary focus:outline-none focus:ring-4 focus:ring-blue-200"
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
            className="absolute right-2 min-h-[48px] min-w-[48px] rounded-lg px-2.5 text-xs-safe font-bold text-ink-secondary hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-brand-primary"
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
      className={`font-mono text-2xl font-bold uppercase tracking-wider ${className}`}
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
      />
      {quickChips && quickChips.length > 0 && (
        <div className="space-y-1">
          <span className="block text-xs-safe font-medium text-ink-secondary">
            Toque rápido:
          </span>
          <div className="flex flex-wrap gap-2">
            {quickChips.map((chip) => (
              <button
                key={chip.value}
                type="button"
                data-testid={chip.testId}
                onClick={() => onChange(chip.value)}
                className="min-h-[48px] rounded-xl border-2 border-border-strong bg-surface-card px-3.5 py-2 text-base font-semibold text-ink-primary active:bg-brand-light active:border-brand-primary"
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
