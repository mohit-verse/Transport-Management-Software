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

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => user && item.roles.includes(user.role)),
    }))
    .filter((group) => group.items.length > 0);

  const content = (
    <div className="flex h-full flex-1 flex-col border-r border-gray-200 bg-white">
      <div className="flex flex-1 flex-col overflow-y-auto pt-4 pb-3">
        {/* Brand mark matching SSRL.fig */}
        <div className="flex flex-shrink-0 items-center justify-between px-4 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-sm font-bold tracking-tight text-white">
              SRL
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold text-[#111827]">SSRL</div>
              <div className="text-[11px] text-[#6B7280]">Transport Suite</div>
            </div>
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

        {/* Grouped Navigation matching SSRL.fig */}
        <nav className="mt-4 flex-1 space-y-5 px-3">
          {visibleGroups.map((group) => (
            <div key={group.label}>
              <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.name}
                    to={item.href}
                    onClick={() => {
                      if (isMobile && onClose) {
                        onClose();
                      }
                    }}
                    className={({ isActive }) =>
                      cn(
                        isActive
                          ? 'bg-[#EFF6FF] text-[#2563EB]'
                          : 'text-[#374151] hover:bg-gray-50 hover:text-[#111827]',
                        'group flex items-center rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          className={cn(
                            isActive ? 'text-[#2563EB]' : 'text-[#6B7280] group-hover:text-[#374151]',
                            'mr-2.5 h-[18px] w-[18px] flex-shrink-0'
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.name}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Sidebar Sync Widget matching SSRL.fig */}
      <div className="p-3 border-t border-gray-100">
        {user?.role === 'OWNER' ? (
          <Link
            to="/settings/sync"
            onClick={() => isMobile && onClose?.()}
            className="block rounded-lg border border-gray-200 bg-[#F9FAFB] p-2.5 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#111827]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                Local DB Active
              </span>
              <Cloud className="h-3.5 w-3.5 text-[#2563EB]" />
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#6B7280]">
              srl_db &bull; Cloudflare sync ready
            </div>
          </Link>
        ) : (
          <div className="rounded-lg border border-gray-200 bg-[#F9FAFB] p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#111827]">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
              Local DB Active
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#6B7280]">
              Works 100% offline
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (isMobile) {
    return <div className="flex h-full w-full flex-col">{content}</div>;
  }

  return (
    <div className="hidden md:flex md:flex-shrink-0">
      <div className="flex w-64 flex-col">{content}</div>
    </div>
  );
};
