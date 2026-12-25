import React from 'react';
import { cn } from '../utils/utils';

export type StatusType =
  | 'success' | 'warning' | 'error' | 'info' | 'default'
  | 'CREATED' | 'LOADING' | 'IN_TRANSIT' | 'COMPLETED' | 'SETTLED' | 'CANCELLED'
  | 'GENERATED' | 'SUBMITTED' | 'PAID'
  | 'ACTIVE' | 'REVERSED'
  | 'AVAILABLE' | 'IN_TRIP' | 'UNDER_MAINTENANCE' | 'SOLD_REMOVED'
  | 'EXPIRED' | 'EXPIRING_SOON'
  | 'SYNCED' | 'SYNCING' | 'OFFLINE' | 'FAILED' | 'LOCAL_ONLY' | 'NEVER_SYNCED';

const STATUS_STYLES: Record<string, string> = {
  SETTLED: 'srl-gradient text-[#0A0A0A]',
  IN_TRIP: 'srl-gradient text-[#0A0A0A]',
  SYNCED: 'srl-gradient text-[#0A0A0A]',
  PAID: 'bg-[#111111] text-white',
  ACTIVE: 'bg-[#111111] text-white',
  IN_TRANSIT: 'bg-[#111111] text-white',
  AVAILABLE: 'bg-[#111111] text-white',
  COMPLETED: 'bg-[#F0F0F0] text-[#0A0A0A] border border-[#CFCFCF]',
  success: 'bg-[#F0F0F0] text-[#0A0A0A] border border-[#CFCFCF]',
  info: 'bg-[#F0F0F0] text-[#0A0A0A] border border-[#CFCFCF]',
  SUBMITTED: 'bg-[#FDEEE8] text-[#B8390F] border border-[#E14F1F]/50',
  LOADING: 'bg-[#FDEEE8] text-[#B8390F] border border-[#E14F1F]/50',
  UNDER_MAINTENANCE: 'bg-[#FDEEE8] text-[#B8390F] border border-[#E14F1F]/50',
  EXPIRING_SOON: 'bg-[#FDEEE8] text-[#B8390F] border border-[#E14F1F]/50',
  SYNCING: 'bg-[#FDEEE8] text-[#B8390F] border border-[#E14F1F]/50',
  warning: 'bg-[#FDEEE8] text-[#B8390F] border border-[#E14F1F]/50',
  CANCELLED: 'bg-white text-[#0A0A0A] border border-[#111111]',
  REVERSED: 'bg-white text-[#0A0A0A] border border-[#111111]',
  SOLD_REMOVED: 'bg-white text-[#0A0A0A] border border-[#111111]',
  EXPIRED: 'bg-white text-[#0A0A0A] border border-[#111111]',
  FAILED: 'bg-white text-[#0A0A0A] border border-[#111111]',
  error: 'bg-white text-[#0A0A0A] border border-[#111111]',
  GENERATED: 'bg-[#F0F0F0] text-[#4A4A4A] border border-[#E4E4E4]',
  CREATED: 'bg-[#F0F0F0] text-[#4A4A4A] border border-[#E4E4E4]',
  OFFLINE: 'bg-[#F0F0F0] text-[#4A4A4A] border border-[#E4E4E4]',
  LOCAL_ONLY: 'bg-[#F0F0F0] text-[#4A4A4A] border border-[#E4E4E4]',
  NEVER_SYNCED: 'bg-[#F0F0F0] text-[#4A4A4A] border border-[#E4E4E4]',
  default: 'bg-[#F0F0F0] text-[#4A4A4A] border border-[#E4E4E4]',
};

const DEFAULT_STYLE = 'bg-[#F0F0F0] text-[#4A4A4A] border border-[#E4E4E4]';

const STATUS_LABELS: Record<string, string> = {
  CREATED: 'Created',
  LOADING: 'Loading',
  IN_TRANSIT: 'In Transit',
  COMPLETED: 'Completed',
  SETTLED: 'Settled',
  CANCELLED: 'Cancelled',
  GENERATED: 'Generated',
  SUBMITTED: 'Submitted',
  PAID: 'Paid',
  ACTIVE: 'Active',
  REVERSED: 'Reversed',
  AVAILABLE: 'Available',
  IN_TRIP: 'In Trip',
  UNDER_MAINTENANCE: 'Under Maintenance',
  SOLD_REMOVED: 'Sold / Removed',
  EXPIRED: 'Expired',
  EXPIRING_SOON: 'Expiring Soon',
  SYNCED: 'Synced',
  SYNCING: 'Syncing',
  OFFLINE: 'Offline',
  FAILED: 'Failed',
  LOCAL_ONLY: 'Local Only',
  NEVER_SYNCED: 'Not Synced',
};

interface StatusBadgeProps {
  status: StatusType | string;
  label?: string;
  className?: string;
}

export const StatusBadge = React.memo(({ status, label, className }: StatusBadgeProps) => {
  const key = String(status);
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-tight whitespace-nowrap transition-[background-color,color,border-color,transform] duration-150',
        STATUS_STYLES[key] || DEFAULT_STYLE,
        className
      )}
    >
      {label || STATUS_LABELS[key] || key}
    </span>
  );
});

StatusBadge.displayName = 'StatusBadge';
