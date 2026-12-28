import React from 'react';
import { Outlet } from 'react-router-dom';
import { m } from 'motion/react';
import { MAC_POPUP_SPRING, APPLE_EASE } from '../lib/motion';
import { resolveAppMode } from '../utils/runtimeMode';

export const AuthLayout: React.FC = () => {
  const isWeb = resolveAppMode() === 'web';

  return (
    <div className="min-h-screen srl-canvas-gradient flex flex-col items-center justify-center py-10 px-4 sm:px-6">
      <m.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: APPLE_EASE }}
        className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#E4E4E4] bg-white px-4 py-1.5 text-xs font-semibold text-[#0A0A0A] shadow-2xs"
      >
        <span
          className={`h-2 w-2 rounded-full ${isWeb ? 'bg-[#16A34A]' : 'srl-gradient'}`}
          aria-hidden="true"
        />
        <span>
          {isWeb
            ? 'Cloud Database Connected • Secure Web Access'
            : 'Local PostgreSQL Database Ready • Works 100% Offline'}
        </span>
      </m.div>

      <m.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={MAC_POPUP_SPRING}
        style={{ willChange: 'transform, opacity' }}
        className="w-full max-w-[440px] rounded-3xl border border-[#E4E4E4] bg-white/95 p-8 shadow-[0_20px_50px_rgba(0,0,0,0.08)]"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div
            data-srl-logo-anchor
            className="mb-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[#E4E4E4] bg-white p-1 shadow-sm"
          >
            <img
              src="/ssrl-logo-sm.png"
              alt="SSRL Logo"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="text-[22px] font-bold leading-tight text-[#0A0A0A]">
            Shri Sanwariya Road Lines
          </h1>
          <p className="mt-1 text-[13px] text-[#4A4A4A]">
            Internal Operations &amp; Finance Portal
          </p>
        </div>

        <Outlet />

        <div className="mt-5 flex items-center justify-between text-[11px] text-[#595959]">
          <span>Rate-limited secure session</span>
          <span className="font-semibold text-[#B8390F]">Contact Owner to reset password</span>
        </div>
      </m.div>

      <m.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.05, ease: APPLE_EASE }}
        className="mt-6 flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] text-[#595959]"
      >
        {isWeb ? (
          <>
            <span>Cloud-hosted mode</span>
            <span>&bull;</span>
            <span>Synced with SSRL desktop backups</span>
          </>
        ) : (
          <>
            <span>localhost:5432 / srl_db</span>
            <span>&bull;</span>
            <span>Local-first mode &bull; Cloudflare R2 ready</span>
          </>
        )}
      </m.div>
    </div>
  );
};
