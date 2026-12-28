import React from 'react';
import { Outlet } from 'react-router-dom';

export const AuthLayout: React.FC = () => {
  return (
    <div className="h-screen overflow-y-auto overscroll-contain flex flex-col items-center justify-center py-10 px-4 sm:px-6">
      {/* Offline-first local DB badge */}
      <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#E4E4E4] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0A0A0A] shadow-xs">
        <span className="h-2 w-2 rounded-full srl-accent-gradient" aria-hidden="true" />
        <span>Local PostgreSQL Database Ready &bull; Works 100% Offline</span>
      </div>

      {/* Centered 420px Login Card */}
      <div className="w-full max-w-[420px] rounded-2xl border border-[#E4E4E4] bg-white p-8 shadow-[0_12px_32px_rgba(0,0,0,0.06)]">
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
          <p className="mt-1 text-[13px] text-[#595959]">
            Internal Operations &amp; Finance Portal
          </p>
        </div>

        <Outlet />

        <div className="mt-5 flex items-center justify-between text-[11px] text-[#595959]">
          <span>Rate-limited secure session</span>
          <span className="font-medium text-[#111111]">Contact Owner to reset password</span>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#595959]">
        <span className="font-mono">localhost:5432 / srl_db</span>
        <span className="text-[#CFCFCF]">&bull;</span>
        <span>Local-first mode (Cloudflare sync configurable after testing)</span>
      </div>
    </div>
  );
};
