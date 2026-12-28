import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';

interface PreloaderGeometry {
  cx: number;
  cy: number;
  startRadius: number;
}

const isTestEnv = () =>
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.MODE === 'test';

export const AppPreloader: React.FC = () => {
  // Always play on both web and native desktop (consistent with MotionConfig reducedMotion="never").
  // Skip only in automated Vitest runs so tests remain instant.
  const [phase, setPhase] = useState<'hold' | 'collapse' | 'fade' | 'done'>(() =>
    isTestEnv() ? 'done' : 'hold'
  );

  const [geo, setGeo] = useState<PreloaderGeometry>({
    cx: 56,
    cy: 48,
    startRadius: 1800,
  });

  const measure = useCallback(() => {
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    const anchor = document.querySelector<HTMLElement>('[data-srl-logo-anchor]');
    let cx = vw / 2;
    let cy = vh / 2;

    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        cx = rect.left + rect.width / 2;
        cy = rect.top + rect.height / 2;
      }
    }

    const maxDx = Math.max(cx, vw - cx);
    const maxDy = Math.max(cy, vh - cy);
    const startRadius = Math.ceil(Math.hypot(maxDx, maxDy)) + 32;
    setGeo({ cx, cy, startRadius });
  }, []);

  useLayoutEffect(() => {
    if (phase === 'done') return;
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [phase, measure]);

  useEffect(() => {
    if (isTestEnv()) return;

    const collapseTimer = window.setTimeout(() => {
      // Re-measure right before collapsing so the circle locks onto the rendered logo anchor
      measure();
      setPhase('collapse');
    }, 520);

    const fadeTimer = window.setTimeout(() => {
      setPhase('fade');
    }, 1180);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, 1480);

    return () => {
      window.clearTimeout(collapseTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [measure]);

  if (phase === 'done') return null;

  const isCollapsing = phase === 'collapse' || phase === 'fade';
  const clipPath = isCollapsing
    ? `circle(20px at ${geo.cx}px ${geo.cy}px)`
    : `circle(${geo.startRadius}px at ${geo.cx}px ${geo.cy}px)`;

  return (
    <div
      aria-hidden="true"
      data-testid="app-preloader"
      className="pointer-events-none fixed inset-0 z-[10000] flex items-center justify-center"
      style={{
        background: 'linear-gradient(135deg, #F8A888 0%, #E14F1F 55%, #C73E12 100%)',
        clipPath,
        WebkitClipPath: clipPath,
        opacity: phase === 'fade' ? 0 : 1,
        transition:
          phase === 'collapse'
            ? 'clip-path 650ms cubic-bezier(0.76, 0, 0.24, 1), -webkit-clip-path 650ms cubic-bezier(0.76, 0, 0.24, 1)'
            : phase === 'fade'
            ? 'clip-path 280ms ease-out, opacity 280ms ease-out'
            : 'none',
        willChange: 'clip-path, opacity',
      }}
    >
      <div
        className="flex flex-col items-center gap-4"
        style={{
          transform: isCollapsing ? 'scale(0.84)' : 'scale(1)',
          opacity: isCollapsing ? 0 : 1,
          transition: 'transform 320ms cubic-bezier(0.4, 0, 0.2, 1), opacity 260ms ease-out',
        }}
      >
        <div className="flex h-28 w-28 items-center justify-center rounded-3xl bg-white p-3 shadow-[0_24px_60px_rgba(0,0,0,0.22)]">
          <img
            src="/ssrl-logo-sm.png"
            alt="SSRL"
            loading="eager"
            decoding="sync"
            className="h-full w-full object-contain"
          />
        </div>
        <div className="text-center text-white drop-shadow-sm">
          <div className="text-lg font-bold tracking-tight">Shri Sanwariya Road Lines</div>
          <div className="mt-0.5 text-xs font-medium tracking-widest uppercase text-white/85">
            Transport Management Suite
          </div>
        </div>
      </div>
    </div>
  );
};
