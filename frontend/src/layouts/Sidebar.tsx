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
    <div className="flex h-full flex-1 flex-col overflow-hidden border-r border-gray-200 bg-white">
      <div className="flex flex-1 flex-col overflow-y-auto pt-4 pb-3 no-scrollbar">
        {/* Brand mark */}
        <div
          className={cn(
            'flex flex-shrink-0 items-center pb-4 border-b border-gray-100',
            expanded ? 'justify-between px-4' : 'justify-center px-2'
          )}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-sm font-bold tracking-tight text-white">
              SRL
            </div>
            {expanded && (
              <div className="min-w-0 leading-tight whitespace-nowrap animate-fade-in">
                <div className="text-sm font-bold text-[#111827]">SSRL</div>
                <div className="text-[11px] text-[#6B7280]">Transport Suite</div>
              </div>
            )}
          </div>
          {isMobile && onClose && (
            <button
              type="button"
              className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500"
              onClick={onClose}
              aria-label="Close menu"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav className={cn('mt-4 flex-1 space-y-5', expanded ? 'px-3' : 'px-2')} aria-label="Main navigation">
          {visibleGroups.map((group) => (
            <div key={group.label}>
              {expanded ? (
                <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8] whitespace-nowrap">
                  {group.label}
                </div>
              ) : (
                <div className="mx-2 mb-2 border-t border-gray-100" aria-hidden="true" />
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
                          ? 'bg-[#EFF6FF] text-[#2563EB]'
                          : 'text-[#374151] hover:bg-gray-50 hover:text-[#111827]',
                        'group flex items-center rounded-lg py-2 text-[13px] font-medium transition-colors',
                        expanded ? 'px-2.5' : 'justify-center px-2'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          className={cn(
                            isActive ? 'text-[#2563EB]' : 'text-[#6B7280] group-hover:text-[#374151]',
                            'h-[18px] w-[18px] flex-shrink-0',
                            expanded && 'mr-2.5'
                          )}
                          aria-hidden="true"
                        />
                        {expanded && <span className="truncate whitespace-nowrap">{item.name}</span>}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom status indicator */}
      <div className={cn('border-t border-gray-100', expanded ? 'p-3' : 'p-2')}>
        {user?.role === 'OWNER' ? (
          <Link
            to="/settings/sync"
            title={!expanded ? 'Local DB Active' : undefined}
            onClick={handleDesktopNavClick}
            className={cn(
              'block rounded-lg border border-gray-200 bg-[#F9FAFB] hover:bg-gray-100 transition-colors',
              expanded ? 'p-2.5' : 'flex items-center justify-center p-2'
            )}
          >
            {expanded ? (
              <>
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#111827] whitespace-nowrap">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                    Local DB Active
                  </span>
                  <Cloud className="h-3.5 w-3.5 text-[#2563EB]" />
                </div>
                <div className="mt-1 font-mono text-[10px] text-[#6B7280] whitespace-nowrap">
                  srl_db &bull; Local mode
                </div>
              </>
            ) : (
              <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" aria-label="Local DB Active" />
            )}
          </Link>
        ) : (
          <div
            title={!expanded ? 'Local DB Active' : undefined}
            className={cn(
              'rounded-lg border border-gray-200 bg-[#F9FAFB]',
              expanded ? 'p-2.5' : 'flex items-center justify-center p-2'
            )}
          >
            {expanded ? (
              <>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#111827] whitespace-nowrap">
                  <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                  Local DB Active
                </div>
                <div className="mt-1 font-mono text-[10px] text-[#6B7280] whitespace-nowrap">
                  Works 100% offline
                </div>
              </>
            ) : (
              <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" aria-label="Local DB Active" />
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (isMobile) {
    return <div className="flex h-full w-full flex-col">{content}</div>;
  }

  // Collapsed spacer (w-16) keeps main content fixed with zero layout shift;
  // actual rail overlays smoothly to w-64 on mouse hover or keyboard focus-visible.
  return (
    <div className="relative hidden md:flex md:w-16 md:flex-shrink-0">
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
          'fixed inset-y-0 left-0 z-30 flex flex-col transition-[width,box-shadow] duration-200 ease-out',
          expanded ? 'w-64 shadow-xl' : 'w-16 shadow-none'
        )}
      >
        {content}
      </aside>
    </div>
  );
};
