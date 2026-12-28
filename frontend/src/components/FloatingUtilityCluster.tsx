import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, ChevronDown, Sliders, UserCog, LogOut } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import { CloudSyncPopover, type SyncStatusSummary } from '../components/CloudSyncPopover';
import { MacPopover } from './ui/MacPopover';
import { resolveAppMode } from '../utils/runtimeMode';

interface PopoverCoords {
  top: number;
  right: number;
}

export const FloatingUtilityCluster: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const logout = useAuthStore((state) => state.logout);

  const profileOpen = useUIStore((s) => s.profileDropdownOpen);
  const setProfileOpen = useUIStore((s) => s.setProfileDropdownOpen);
  const setOverlayOpen = useUIStore((s) => s.setOverlayOpen);

  const [isSyncOpen, setIsSyncOpen] = useState(false);
  const [syncCoords, setSyncCoords] = useState<PopoverCoords | null>(null);
  const [profileCoords, setProfileCoords] = useState<PopoverCoords | null>(null);

  const syncRef = useRef<HTMLDivElement>(null);
  const syncMenuRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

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

  const measureAnchor = useCallback((el: HTMLElement | null): PopoverCoords | null => {
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      top: Math.round(rect.bottom + 10),
      right: Math.max(12, Math.round(window.innerWidth - rect.right)),
    };
  }, []);

  useEffect(() => {
    setOverlayOpen('cloud-sync-popover', isSyncOpen);
    return () => setOverlayOpen('cloud-sync-popover', false);
  }, [isSyncOpen, setOverlayOpen]);

  useEffect(() => {
    return () => {
      setProfileOpen(false);
    };
  }, [setProfileOpen]);

  useEffect(() => {
    if (!isSyncOpen) {
      return;
    }
    const update = () => setSyncCoords(measureAnchor(syncRef.current));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [isSyncOpen, measureAnchor]);

  useEffect(() => {
    if (!profileOpen) {
      return;
    }
    const update = () => setProfileCoords(measureAnchor(profileRef.current));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [profileOpen, measureAnchor]);

  useEffect(() => {
    if (!isSyncOpen && !profileOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        isSyncOpen &&
        syncRef.current &&
        !syncRef.current.contains(target) &&
        !(syncMenuRef.current && syncMenuRef.current.contains(target))
      ) {
        setIsSyncOpen(false);
      }
      if (
        profileOpen &&
        profileRef.current &&
        !profileRef.current.contains(target) &&
        !(profileMenuRef.current && profileMenuRef.current.contains(target))
      ) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSyncOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isSyncOpen, profileOpen, setProfileOpen]);

  const appMode = resolveAppMode(syncData?.appMode);
  const isWeb = appMode === 'web';
  const configured = Boolean(syncData?.cloudConfig?.overallConfigured);
  const lastStatus = syncData?.state?.last_sync_status;
  const syncLabel = isWeb
    ? 'Cloud Connected'
    : !configured
    ? 'Local Only'
    : lastStatus === 'SUCCESS'
    ? 'Cloud Synced'
    : lastStatus === 'PARTIAL'
    ? 'Partial Sync'
    : lastStatus === 'FAILED'
    ? 'Sync Failed'
    : 'Sync Pending';

  const initials = (user?.name || 'RS')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
      {/* Search Ctrl+K Pill */}
      <button
        type="button"
        onClick={() => setOverlayOpen('global-search', true)}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E4E4E4] bg-white px-4 text-xs font-medium text-[#4A4A4A] shadow-2xs transition-colors hover:border-[#CFCFCF] hover:text-[#0A0A0A]"
      >
        <Search className="h-4 w-4 text-[#4A4A4A]" aria-hidden="true" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="rounded-md border border-[#E4E4E4] bg-[#F7F7F7] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#595959]">
          Ctrl+K
        </kbd>
      </button>

      {/* Cloud Synced Chip + Portaled Popover */}
      <div className="relative" ref={syncRef}>
        <button
          type="button"
          onClick={() => {
            setProfileOpen(false);
            setIsSyncOpen((v) => !v);
          }}
          aria-expanded={isSyncOpen}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E4E4E4] bg-white px-4 text-xs font-semibold text-[#0A0A0A] shadow-2xs transition-colors hover:border-[#CFCFCF]"
          title={isWeb ? 'Cloud Database Connected' : 'Local PostgreSQL + Cloudflare Sync'}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isWeb
                ? 'bg-[#16A34A]'
                : lastStatus === 'FAILED'
                ? 'bg-[#B8390F]'
                : 'srl-gradient'
            }`}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{syncLabel}</span>
        </button>

        {syncCoords &&
          createPortal(
            <div ref={syncMenuRef}>
              <MacPopover
                isOpen={isSyncOpen}
                origin="top-right"
                style={{ top: `${syncCoords.top}px`, right: `${syncCoords.right}px` }}
                className={`fixed z-50 border-0 bg-transparent ${isSyncOpen ? '' : 'pointer-events-none'}`}
              >
                <CloudSyncPopover data={syncData} onClose={() => setIsSyncOpen(false)} />
              </MacPopover>
            </div>,
            document.body
          )}
      </div>

      {/* Top-Right Profile Dropdown Trigger + Portaled Menu */}
      <div className="relative" ref={profileRef}>
        <button
          type="button"
          onClick={() => {
            setIsSyncOpen(false);
            setProfileOpen(!profileOpen);
          }}
          aria-expanded={profileOpen}
          aria-haspopup="menu"
          className="inline-flex h-12 items-center gap-2.5 rounded-full border border-[#E4E4E4] bg-white pl-2 pr-3.5 shadow-2xs transition-colors hover:border-[#CFCFCF]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-white">
            {initials}
          </span>
          <span className="hidden flex-col items-start leading-tight sm:flex">
            <span className="text-xs font-bold text-[#0A0A0A]">{user?.name || 'Rajesh Sharma'}</span>
            <span className="font-mono text-[10px] font-medium text-[#595959]">
              {user?.role || 'OWNER'}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[#4A4A4A] transition-transform duration-150 ${
              profileOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {profileCoords &&
          createPortal(
            <div ref={profileMenuRef}>
              <MacPopover
                isOpen={profileOpen}
                origin="top-right"
                role="menu"
                style={{ top: `${profileCoords.top}px`, right: `${profileCoords.right}px` }}
                className={`fixed z-50 w-[300px] max-w-[calc(100vw-24px)] p-2.5 shadow-[0_20px_48px_rgba(0,0,0,0.14)] ${
                  profileOpen ? '' : 'pointer-events-none'
                }`}
              >
                <div className="px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#595959]">
                  Account &amp; Administration
                </div>

                {user?.role === 'OWNER' && (
                  <>
                    <Link
                      to="/settings/billing"
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                      className="mt-1 flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-[#FDEEE8]"
                    >
                      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl srl-gradient text-[#0A0A0A]">
                        <Sliders className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-[13px] font-semibold text-[#0A0A0A]">Billing Settings</div>
                        <div className="text-[11px] text-[#4A4A4A]">Bill Designer, templates, FY series</div>
                      </div>
                    </Link>

                    <Link
                      to="/settings/users"
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                      className="mt-0.5 flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-[#F7F7F7]"
                    >
                      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-[#F0F0F0] text-[#0A0A0A]">
                        <UserCog className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-[13px] font-semibold text-[#0A0A0A]">Users &amp; Roles</div>
                        <div className="text-[11px] text-[#4A4A4A]">Owner, Staff &amp; CA access control</div>
                      </div>
                    </Link>
                  </>
                )}

                <div className="my-2 h-px bg-[#E4E4E4]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[13px] font-semibold text-[#B8390F] transition-colors hover:bg-[#FDEEE8]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </MacPopover>
            </div>,
            document.body
          )}
      </div>
    </div>
  );
};
