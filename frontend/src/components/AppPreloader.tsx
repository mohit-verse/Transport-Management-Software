import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';

interface FlightGeometry {
  startCx: number;
  startCy: number;
  startSize: number;
  dx: number;
  dy: number;
  scale: number;
  hasTarget: boolean;
}

const isTestEnv = () =>
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.MODE === 'test';

const getStartSize = (vw: number) => (vw < 640 ? 128 : 164);

const computeGeometry = (): FlightGeometry => {
  const vw = window.innerWidth || 1440;
  const vh = window.innerHeight || 900;
  const startCx = vw / 2;
  const startCy = vh / 2 - 22;
  const startSize = getStartSize(vw);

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
    dx: 0,
    dy: 0,
    scale: 0.72,
    hasTarget: false,
  };
};

export const AppPreloader: React.FC = () => {
  // Always play on both web and native desktop (consistent with MotionConfig reducedMotion="never").
  // Skip only in automated Vitest runs so tests remain instant.
  const [phase, setPhase] = useState<'hold' | 'fly' | 'done'>(() =>
    isTestEnv() ? 'done' : 'hold'
  );

  const [geo, setGeo] = useState<FlightGeometry>(() => ({
    startCx: typeof window !== 'undefined' ? (window.innerWidth || 1440) / 2 : 720,
    startCy: typeof window !== 'undefined' ? (window.innerHeight || 900) / 2 - 22 : 428,
    startSize: typeof window !== 'undefined' ? getStartSize(window.innerWidth || 1440) : 164,
    dx: 0,
    dy: 0,
    scale: 1,
    hasTarget: false,
  }));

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
      // Re-measure right before flying so the logo locks onto the settled sidebar or login card logo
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

  return (
    <>
      {/* Layer 1: Full-screen coral-orange gradient backdrop & brand subtitle */}
      <div
        aria-hidden="true"
        data-testid="app-preloader"
        className="pointer-events-none fixed inset-0 z-[10000]"
        style={{
          background: 'linear-gradient(135deg, #F8A888 0%, #E14F1F 55%, #C73E12 100%)',
          opacity: isFlying ? 0 : 1,
          transition: 'opacity 540ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'opacity',
        }}
      >
        <div
          className="fixed left-1/2 -translate-x-1/2 text-center text-white whitespace-nowrap"
          style={{
            top: `${geo.startCy + geo.startSize / 2 + 22}px`,
            opacity: isFlying ? 0 : 1,
            transform: isFlying ? 'translateY(10px)' : 'translateY(0px)',
            transition: 'opacity 220ms ease-out, transform 260ms ease-out',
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

      {/* Layer 2: Transparent flying SSRL logo (no white box) that shrinks & docks into the sidebar or login card */}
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
            ? 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease-out'
            : 'none',
          willChange: 'transform, opacity',
        }}
      >
        {/* Full-color SSRL logo fades in during flight to match destination anchor seamlessly */}
        <img
          src="/ssrl-logo.png"
          alt=""
          loading="eager"
          decoding="sync"
          className="absolute inset-0 h-full w-full object-contain"
          style={{
            opacity: isFlying && geo.hasTarget ? 1 : 0,
            transition: 'opacity 420ms cubic-bezier(0.22, 1, 0.36, 1) 120ms',
          }}
        />
        {/* Pure white transparent cutout logo sits directly on the orange preloader background */}
        <img
          src="/ssrl-logo-preloader.png"
          alt=""
          loading="eager"
          decoding="sync"
          className="absolute inset-0 h-full w-full object-contain"
          style={{
            opacity: isFlying && geo.hasTarget ? 0 : 1,
            filter: isFlying ? 'none' : 'drop-shadow(0 12px 28px rgba(0, 0, 0, 0.18))',
            transition: 'opacity 360ms ease-out 100ms, filter 320ms ease-out',
          }}
        />
      </div>
    </>
  );
};
