import { type ReactNode } from 'react';
import { m, type HTMLMotionProps } from 'motion/react';
import { APPLE_EASE, SNAPPY_SPRING } from '../../lib/motion';
import { cn } from '../../utils/utils';

export interface TactileButtonProps extends HTMLMotionProps<'button'> {
  children: ReactNode;
}

export function TactileButton({ children, className, type = 'button', ...props }: TactileButtonProps) {
  return (
    <m.button
      type={type}
      whileTap={{ scale: 0.97 }}
      transition={SNAPPY_SPRING}
      className={cn('cursor-pointer', className)}
      {...props}
    >
      {children}
    </m.button>
  );
}

export interface SidebarActivePillProps {
  /**
   * Shared identifier for layoutId animation when upgraded to domMax.
   * Under domAnimation (strict, lightweight 8GB target), animates via GPU transform/opacity only.
   */
  layoutId?: string;
  className?: string;
}

export function SidebarActivePill({ className }: SidebarActivePillProps) {
  return (
    <m.span
      aria-hidden="true"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={SNAPPY_SPRING}
      style={{ willChange: 'transform, opacity' }}
      className={cn('pointer-events-none absolute inset-0 rounded-[inherit] bg-[#111111]', className)}
    />
  );
}

export interface SubtleCardEntranceProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

export function SubtleCardEntrance({ children, className, delay = 0 }: SubtleCardEntranceProps) {
  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay: Math.min(delay, 0.12), ease: APPLE_EASE }}
      style={{ willChange: 'transform, opacity' }}
      className={className}
    >
      {children}
    </m.div>
  );
}
