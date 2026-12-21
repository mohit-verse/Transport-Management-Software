import { cn } from '../utils/utils';

export type StatusType =
  | 'success' | 'warning' | 'error' | 'info' | 'default'
  | 'CREATED' | 'LOADING' | 'IN_TRANSIT' | 'COMPLETED' | 'SETTLED' | 'CANCELLED'
  | 'GENERATED' | 'SUBMITTED' | 'PAID'
  | 'ACTIVE' | 'REVERSED'
  | 'AVAILABLE' | 'IN_TRIP' | 'UNDER_MAINTENANCE' | 'SOLD_REMOVED'
  | 'EXPIRED' | 'EXPIRING_SOON'
  | 'SYNCED' | 'SYNCING' | 'OFFLINE' | 'FAILED' | 'LOCAL_ONLY' | 'NEVER_SYNCED';

interface StatusBadgeProps {
  status: StatusType | string;
  label?: string;
  className?: string;
}

export const StatusBadge = ({ status, label, className }: StatusBadgeProps) => {
  const getStyle = () => {
    switch (status) {
      case 'PAID':
      case 'success':
      case 'COMPLETED':
      case 'SETTLED':
      case 'ACTIVE':
      case 'AVAILABLE':
      case 'SYNCED':
        return 'bg-[#DCFCE7] text-[#166534]';
      case 'SUBMITTED':
      case 'info':
      case 'IN_TRANSIT':
      case 'IN_TRIP':
      case 'SYNCING':
        return 'bg-[#DBEAFE] text-[#1E40AF]';
      case 'GENERATED':
      case 'warning':
      case 'LOADING':
      case 'UNDER_MAINTENANCE':
      case 'EXPIRING_SOON':
      case 'OFFLINE':
      case 'LOCAL_ONLY':
        return 'bg-[#FEF3C7] text-[#92400E]';
      case 'CANCELLED':
      case 'error':
      case 'REVERSED':
      case 'SOLD_REMOVED':
      case 'EXPIRED':
      case 'FAILED':
        return 'bg-[#FEE2E2] text-[#991B1B]';
      case 'default':
      case 'CREATED':
      case 'NEVER_SYNCED':
      default:
        return 'bg-[#F3F4F6] text-[#374151]';
    }
  };

  const getLabel = () => {
    if (label) return label;
    switch (status) {
      case 'CREATED': return 'Created';
      case 'LOADING': return 'Loading';
      case 'IN_TRANSIT': return 'In Transit';
      case 'COMPLETED': return 'Completed';
      case 'SETTLED': return 'Settled';
      case 'CANCELLED': return 'Cancelled';
      case 'GENERATED': return 'Generated';
      case 'SUBMITTED': return 'Submitted';
      case 'PAID': return 'Paid';
      case 'ACTIVE': return 'Active';
      case 'REVERSED': return 'Reversed';
      case 'AVAILABLE': return 'Available';
      case 'IN_TRIP': return 'In Trip';
      case 'UNDER_MAINTENANCE': return 'Under Maintenance';
      case 'SOLD_REMOVED': return 'Sold / Removed';
      case 'EXPIRED': return 'Expired';
      case 'EXPIRING_SOON': return 'Expiring Soon';
      case 'SYNCED': return 'Synced';
      case 'SYNCING': return 'Syncing';
      case 'OFFLINE': return 'Offline';
      case 'FAILED': return 'Failed';
      case 'LOCAL_ONLY': return 'Local Only';
      case 'NEVER_SYNCED': return 'Not Synced';
      default: return String(status);
    }
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap',
        getStyle(),
        className
      )}
    >
      {getLabel()}
    </span>
  );
};
