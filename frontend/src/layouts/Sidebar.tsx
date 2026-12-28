import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { QueryClientContext } from '@tanstack/react-query';
import { useAuthStore, type UserRole } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import { SidebarActivePill } from '../components/ui/MotionPrimitives';
import type { SyncStatusSummary } from '../components/CloudSyncPopover';
import { formatSyncTimestamp, resolveAppMode } from '../utils/runtimeMode';
import { cn } from '../utils/utils';
import {
  LayoutDashboard,
  Truck,
  Building2,
  Users,
  CarFront,
  ShieldCheck,
  Wallet,
  Receipt,
  BarChart3,
  FolderOpen,
  Cloud,
  Settings,
  PanelLeftClose,
  X,
} from 'lucide-react';

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  roles: UserRole[];
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const primaryNav: NavItem = {
  name: 'Dashboard',
  href: '/dashboard',
  icon: LayoutDashboard,
  roles: ['OWNER', 'STAFF', 'CA'],
};

const navGroups: NavGroup[] = [
  {
    label: 'OPERATIONS',
    items: [
      { name: 'Trips', href: '/trips', icon: Truck, roles: ['OWNER', 'STAFF'] },
      { name: 'Parties', href: '/parties', icon: Building2, roles: ['OWNER', 'STAFF', 'CA'] },
      { name: 'Vehicle Owners', href: '/vehicle-owners', icon: Users, roles: ['OWNER', 'STAFF'] },
      { name: 'Market Vehicles', href: '/market-vehicles', icon: CarFront, roles: ['OWNER', 'STAFF'] },
      { name: 'Own Fleet', href: '/own-fleet', icon: ShieldCheck, roles: ['OWNER', 'STAFF'] },
    ],
  },
  {
    label: 'FINANCIAL',
    items: [
      { name: 'Payments', href: '/payments', icon: Wallet, roles: ['OWNER', 'STAFF', 'CA'] },
      { name: 'Bills', href: '/bills', icon: Receipt, roles: ['OWNER', 'STAFF', 'CA'] },
      { name: 'Reports', href: '/reports', icon: BarChart3, roles: ['OWNER', 'CA'] },
    ],
  },
  {
    label: 'SYSTEM',
    items: [
      { name: 'Documents', href: '/documents', icon: FolderOpen, roles: ['OWNER', 'STAFF', 'CA'] },
      { name: 'Cloud Sync & Backup', href: '/settings/sync', icon: Cloud, roles: ['OWNER'] },
    ],
  },
];

interface SidebarProps {
  isMobile?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobile, onClose }) => {
  const user = useAuthStore((state) => state.user);
  const setSidebarHovered = useUIStore((state) => state.setSidebarHovered);
  const queryClient = React.useContext(QueryClientContext);
  const [syncData, setSyncData] = React.useState<SyncStatusSummary | undefined>(() =>
    queryClient?.getQueryData<SyncStatusSummary>(['sync-status'])
  );

  React.useEffect(() => {
    if (!queryClient) return;
    setSyncData(queryClient.getQueryData<SyncStatusSummary>(['sync-status']));
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event?.query?.queryKey?.[0] === 'sync-status') {
        setSyncData(queryClient.getQueryData<SyncStatusSummary>(['sync-status']));
      }
    });
    return unsubscribe;
  }, [queryClient]);

  const appMode = resolveAppMode(syncData?.appMode);
  const isWeb = appMode === 'web';
  const lastSyncAt =
    syncData?.lastLocalSync?.completed_at ||
    syncData?.lastLocalSync?.started_at ||
    syncData?.state?.last_sync_at ||
    null;
  const lastSyncStatus = syncData?.state?.last_sync_status;
  const footerPrimaryText = isWeb ? 'Cloud DB: Connected' : 'Local DB: Connected';
  const footerSecondaryText = isWeb
    ? lastSyncAt
      ? `Last local sync: ${formatSyncTimestamp(lastSyncAt)}`
      : 'No local sync yet'
    : !syncData
    ? 'Offline-ready SQL'
    : !syncData.cloudConfig?.overallConfigured
    ? 'Local only · not synced'
    : lastSyncStatus === 'FAILED'
    ? 'Last sync failed'
    : lastSyncAt
    ? `Synced ${formatSyncTimestamp(lastSyncAt)}`
    : 'Not synced yet';

  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const expanded = Boolean(isMobile || hovered || focused);

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => user && item.roles.includes(user.role)),
    }))
    .filter((group) => group.items.length > 0);

  const showPrimary = Boolean(user && primaryNav.roles.includes(user.role));

  const initials = (user?.name || 'SR')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const collapseNow = () => {
    setFocused(false);
    setHovered(false);
    setSidebarHovered(false);
  };

  const handleDesktopNavClick = (e: React.MouseEvent<HTMLElement>) => {
    if (isMobile) {
      onClose?.();
      return;
    }
    e.currentTarget.blur();
    setFocused(false);
    if (!hovered) {
      setSidebarHovered(false);
    }
  };

  const renderNavLink = (item: NavItem) => (
    <NavLink
      key={item.name}
      to={item.href}
      title={!expanded ? item.name : undefined}
      aria-label={item.name}
      onClick={handleDesktopNavClick}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center transition-[background-color,color,transform] duration-150 active:scale-[0.98]',
          expanded
            ? cn(
                'h-9 w-full justify-between rounded-xl px-3 text-[13px]',
                isActive
                  ? 'font-semibold text-white'
                  : 'font-medium text-[#4A4A4A] hover:bg-[#F7F7F7] hover:text-[#0A0A0A]'
              )
            : cn(
                'mx-auto justify-center rounded-full',
                isActive
                  ? 'h-11 w-11 text-white'
                  : 'h-9 w-10 text-[#4A4A4A] hover:bg-[#F0F0F0] hover:text-[#0A0A0A]'
              )
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <SidebarActivePill layoutId="sidebar-active-pill" />}
          <span className="relative z-10 flex items-center gap-2.5 min-w-0">
            <item.icon
              className={cn(
                'h-[17px] w-[17px] flex-shrink-0 transition-transform duration-150 group-hover:scale-105',
                isActive ? 'text-white' : 'text-[#4A4A4A] group-hover:text-[#0A0A0A]'
              )}
              aria-hidden="true"
            />
            {expanded && <span className="truncate whitespace-nowrap">{item.name}</span>}
          </span>
          {expanded && isActive && (
            <span className="relative z-10 h-1.5 w-1.5 flex-shrink-0 rounded-full srl-gradient" aria-hidden="true" />
          )}
        </>
      )}
    </NavLink>
  );

  const innerContent = (
    <div
      className={cn(
        'flex h-full flex-1 flex-col justify-between overflow-hidden border border-[#E4E4E4] bg-white',
        isMobile
          ? 'rounded-none border-0 p-5'
          : expanded
          ? 'rounded-[28px] p-5 shadow-[0_20px_56px_rgba(0,0,0,0.14)]'
          : 'rounded-[32px] py-5 px-3 shadow-[0_12px_32px_rgba(0,0,0,0.06)]'
      )}
    >
      {/* Top: Brand + Navigation */}
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain no-scrollbar">
        <div
          className={cn(
            'flex flex-shrink-0 items-center',
            expanded ? 'justify-between' : 'justify-center'
          )}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div
              data-srl-logo-anchor={!isMobile ? 'true' : undefined}
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E4E4E4] bg-white p-0.5 shadow-xs"
            >
              <img
                src="/ssrl-logo-sm.png"
                alt="SSRL"
                className="h-full w-full object-contain"
              />
            </div>
            {expanded && (
              <div className="min-w-0 leading-tight whitespace-nowrap">
                <div className="text-[14px] font-bold text-[#0A0A0A]">SSRL Transport</div>
                <div className="text-[11px] font-medium text-[#595959]">Sanwariya Road Lines</div>
              </div>
            )}
          </div>
          {isMobile && onClose ? (
            <button
              type="button"
              className="rounded-full p-1.5 text-[#4A4A4A] hover:bg-[#F0F0F0] hover:text-[#0A0A0A]"
              onClick={onClose}
              aria-label="Close menu"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            expanded && (
              <span
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[#F0F0F0] text-[#4A4A4A]"
                aria-hidden="true"
              >
                <PanelLeftClose className="h-3.5 w-3.5" />
              </span>
            )
          )}
        </div>

        <div className={cn('h-px bg-[#E4E4E4] flex-shrink-0', expanded ? 'w-full' : 'mx-auto w-8')} />

        {/* Navigation Links */}
        <nav className="flex flex-1 flex-col gap-2.5" aria-label="Main navigation">
          {showPrimary && (
            <div className="flex flex-col items-center">
              {renderNavLink(primaryNav)}
            </div>
          )}

          {visibleGroups.map((group) =>
            expanded ? (
              <div key={group.label} className="flex flex-col gap-0.5">
                <div className="px-3 pt-1.5 pb-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#595959] whitespace-nowrap">
                  {group.label}
                </div>
                {group.items.map(renderNavLink)}
              </div>
            ) : (
              <div
                key={group.label}
                className="mx-auto flex w-14 flex-col items-center gap-1 rounded-full border border-[#E4E4E4] bg-[#F7F7F7] px-1 py-1.5"
              >
                {group.items.map(renderNavLink)}
              </div>
            )
          )}
        </nav>
      </div>

      {/* Bottom: Local DB Status + User Footer & System Settings Gear */}
      <div className={cn('mt-3 flex flex-shrink-0 flex-col gap-2.5', !expanded && 'items-center')}>
        {expanded ? (
          <>
            <Link
              to={user?.role === 'OWNER' ? '/settings/sync' : '/dashboard'}
              onClick={handleDesktopNavClick}
              className="flex items-center gap-2 rounded-[14px] border border-[#E4E4E4] bg-[#F7F7F7] px-3 py-2 transition-colors hover:bg-[#F0F0F0]"
            >
              <span
                className={`h-2 w-2 flex-shrink-0 rounded-full ${
                  isWeb
                    ? 'bg-[#16A34A]'
                    : lastSyncStatus === 'FAILED'
                    ? 'bg-[#B8390F]'
                    : 'srl-gradient'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0 leading-tight whitespace-nowrap">
                <div className="text-[11px] font-semibold text-[#0A0A0A]">{footerPrimaryText}</div>
                <div className="truncate text-[10px] text-[#595959]">{footerSecondaryText}</div>
              </div>
            </Link>

            <div className="flex items-center justify-between rounded-[18px] border border-[#E4E4E4] bg-[#F7F7F7] p-2">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-white">
                  {initials}
                </div>
                <div className="min-w-0 leading-tight whitespace-nowrap">
                  <div className="truncate text-[12px] font-semibold text-[#0A0A0A]">
                    {user?.name || 'Rajesh Sharma'}
                  </div>
                  <div className="font-mono text-[10px] font-medium text-[#595959]">
                    {user?.role || 'OWNER'}
                  </div>
                </div>
              </div>

              {user?.role === 'OWNER' && (
                <NavLink
                  to="/settings/system"
                  title="System Settings"
                  aria-label="System Settings"
                  onClick={handleDesktopNavClick}
                  className={({ isActive }) =>
                    cn(
                      'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl transition-colors',
                      isActive
                        ? 'bg-[#111111] text-white'
                        : 'bg-[#F0F0F0] text-[#0A0A0A] hover:bg-[#E4E4E4]'
                    )
                  }
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                </NavLink>
              )}
            </div>
          </>
        ) : (
          <>
            {user?.role === 'OWNER' && (
              <NavLink
                to="/settings/system"
                title="System Settings"
                aria-label="System Settings"
                onClick={handleDesktopNavClick}
                className={({ isActive }) =>
                  cn(
                    'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                    isActive
                      ? 'bg-[#111111] text-white'
                      : 'bg-[#F0F0F0] text-[#0A0A0A] hover:bg-[#E4E4E4]'
                  )
                }
              >
                <Settings className="h-[17px] w-[17px]" aria-hidden="true" />
              </NavLink>
            )}
            <div
              title={`${user?.name || 'User'} (${user?.role || 'OWNER'})`}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-white"
            >
              {initials}
            </div>
          </>
        )}
      </div>
    </div>
  );

  if (isMobile) {
    return <div className="flex h-full w-full flex-col">{innerContent}</div>;
  }

  return (
    <aside
      onMouseEnter={() => {
        setHovered(true);
        setSidebarHovered(true);
      }}
      onMouseLeave={() => {
        setHovered(false);
        const active = document.activeElement as HTMLElement | null;
        let isKeyboardFocused = false;
        try {
          isKeyboardFocused = Boolean(active?.matches(':focus-visible'));
        } catch {
          isKeyboardFocused = false;
        }
        if (!isKeyboardFocused) {
          setFocused(false);
          setSidebarHovered(false);
        }
      }}
      onFocus={(e) => {
        try {
          if ((e.target as HTMLElement).matches(':focus-visible')) {
            setFocused(true);
            setSidebarHovered(true);
          }
        } catch {
          setFocused(true);
          setSidebarHovered(true);
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false);
          setSidebarHovered(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          (document.activeElement as HTMLElement | null)?.blur?.();
          collapseNow();
        }
      }}
      className={cn(
        'fixed left-6 top-6 bottom-6 z-40 hidden md:flex flex-col',
        expanded ? 'w-[260px]' : 'w-20'
      )}
    >
      {innerContent}
    </aside>
  );
};
