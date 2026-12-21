import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Menu, Search, Bell, Cloud } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { CloudSyncPopover, type SyncStatusSummary } from '../components/CloudSyncPopover';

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

  const canPollSync = Boolean(token && token !== 'fake-jwt-token');
  const { data: syncData } = useQuery<SyncStatusSummary>({
    queryKey: ['sync-status'],
    queryFn: async () => {
      const res = await api.get('/api/sync/status');
      return res.data.data;
    },
    enabled: canPollSync,
    retry: false,
    staleTime: 30000,
    refetchInterval: 60000,
  });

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

  const lastStatus = syncData?.state?.last_sync_status;
  const pillStyle =
    lastStatus === 'SUCCESS'
      ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]'
      : lastStatus === 'FAILED'
      ? 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]'
      : 'bg-[#EFF6FF] text-[#1E40AF] border-[#DBEAFE]';

  const pillText =
    lastStatus === 'SUCCESS'
      ? 'Local DB · Synced'
      : lastStatus === 'FAILED'
      ? 'Sync Failed'
      : 'Local DB · Sync Ready';

  return (
    <>
      <header className="relative z-10 flex h-16 flex-shrink-0 border-b border-gray-200 bg-white">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="border-r border-gray-200 px-4 text-gray-500 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#2563EB] md:hidden"
        >
          <span className="sr-only">Open sidebar</span>
          <Menu className="h-6 w-6" aria-hidden="true" />
        </button>

        <div className="flex flex-1 items-center justify-between px-4 sm:px-6">
          {/* Global Search trigger with Ctrl+K hint */}
          <div className="flex flex-1 items-center">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex w-full max-w-md items-center justify-between rounded-lg border border-gray-200 bg-[#F9FAFB] px-3 py-1.5 text-sm text-[#6B7280] hover:border-gray-300 hover:bg-gray-50 transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                <span className="truncate">Search trips, parties, vehicles...</span>
              </span>
              <kbd className="hidden sm:inline-block rounded border border-gray-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#6B7280]">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="ml-4 flex items-center gap-2.5 sm:gap-3">
            {/* Clickable Cloud Sync status pill + popover matching SSRL.fig */}
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setIsSyncOpen((v) => !v)}
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-90 ${pillStyle}`}
                title="Local PostgreSQL + Cloudflare Sync"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pillText}</span>
              </button>
              {isSyncOpen && (
                <CloudSyncPopover data={syncData} onClose={() => setIsSyncOpen(false)} />
              )}
            </div>

            <span className="hidden lg:inline-flex items-center rounded-md border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-1 font-mono text-xs font-semibold text-[#1E40AF]">
              FY 2026-27
            </span>

            <button
              type="button"
              className="rounded-full bg-white p-1.5 text-[#6B7280] hover:bg-gray-100 hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              <span className="sr-only">View notifications</span>
              <Bell className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 border-l border-gray-200 pl-3">
              <div className="hidden sm:flex flex-col items-end leading-tight">
                <span className="text-[13px] font-semibold text-[#111827]">{user?.name}</span>
                {user?.role && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[#2563EB]">
                    {user.role}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="rounded-md px-2 py-1 text-xs font-medium text-[#DC2626] hover:bg-[#FEE2E2] transition-colors"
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
