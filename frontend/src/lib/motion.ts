import type { Transition, Variants } from 'motion/react';

export const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export const MAC_POPUP_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SNAPPY_SPRING: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 35,
  mass: 0.6,
};

export const PAGE_TRANSITION: Transition = {
  duration: 0.24,
  ease: APPLE_EASE,
};

export const POPOVER_TRANSITION: Transition = {
  duration: 0.24,
  ease: 'easeOut',
};

export const BACKDROP_TRANSITION: Transition = {
  duration: 0.25,
  ease: 'easeOut',
};

export const macPopupVariants: Variants = {
  initial: {
    opacity: 0,
    scale: 0.94,
    y: 8,
  },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.3, ease: 'easeOut' },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 4,
    transition: { duration: 0.18, ease: 'easeOut' },
  },
};

export const backdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: BACKDROP_TRANSITION,
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.18, ease: 'easeOut' },
  },
};

export const pageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 14,
    scale: 0.992,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: PAGE_TRANSITION,
  },
  exit: {
    opacity: 0,
    y: -6,
    scale: 0.996,
    transition: { duration: 0.12, ease: APPLE_EASE },
  },
};

export const staggerContainerVariants: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.03,
      delayChildren: 0.02,
    },
  },
};

export const staggerItemVariants: Variants = {
  initial: {
    opacity: 0,
    y: 8,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.18, ease: APPLE_EASE },
  },
};
