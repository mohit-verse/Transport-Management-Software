import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Menu, Search, Bell, Cloud, CloudOff } from 'lucide-react';
import api, { getFinancialYears } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { CloudSyncPopover, type SyncStatusSummary } from '../components/CloudSyncPopover';
import { resolveAppMode } from '../utils/runtimeMode';

interface TopHeaderProps {
  onToggleMobileMenu?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ onToggleMobileMenu }) => {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const logout = useAuthStore((state) => state.logout);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSyncOpen, setIsSyncOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const canFetchRealApis = Boolean(token && token !== 'fake-jwt-token');

  const { data: syncData } = useQuery<SyncStatusSummary>({
    queryKey: ['sync-status'],
    queryFn: async () => {
      const res = await api.get('/api/sync/status');
      return res.data.data;
    },
    enabled: canFetchRealApis,
    retry: false,
    staleTime: 30000,
    refetchInterval: 60000,
  });

  // Always store the canonical { success, data } envelope under ['financial-years']
  // to prevent shape collisions with Bills, CreateBill, Reports, and NumberingSeriesManager.
  const { data: fyResponse } = useQuery({
    queryKey: ['financial-years'],
    queryFn: getFinancialYears,
    enabled: canFetchRealApis,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const fyList = Array.isArray(fyResponse)
    ? fyResponse
    : Array.isArray(fyResponse?.data)
    ? fyResponse.data
    : [];
  const activeFy = fyList.find((f: any) => f.is_active)?.code || fyList[0]?.code || null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!isSyncOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsSyncOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [isSyncOpen]);

  const appMode = resolveAppMode(syncData?.appMode);
  const isWeb = appMode === 'web';
  const configured = Boolean(syncData?.cloudConfig?.overallConfigured);
  const lastStatus = syncData?.state?.last_sync_status;

  const pillStyle = isWeb
    ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]'
    : !configured
    ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
    : lastStatus === 'SUCCESS'
    ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]'
    : lastStatus === 'FAILED'
    ? 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]'
    : 'bg-[#F7F7F7] text-[#0A0A0A] border-[#F0F0F0]';

  const pillText = isWeb
    ? 'Cloud DB · Connected'
    : !configured
    ? 'Local Only · Not Synced'
    : lastStatus === 'SUCCESS'
    ? 'Local DB · Synced'
    : lastStatus === 'PARTIAL'
    ? 'Partial Sync'
    : lastStatus === 'FAILED'
    ? 'Sync Failed'
    : 'Cloud Not Synced Yet';

  return (
    <>
      <header className="relative z-10 flex h-16 flex-shrink-0 border-b border-gray-200 bg-white">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="border-r border-gray-200 px-4 text-gray-500 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#111111] md:hidden"
        >
          <span className="sr-only">Open sidebar</span>
          <Menu className="h-6 w-6" aria-hidden="true" />
        </button>

        <div className="flex flex-1 items-center justify-between px-4 sm:px-6">
          <div className="flex flex-1 items-center">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex w-full max-w-md items-center justify-between rounded-lg border border-gray-200 bg-[#F9FAFB] px-3 py-1.5 text-sm text-[#6B7280] transition-colors hover:border-gray-300 hover:bg-gray-50"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                <span className="truncate">Search trips, parties, vehicles...</span>
              </span>
              <kbd className="hidden rounded border border-gray-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#6B7280] sm:inline-block">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="ml-4 flex items-center gap-2.5 sm:gap-3">
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setIsSyncOpen((v) => !v)}
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-90 sm:inline-flex ${pillStyle}`}
                title="Local PostgreSQL + Cloudflare Sync"
              >
                {configured ? (
                  <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{pillText}</span>
              </button>
              {isSyncOpen && (
                <CloudSyncPopover data={syncData} onClose={() => setIsSyncOpen(false)} />
              )}
            </div>

            {activeFy && (
              <span className="hidden items-center rounded-md border border-[#F0F0F0] bg-[#F7F7F7] px-2 py-1 font-mono text-xs font-semibold text-[#0A0A0A] lg:inline-flex">
                {activeFy}
              </span>
            )}

            <button
              type="button"
              onClick={() => setIsSyncOpen((v) => !v)}
              className="rounded-full bg-white p-1.5 text-[#6B7280] hover:bg-gray-100 hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#111111]"
              title="System & Sync Status"
            >
              <span className="sr-only">View notifications</span>
              <Bell className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 border-l border-gray-200 pl-3">
              <div className="hidden flex-col items-end leading-tight sm:flex">
                <span className="text-[13px] font-semibold text-[#111827]">{user?.name}</span>
                {user?.role && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[#111111]">
                    {user.role}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="rounded-md px-2 py-1 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#FEE2E2]"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>
      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
};
