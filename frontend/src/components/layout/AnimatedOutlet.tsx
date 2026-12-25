import { cloneElement, isValidElement } from 'react';
import { useLocation, useOutlet } from 'react-router';
import { AnimatePresence, m } from 'motion/react';
import { pageVariants } from '../../lib/motion';

function getTopLevelRouteKey(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return 'root';
  if (segments[0] === 'settings' && segments[1]) {
    return `${segments[0]}/${segments[1]}`;
  }
  return segments[0];
}

export function AnimatedOutlet() {
  const location = useLocation();
  const outlet = useOutlet();
  const routeKey = getTopLevelRouteKey(location.pathname);

  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={routeKey}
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
