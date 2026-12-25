import { type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { POPOVER_TRANSITION } from '../../lib/motion';
import { cn } from '../../utils/utils';

export type PopoverOrigin =
  | 'top-left'
  | 'top-right'
  | 'top'
  | 'bottom-left'
  | 'bottom-right'
  | 'bottom';

const ORIGIN_CLASS: Record<PopoverOrigin, string> = {
  'top-left': 'origin-top-left',
  'top-right': 'origin-top-right',
  top: 'origin-top',
  'bottom-left': 'origin-bottom-left',
  'bottom-right': 'origin-bottom-right',
  bottom: 'origin-bottom',
};

export interface MacPopoverProps {
  isOpen: boolean;
  children: ReactNode;
  origin?: PopoverOrigin;
  className?: string;
  style?: CSSProperties;
  role?: string;
  ariaLabel?: string;
}

export function MacPopover({
  isOpen,
  children,
  origin = 'top-right',
  className,
  style,
  role,
  ariaLabel,
}: MacPopoverProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          role={role}
          aria-label={ariaLabel}
          initial={{ opacity: 0, scale: 0.95, y: origin.startsWith('bottom') ? 4 : -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: origin.startsWith('bottom') ? 2 : -2 }}
          transition={POPOVER_TRANSITION}
          style={{ willChange: 'transform, opacity', ...style }}
          className={cn(
            ORIGIN_CLASS[origin],
            'rounded-3xl border border-[#E4E4E4] bg-white/95',
            className
          )}
        >
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}
