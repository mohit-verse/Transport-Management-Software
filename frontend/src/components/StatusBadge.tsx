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
      case 'SETTLED':
      case 'IN_TRIP':
      case 'SYNCED':
        return 'srl-gradient text-[#0A0A0A]';
      case 'PAID':
      case 'ACTIVE':
      case 'IN_TRANSIT':
      case 'AVAILABLE':
        return 'bg-[#111111] text-white';
      case 'COMPLETED':
      case 'success':
      case 'info':
        return 'bg-[#F0F0F0] text-[#0A0A0A] border border-[#CFCFCF]';
      case 'SUBMITTED':
      case 'LOADING':
      case 'UNDER_MAINTENANCE':
      case 'EXPIRING_SOON':
      case 'SYNCING':
      case 'warning':
        return 'bg-[#FDEEE8] text-[#B8390F] border border-[#E14F1F]/50';
      case 'CANCELLED':
      case 'REVERSED':
      case 'SOLD_REMOVED':
      case 'EXPIRED':
      case 'FAILED':
      case 'error':
        return 'bg-white text-[#0A0A0A] border border-[#111111]';
      case 'GENERATED':
      case 'CREATED':
      case 'OFFLINE':
      case 'LOCAL_ONLY':
      case 'NEVER_SYNCED':
      case 'default':
      default:
        return 'bg-[#F0F0F0] text-[#4A4A4A] border border-[#E4E4E4]';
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
        'inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-tight whitespace-nowrap transition-[background-color,color,border-color,transform] duration-150',
        getStyle(),
        className
      )}
    >
      {getLabel()}
    </span>
  );
};
