import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';

interface FlightGeometry {
  startCx: number;
  startCy: number;
  startSize: number;
  startRadius: number;
  targetCx: number;
  targetCy: number;
  dx: number;
  dy: number;
  scale: number;
  hasTarget: boolean;
}

const isTestEnv = () =>
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.MODE === 'test';

const getStartSize = (vw: number) => (vw < 640 ? 128 : 164);

const computeStartRadius = (vw: number, vh: number, cx: number, cy: number) => {
  const maxDx = Math.max(cx, vw - cx);
  const maxDy = Math.max(cy, vh - cy);
  return Math.ceil(Math.hypot(maxDx, maxDy)) + 32;
};

const computeGeometry = (): FlightGeometry => {
  const vw = window.innerWidth || 1440;
  const vh = window.innerHeight || 900;
  const startCx = vw / 2;
  const startCy = vh / 2 - 22;
  const startSize = getStartSize(vw);
  const startRadius = computeStartRadius(vw, vh, startCx, startCy);

  const anchors = Array.from(document.querySelectorAll<HTMLElement>('[data-srl-logo-anchor]'));
  for (const anchor of anchors) {
    const imgEl = anchor.querySelector<HTMLElement>('img') || anchor;
    const rect = imgEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const targetCx = rect.left + rect.width / 2;
      const targetCy = rect.top + rect.height / 2;
      const targetSize = Math.min(rect.width, rect.height);
      return {
        startCx,
        startCy,
        startSize,
        startRadius,
        targetCx,
        targetCy,
        dx: targetCx - startCx,
        dy: targetCy - startCy,
        scale: targetSize / startSize,
        hasTarget: true,
      };
    }
  }

  return {
    startCx,
    startCy,
    startSize,
    startRadius,
    targetCx: startCx,
    targetCy: startCy,
    dx: 0,
    dy: 0,
    scale: 0.72,
    hasTarget: false,
  };
};

const SHARED_EASE = '760ms cubic-bezier(0.22, 1, 0.36, 1)';

export const AppPreloader: React.FC = () => {
  // Always play on both web and native desktop (consistent with MotionConfig reducedMotion="never").
  // Skip only in automated Vitest runs so tests remain instant.
  const [phase, setPhase] = useState<'hold' | 'fly' | 'done'>(() =>
    isTestEnv() ? 'done' : 'hold'
  );

  const [geo, setGeo] = useState<FlightGeometry>(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth || 1440 : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight || 900 : 900;
    const startCx = vw / 2;
    const startCy = vh / 2 - 22;
    return {
      startCx,
      startCy,
      startSize: getStartSize(vw),
      startRadius: computeStartRadius(vw, vh, startCx, startCy),
      targetCx: startCx,
      targetCy: startCy,
      dx: 0,
      dy: 0,
      scale: 1,
      hasTarget: false,
    };
  });

  const measure = useCallback(() => {
    setGeo(computeGeometry());
  }, []);

  useLayoutEffect(() => {
    if (isTestEnv() || phase === 'done') return;
    document.documentElement.dataset.srlPreloader = 'active';
    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
    };
  }, [phase, measure]);

  useEffect(() => {
    if (isTestEnv()) return;

    document.documentElement.dataset.srlPreloader = 'active';

    const flyTimer = window.setTimeout(() => {
      // Re-measure right before shrinking so the circle & logo lock onto the settled sidebar or login card anchor
      setGeo(computeGeometry());
      setPhase('fly');
    }, 520);

    const doneTimer = window.setTimeout(() => {
      delete document.documentElement.dataset.srlPreloader;
      setPhase('done');
    }, 1340);

    return () => {
      window.clearTimeout(flyTimer);
      window.clearTimeout(doneTimer);
      delete document.documentElement.dataset.srlPreloader;
    };
  }, []);

  if (phase === 'done') return null;

  const isFlying = phase === 'fly';
  const flyTransform = isFlying
    ? `translate3d(${geo.dx}px, ${geo.dy}px, 0) scale(${geo.scale})`
    : 'translate3d(0px, 0px, 0) scale(1)';

  // The orange backdrop stays at opacity: 1 and shrinks in a circle locked to the logo's center.
  const backdropClipPath = isFlying
    ? `circle(0px at ${geo.targetCx}px ${geo.targetCy}px)`
    : `circle(${geo.startRadius}px at ${geo.startCx}px ${geo.startCy}px)`;

  return (
    <>
      {/* Layer 1: Solid coral-orange backdrop that shrinks in a circular shape locked with the flying logo (no opacity fade) */}
      <div
        aria-hidden="true"
        data-testid="app-preloader"
        className="pointer-events-none fixed inset-0 z-[10000]"
        style={{
          background: 'linear-gradient(135deg, #F8A888 0%, #E14F1F 55%, #C73E12 100%)',
          clipPath: backdropClipPath,
          WebkitClipPath: backdropClipPath,
          opacity: 1,
          transition: isFlying
            ? `clip-path ${SHARED_EASE}, -webkit-clip-path ${SHARED_EASE}`
            : 'none',
          willChange: 'clip-path',
        }}
      >
        <div
          className="fixed left-1/2 -translate-x-1/2 text-center text-white whitespace-nowrap"
          style={{
            top: `${geo.startCy + geo.startSize / 2 + 22}px`,
            opacity: isFlying ? 0 : 1,
            transform: isFlying ? 'translateY(10px)' : 'translateY(0px)',
            transition: 'opacity 180ms ease-out, transform 220ms ease-out',
          }}
        >
          <div className="text-lg font-bold tracking-tight drop-shadow-sm">
            Shri Sanwariya Road Lines
          </div>
          <div className="mt-1 text-xs font-medium tracking-widest uppercase text-white/85">
            Transport Management Suite
          </div>
        </div>
      </div>

      {/* Layer 2: Transparent SSRL logo (no white box) shrinking & moving inside the orange circle to the sidebar or login card */}
      <div
        aria-hidden="true"
        data-testid="app-preloader-logo"
        className="pointer-events-none fixed z-[10001]"
        style={{
          left: `${geo.startCx - geo.startSize / 2}px`,
          top: `${geo.startCy - geo.startSize / 2}px`,
          width: `${geo.startSize}px`,
          height: `${geo.startSize}px`,
          transformOrigin: 'center center',
          transform: flyTransform,
          opacity: isFlying && !geo.hasTarget ? 0 : 1,
          transition: isFlying
            ? geo.hasTarget
              ? `transform ${SHARED_EASE}`
              : `transform ${SHARED_EASE}, opacity 380ms ease-out 260ms`
            : 'none',
          willChange: 'transform, opacity',
        }}
      >
        {/* Full-color SSRL logo blooms in as the orange circle closes behind it */}
        <img
          src="/ssrl-logo.png"
          alt=""
          loading="eager"
          decoding="sync"
          className="absolute inset-0 h-full w-full object-contain"
          style={{
            opacity: isFlying && geo.hasTarget ? 1 : 0,
            transition: 'opacity 300ms cubic-bezier(0.22, 1, 0.36, 1) 360ms',
          }}
        />
        {/* Pure white transparent cutout logo sits directly on the solid orange circle */}
        <img
          src="/ssrl-logo-preloader.png"
          alt=""
          loading="eager"
          decoding="sync"
          className="absolute inset-0 h-full w-full object-contain"
          style={{
            opacity: isFlying && geo.hasTarget ? 0 : 1,
            filter: isFlying ? 'none' : 'drop-shadow(0 12px 28px rgba(0, 0, 0, 0.18))',
            transition: 'opacity 280ms ease-out 340ms, filter 280ms ease-out',
          }}
        />
      </div>
    </>
  );
};
