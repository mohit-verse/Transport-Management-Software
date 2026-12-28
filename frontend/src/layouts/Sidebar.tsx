import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useAuthStore, type UserRole } from '../store/authStore';
import { cn } from '../utils/utils';
import {
  LayoutDashboard,
  Truck,
  Building2,
  Users,
  Car,
  CircleDollarSign,
  Receipt,
  FileText,
  Files,
  Settings,
  Sliders,
  Cloud,
  UserCog,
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

const navGroups: NavGroup[] = [
  {
    label: 'OPERATIONS',
    items: [
      { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['OWNER', 'STAFF', 'CA'] },
      { name: 'Trips', href: '/trips', icon: Truck, roles: ['OWNER', 'STAFF'] },
      { name: 'Parties', href: '/parties', icon: Building2, roles: ['OWNER', 'STAFF', 'CA'] },
      { name: 'Vehicle Owners', href: '/vehicle-owners', icon: Users, roles: ['OWNER', 'STAFF'] },
      { name: 'Market Vehicles', href: '/market-vehicles', icon: Truck, roles: ['OWNER', 'STAFF'] },
      { name: 'Own Fleet', href: '/own-fleet', icon: Car, roles: ['OWNER', 'STAFF'] },
    ],
  },
  {
    label: 'FINANCE',
    items: [
      { name: 'Payments', href: '/payments', icon: CircleDollarSign, roles: ['OWNER', 'STAFF', 'CA'] },
      { name: 'Bills', href: '/bills', icon: Receipt, roles: ['OWNER', 'STAFF', 'CA'] },
      { name: 'Reports', href: '/reports', icon: FileText, roles: ['OWNER', 'CA'] },
    ],
  },
  {
    label: 'DOCUMENTS',
    items: [
      { name: 'Documents', href: '/documents', icon: Files, roles: ['OWNER', 'STAFF', 'CA'] },
    ],
  },
  {
    label: 'CONFIGURATION',
    items: [
      { name: 'Billing Settings', href: '/settings/billing', icon: Sliders, roles: ['OWNER', 'STAFF', 'CA'] },
      { name: 'Users & Roles', href: '/settings/users', icon: UserCog, roles: ['OWNER'] },
      { name: 'Cloud Sync & Backup', href: '/settings/sync', icon: Cloud, roles: ['OWNER'] },
      { name: 'Settings', href: '/settings/system', icon: Settings, roles: ['OWNER'] },
    ],
  },
];

interface SidebarProps {
  isMobile?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobile, onClose }) => {
  const user = useAuthStore((state) => state.user);
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const expanded = Boolean(isMobile || hovered || focused);

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => user && item.roles.includes(user.role)),
    }))
    .filter((group) => group.items.length > 0);

  const handleDesktopNavClick = (e: React.MouseEvent<HTMLElement>) => {
    if (isMobile) {
      onClose?.();
      return;
    }
    e.currentTarget.blur();
    setFocused(false);
    setHovered(false);
  };

  const content = (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden border-r border-[#E4E4E4] bg-white">
      {/* Brand mark (pinned above scroll area) */}
      <div
        className={cn(
          'flex flex-shrink-0 items-center border-b border-[#F0F0F0] pt-4 pb-4',
          expanded ? 'justify-between px-4' : 'justify-center px-2'
        )}
      >
        <Link
          to="/dashboard"
          onClick={handleDesktopNavClick}
          className="flex items-center gap-2.5 overflow-hidden"
          aria-label="SSRL Home"
        >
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
            <div className="min-w-0 leading-tight whitespace-nowrap animate-fade-in">
              <div className="text-sm font-bold text-[#0A0A0A]">SSRL Transport</div>
              <div className="text-[11px] text-[#595959]">Sanwariya Road Lines</div>
            </div>
          )}
        </Link>
        {isMobile && onClose && (
          <button
            type="button"
            className="rounded-lg p-1.5 text-[#595959] hover:bg-[#F0F0F0] hover:text-[#0A0A0A]"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Independent Scrollable Grouped Navigation */}
      <nav
        className={cn(
          'srl-scroll-region min-h-0 flex-1 space-y-5 py-4 overscroll-contain',
          expanded ? 'px-3' : 'px-2'
        )}
        aria-label="Main navigation"
      >
        {visibleGroups.map((group) => (
          <div key={group.label}>
            {expanded ? (
              <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#595959] whitespace-nowrap">
                {group.label}
              </div>
            ) : (
              <div className="mx-2 mb-2 border-t border-[#E4E4E4]" aria-hidden="true" />
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  title={!expanded ? item.name : undefined}
                  aria-label={item.name}
                  onClick={handleDesktopNavClick}
                  className={({ isActive }) =>
                    cn(
                      isActive
                        ? 'bg-[#111111] text-white shadow-sm'
                        : 'text-[#4A4A4A] hover:bg-[#F0F0F0] hover:text-[#0A0A0A]',
                      'group flex items-center rounded-xl py-2 text-[13px] font-medium transition-colors',
                      expanded ? 'px-2.5' : 'justify-center px-2'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        className={cn(
                          isActive ? 'text-white' : 'text-[#595959] group-hover:text-[#0A0A0A]',
                          'h-[18px] w-[18px] flex-shrink-0',
                          expanded && 'mr-2.5'
                        )}
                        aria-hidden="true"
                      />
                      {expanded && (
                        <>
                          <span className="truncate whitespace-nowrap flex-1">{item.name}</span>
                          {isActive && (
                            <span
                              className="ml-2 h-1.5 w-1.5 flex-shrink-0 rounded-full srl-accent-gradient"
                              aria-hidden="true"
                            />
                          )}
                        </>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom status indicator (pinned below scroll area) */}
      <div className={cn('flex-shrink-0 border-t border-[#F0F0F0]', expanded ? 'p-3' : 'p-2')}>
        {user?.role === 'OWNER' ? (
          <Link
            to="/settings/sync"
            title={!expanded ? 'Local DB Active' : undefined}
            onClick={handleDesktopNavClick}
            className={cn(
              'block rounded-xl border border-[#E4E4E4] bg-[#F7F7F7] hover:bg-[#F0F0F0] transition-colors',
              expanded ? 'p-2.5' : 'flex items-center justify-center p-2'
            )}
          >
            {expanded ? (
              <>
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#0A0A0A] whitespace-nowrap">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full srl-accent-gradient" aria-hidden="true" />
                    Local DB Active
                  </span>
                  <Cloud className="h-3.5 w-3.5 text-[#111111]" />
                </div>
                <div className="mt-1 font-mono text-[10px] text-[#595959] whitespace-nowrap">
                  srl_db &bull; Local mode
                </div>
              </>
            ) : (
              <span className="h-2.5 w-2.5 rounded-full srl-accent-gradient" aria-label="Local DB Active" />
            )}
          </Link>
        ) : (
          <div
            title={!expanded ? 'Local DB Active' : undefined}
            className={cn(
              'rounded-xl border border-[#E4E4E4] bg-[#F7F7F7]',
              expanded ? 'p-2.5' : 'flex items-center justify-center p-2'
            )}
          >
            {expanded ? (
              <>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0A0A0A] whitespace-nowrap">
                  <span className="h-2 w-2 rounded-full srl-accent-gradient" aria-hidden="true" />
                  Local DB Active
                </div>
                <div className="mt-1 font-mono text-[10px] text-[#595959] whitespace-nowrap">
                  Works 100% offline
                </div>
              </>
            ) : (
              <span className="h-2.5 w-2.5 rounded-full srl-accent-gradient" aria-label="Local DB Active" />
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (isMobile) {
    return <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">{content}</div>;
  }

  // Collapsed spacer (w-16) keeps main content fixed with zero layout shift;
  // actual rail overlays smoothly to w-64 on mouse hover or keyboard focus-visible.
  return (
    <div className="relative hidden md:flex md:h-full md:w-16 md:flex-shrink-0">
      <aside
        onMouseEnter={() => setHovered(true)}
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
          }
        }}
        onFocus={(e) => {
          try {
            if ((e.target as HTMLElement).matches(':focus-visible')) {
              setFocused(true);
            }
          } catch {
            setFocused(true);
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setFocused(false);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            (document.activeElement as HTMLElement | null)?.blur?.();
            setFocused(false);
            setHovered(false);
          }
        }}
        className={cn(
          'fixed inset-y-0 left-0 z-30 flex h-screen flex-col overflow-hidden overscroll-contain transition-[width,box-shadow] duration-200 ease-out',
          expanded ? 'w-64 shadow-[0_20px_56px_rgba(0,0,0,0.16)]' : 'w-16 shadow-none'
        )}
      >
        {content}
      </aside>
    </div>
  );
};
