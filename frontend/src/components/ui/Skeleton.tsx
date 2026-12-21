import React from 'react';
import { cn } from '../../utils/utils';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('skeleton-shimmer rounded-md', className)} aria-hidden="true" />
);

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({ rows = 6, cols = 5 }) => (
  <div role="status" aria-label="Loading" className="overflow-hidden rounded-xl border border-gray-200 bg-white">
    <div className="border-b border-gray-200 bg-[#F9FAFB] px-6 py-3.5">
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonBlock key={i} className="h-3.5 w-20" />
        ))}
      </div>
    </div>
    <div className="divide-y divide-gray-100">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="px-6 py-4">
          <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((_, c) => (
              <SkeletonBlock
                key={c}
                className={cn('h-4', c === 0 ? 'w-32' : c === cols - 1 ? 'w-12 ml-auto' : 'w-24')}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const DetailSkeleton: React.FC = () => (
  <div role="status" aria-label="Loading" className="space-y-6 animate-fade-in">
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-xl border border-gray-200 bg-white p-5 space-y-3">
          <SkeletonBlock className="h-3.5 w-24" />
          <SkeletonBlock className="h-7 w-36" />
          <SkeletonBlock className="h-3 w-28" />
        </div>
      ))}
    </div>
    <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-4">
      <SkeletonBlock className="h-5 w-44" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2">
            <SkeletonBlock className="h-3 w-20" />
            <SkeletonBlock className="h-5 w-48" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const FormSkeleton: React.FC = () => (
  <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-6 animate-fade-in">
    <SkeletonBlock className="h-5 w-40" />
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="space-y-2">
          <SkeletonBlock className="h-3.5 w-24" />
          <SkeletonBlock className="h-10 w-full rounded-lg" />
        </div>
      ))}
    </div>
  </div>
);
