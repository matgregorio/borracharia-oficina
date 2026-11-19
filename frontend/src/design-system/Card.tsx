import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  interactive = false,
  className = '',
  children,
  ...rest
}) => {
  const interactiveClasses = interactive
    ? 'cursor-pointer active:bg-brand-light active:border-brand-primary transition-colors'
    : '';

  return (
    <div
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
