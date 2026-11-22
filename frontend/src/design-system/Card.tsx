import React from 'react';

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

  const interactiveClasses = interactive
    ? 'cursor-pointer active:bg-brand-light active:border-brand-primary transition-transform duration-150 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-[0.99] touch-manipulation focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400'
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
      className={`rounded-xl border-2 border-border bg-surface-card p-4 shadow-sm ${interactiveClasses} ${className}`}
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
  icon = '🔍',
  title,
  description,
  action,
  secondaryAction,
  testId,
}) => {
  return (
    <div
      data-testid={testId}
      className="rounded-xl border-2 border-dashed border-border bg-surface-card p-6 text-center space-y-4"
    >
      <div className="text-3xl" aria-hidden="true">
        {icon}
      </div>
      <div className="space-y-1">
        <h3 className="text-xl font-bold text-ink-primary">{title}</h3>
        <p className="text-base text-ink-secondary">{description}</p>
      </div>
      {action && <div className="pt-2">{action}</div>}
      {secondaryAction && <div>{secondaryAction}</div>}
    </div>
  );
};
