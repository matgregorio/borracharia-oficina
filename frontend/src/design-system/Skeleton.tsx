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
      className={`bg-slate-200 animate-shimmer ${width} ${height} ${rounded} ${className}`}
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
      className={`rounded-2xl border-2 border-slate-200 bg-surface-card p-5 space-y-4 ${className}`}
    >
      <div className="flex items-center justify-between">
        <Skeleton width="w-1/3" height="h-6" />
        <Skeleton width="w-12" height="h-6" rounded="rounded-full" />
      </div>
      <Skeleton width="w-1/2" height="h-9" />
      <SkeletonText lines={2} />
    </div>
  );
};
