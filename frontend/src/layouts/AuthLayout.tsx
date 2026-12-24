import React from 'react';
import { Outlet } from 'react-router-dom';

export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen srl-canvas-gradient flex flex-col items-center justify-center py-10 px-4 sm:px-6">
      <div className="animate-header-enter mb-6 inline-flex items-center gap-2 rounded-full border border-[#E4E4E4] bg-white px-4 py-1.5 text-xs font-semibold text-[#0A0A0A] shadow-2xs">
        <span className="h-2 w-2 rounded-full srl-gradient" aria-hidden="true" />
        <span>Local PostgreSQL Database Ready &bull; Works 100% Offline</span>
      </div>

      <div className="animate-modal-pop w-full max-w-[440px] rounded-3xl border border-[#E4E4E4] bg-white p-8 shadow-[0_20px_50px_rgba(0,0,0,0.08)]">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-13 w-13 items-center justify-center rounded-2xl srl-gradient text-base font-bold tracking-tight text-[#0A0A0A] shadow-xs">
            SRL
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
      </div>

      <div className="animate-body-enter mt-6 flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] text-[#595959]">
        <span>localhost:5432 / srl_db</span>
        <span>&bull;</span>
        <span>Local-first mode &bull; Cloudflare R2 ready</span>
      </div>
    </div>
  );
};
