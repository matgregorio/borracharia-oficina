import React from 'react';
import { SystemIcon } from '../../design-system';
import { triggerHapticFeedback } from '../../utils/format';
import { useTheme } from './ThemeContext';

export interface ThemeToggleButtonProps {
  testId?: string;
  variant?: 'header' | 'surface' | 'sidebar';
  showLabel?: boolean;
  className?: string;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  testId = 'theme-toggle-button',
  variant = 'header',
  showLabel = false,
  className = '',
}) => {
  const { isDark, toggleTheme } = useTheme();

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const origin =
      rect.width > 0 || rect.height > 0
        ? {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          }
        : undefined;

    triggerHapticFeedback(15);
    toggleTheme(origin);
  };

  const labelText = isDark ? 'Modo claro' : 'Modo escuro';
  const ariaLabel = isDark ? 'Ativar modo claro' : 'Ativar modo escuro';

  const variantClass =
    variant === 'sidebar'
      ? 'flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted/70 px-3 py-2 text-xs font-medium text-ink-primary hover:bg-surface-muted active:scale-[0.94] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent'
      : variant === 'surface'
      ? 'min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-card/90 backdrop-blur-md px-2.5 py-1.5 text-xs font-medium text-ink-primary shadow-xs hover:bg-surface-muted active:scale-[0.94] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent'
      : 'min-h-[36px] min-w-[32px] sm:min-w-[36px] inline-flex items-center justify-center rounded-md border border-zinc-800 bg-zinc-900 px-1.5 sm:px-2 text-zinc-200 hover:bg-zinc-800 hover:text-white active:bg-zinc-800 active:scale-[0.94] transition-tactile touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent';

  const iconMorph = (
    <span className="relative flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
      <span
        className={`absolute inset-0 flex items-center justify-center transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
          isDark
            ? 'opacity-100 rotate-0 scale-100 text-amber-400'
            : 'opacity-0 -rotate-90 scale-75 text-amber-400'
        }`}
      >
        <SystemIcon name="sun" className="h-4 w-4" />
      </span>
      <span
        className={`absolute inset-0 flex items-center justify-center transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
          isDark
            ? 'opacity-0 rotate-90 scale-75'
            : 'opacity-100 rotate-0 scale-100'
        }`}
      >
        <SystemIcon name="moon" className="h-4 w-4" />
      </span>
    </span>
  );

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        data-testid={testId}
        aria-label={ariaLabel}
        aria-pressed={isDark}
        title={ariaLabel}
        onClick={handleClick}
        className={`${variantClass} ${className}`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          {iconMorph}
          <span className="truncate">{isDark ? 'Tema Escuro' : 'Tema Claro'}</span>
        </span>
        <span className="shrink-0 rounded-md border border-border bg-surface-card px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
          {isDark ? 'Dark' : 'Light'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel}
      aria-pressed={isDark}
      title={ariaLabel}
      onClick={handleClick}
      className={`${variantClass} ${className}`}
    >
      {iconMorph}
      {showLabel && <span className="whitespace-nowrap">{labelText}</span>}
    </button>
  );
};
