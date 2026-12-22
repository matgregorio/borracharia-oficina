import React from 'react';

export interface SkeletonProps {
  className?: string;
  width?: string;
  height?: string;
  rounded?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  width = 'w-full',
  height = 'h-5',
  rounded = 'rounded-lg',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`bg-surface-muted animate-shimmer ${width} ${height} ${rounded} ${className}`}
    />
  );
};

export const SkeletonText: React.FC<{ lines?: number; className?: string }> = ({
  lines = 3,
  className = '',
}) => {
  return (
    <div aria-hidden="true" className={`space-y-2.5 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={`skeleton-line-${i}`}
          height="h-4"
          width={i === lines - 1 ? 'w-2/3' : 'w-full'}
        />
      ))}
    </div>
  );
};

export const SkeletonCard: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`rounded-lg border border-border bg-surface-card p-4 space-y-3 shadow-[0_1px_2px_rgba(9,9,11,0.03)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.35)] ${className}`}
    >
      <div className="flex items-center justify-between">
        <Skeleton width="w-1/3" height="h-5" />
        <Skeleton width="w-12" height="h-5" rounded="rounded-md" />
      </div>
      <Skeleton width="w-1/2" height="h-7" />
      <SkeletonText lines={2} />
    </div>
  );
};

export const RouteLoadingFallback: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      data-testid="route-loading-fallback"
      aria-busy="true"
      aria-label="Carregando conteúdo"
      className={`space-y-4 ${className}`}
    >
      <div
        aria-hidden="true"
        className="h-1 w-full overflow-hidden rounded-full bg-surface-muted"
      >
        <div className="h-full w-full rounded-full bg-brand-accent/80 animate-route-indeterminate" />
      </div>

      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div className="space-y-2 flex-1">
          <Skeleton width="w-40" height="h-6" />
          <Skeleton width="w-56" height="h-4" />
        </div>
        <Skeleton width="w-24" height="h-9" rounded="rounded-lg" />
      </div>

      <div className="space-y-3">
        <div className="animate-card-enter" style={{ animationDelay: '0ms' }}>
          <SkeletonCard />
        </div>
        <div className="animate-card-enter" style={{ animationDelay: '60ms' }}>
          <SkeletonCard />
        </div>
        <div className="animate-card-enter" style={{ animationDelay: '120ms' }}>
          <SkeletonCard />
        </div>
      </div>
    </div>
  );
};
