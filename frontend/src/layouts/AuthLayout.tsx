import React from 'react';
import { Outlet } from 'react-router-dom';

export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center py-10 px-4 sm:px-6">
      {/* Offline-first local DB badge matching SSRL.fig */}
      <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#DCFCE7] px-3.5 py-1.5 text-xs font-medium text-[#166534]">
        <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
        <span>Local PostgreSQL Database Ready &bull; Works 100% Offline</span>
      </div>

      {/* Centered 420px Login Card matching SSRL.fig */}
      <div className="w-full max-w-[420px] rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#2563EB] text-lg font-bold tracking-tight text-white shadow-sm">
            SRL
          </div>
          <h1 className="text-[22px] font-bold leading-tight text-[#111827]">
            Shri Sanwariya Road Lines
          </h1>
          <p className="mt-1 text-[13px] text-[#6B7280]">
            Internal Operations &amp; Finance Portal
          </p>
        </div>

        <Outlet />

        <div className="mt-5 flex items-center justify-between text-[11px] text-[#6B7280]">
          <span>Rate-limited secure session</span>
          <span className="font-medium text-[#2563EB]">Contact Owner to reset password</span>
        </div>
      </div>

      {/* Footer matching SSRL.fig */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#6B7280]">
        <span className="font-mono">localhost:5432 / srl_db</span>
        <span className="text-[#CBD5E1]">&bull;</span>
        <span>Local-first mode (Cloudflare sync configurable after testing)</span>
      </div>
    </div>
  );
};
