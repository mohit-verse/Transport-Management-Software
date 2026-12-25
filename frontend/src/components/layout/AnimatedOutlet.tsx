import { cloneElement, isValidElement } from 'react';
import { useLocation, useOutlet } from 'react-router';
import { AnimatePresence, m } from 'motion/react';
import { pageVariants } from '../../lib/motion';

export function AnimatedOutlet() {
  const location = useLocation();
  const outlet = useOutlet();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={location.pathname}
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        style={{ willChange: 'transform, opacity' }}
        className="h-full"
      >
        {isValidElement(outlet) ? cloneElement(outlet, { key: location.pathname }) : outlet}
      </m.div>
    </AnimatePresence>
  );
}
