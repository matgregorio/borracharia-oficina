import React from 'react';
import { SystemIcon } from './Icons';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  interactive = false,
  className = '',
  children,
  onClick,
  onKeyDown,
  role,
  tabIndex,
  ...rest
}) => {
  const isKeyboardInteractive = interactive && Boolean(onClick);
  const isTactile = interactive || Boolean(onClick);

  const interactiveClasses = isTactile
    ? 'cursor-pointer hover:border-border-strong hover:shadow-sm dark:hover:shadow-[0_4px_14px_rgba(0,0,0,0.45)] active:bg-surface-muted/60 transition-tactile active:scale-[0.99] touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent'
    : '';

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

  return (
    <div
      role={role ?? (isKeyboardInteractive ? 'button' : undefined)}
      tabIndex={tabIndex ?? (isKeyboardInteractive ? 0 : undefined)}
      onClick={onClick}
      onKeyDown={isKeyboardInteractive || onKeyDown ? handleKeyDown : undefined}
      className={`rounded-lg border border-border bg-surface-card p-4 shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] ${interactiveClasses} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

export interface EmptyStateProps {
  icon?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  testId?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'search',
  title,
  description,
  action,
  secondaryAction,
  testId,
}) => {
  const resolvedIcon = icon && icon.trim().length > 0 ? icon : 'search';

  return (
    <div
      data-testid={testId}
      className="rounded-lg border border-dashed border-border-strong bg-surface-card p-6 text-center space-y-3 shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)] animate-page-enter"
    >
      <div
        className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-muted text-ink-secondary shadow-[0_1px_2px_rgba(9,9,11,0.04)] dark:shadow-none animate-empty-float"
        aria-hidden="true"
      >
        <SystemIcon name={resolvedIcon} className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-semibold text-ink-primary tracking-tight">{title}</h3>
        <p className="text-sm text-ink-secondary max-w-md mx-auto leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2">{action}</div>}
      {secondaryAction && <div>{secondaryAction}</div>}
    </div>
  );
};
