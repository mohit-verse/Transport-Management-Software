import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, ArrowLeft } from 'lucide-react';
import { cn } from '../../utils/utils';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export interface NavigationFromState {
  pathname: string;
  search?: string;
  label?: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  fallbackBackTo?: string;
  showBack?: boolean;
  className?: string;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({
  items,
  fallbackBackTo,
  showBack = false,
  className,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const fromState = (location.state as { from?: NavigationFromState } | null)?.from;

  const effectiveItems: BreadcrumbItem[] = React.useMemo(() => {
    if (fromState?.pathname && items.length >= 2) {
      const originLabel = fromState.label || inferLabelFromPath(fromState.pathname);
      return [
        { label: originLabel, to: `${fromState.pathname}${fromState.search || ''}` },
        ...items.slice(-1),
      ];
    }
    return items;
  }, [fromState, items]);

  const handleBack = () => {
    if (fromState?.pathname) {
      navigate(`${fromState.pathname}${fromState.search || ''}`);
    } else if (fallbackBackTo) {
      navigate(fallbackBackTo);
    } else {
      navigate(-1);
    }
  };

  return (
    <div className={cn('mb-3 flex flex-wrap items-center gap-2 text-xs text-[#6B7280]', className)}>
      {showBack && (
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-[#374151] hover:border-gray-300 hover:bg-gray-50 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{fromState?.label ? `Back to ${fromState.label}` : 'Back'}</span>
        </button>
      )}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 flex-wrap">
        {effectiveItems.map((item, idx) => {
          const isLast = idx === effectiveItems.length - 1;
          return (
            <React.Fragment key={`${item.label}-${idx}`}>
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#CBD5E1]" aria-hidden="true" />}
              {item.to && !isLast ? (
                <Link
                  to={item.to}
                  className="font-medium text-[#6B7280] hover:text-[#2563EB] transition-colors"
                >
                  {item.label}
                </Link>
              ) : (
                <span className={cn(isLast ? 'font-semibold text-[#111827]' : 'text-[#6B7280]')}>
                  {item.label}
                </span>
              )}
            </React.Fragment>
          );
        })}
      </nav>
    </div>
  );
};

function inferLabelFromPath(pathname: string): string {
  if (pathname.startsWith('/payments/')) return 'Payment';
  if (pathname.startsWith('/payments')) return 'Payments';
  if (pathname.startsWith('/bills/')) return 'Bill';
  if (pathname.startsWith('/bills')) return 'Bills';
  if (pathname.startsWith('/trips/')) return 'Trip';
  if (pathname.startsWith('/trips')) return 'Trips';
  if (pathname.startsWith('/parties/')) return 'Party';
  if (pathname.startsWith('/parties')) return 'Parties';
  if (pathname.startsWith('/vehicle-owners/')) return 'Vehicle Owner';
  if (pathname.startsWith('/vehicle-owners')) return 'Vehicle Owners';
  if (pathname.startsWith('/market-vehicles')) return 'Market Vehicles';
  if (pathname.startsWith('/own-fleet')) return 'Own Fleet';
  if (pathname.startsWith('/documents')) return 'Documents';
  if (pathname.startsWith('/reports')) return 'Reports';
  if (pathname.startsWith('/settings/sync')) return 'Cloud Sync';
  if (pathname.startsWith('/settings/users')) return 'Users & Roles';
  if (pathname.startsWith('/settings/system')) return 'System Settings';
  if (pathname.startsWith('/settings/billing')) return 'Billing Settings';
  return 'Dashboard';
}

export function buildFromState(pathname: string, search: string, label: string) {
  return { from: { pathname, search, label } as NavigationFromState };
}
