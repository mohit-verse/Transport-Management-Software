import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Cloud, CloudOff, RefreshCw, AlertTriangle } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { StatusBadge } from './StatusBadge';

export interface SyncStatusSummary {
  localDb?: { status: string; database?: string; sizeBytes: number };
  cloudConfig?: {
    r2Configured: boolean;
    hostedDbConfigured: boolean;
    overallConfigured: boolean;
    missing: string[];
  };
  pendingOutboxCount?: number;
  state?: {
    auto_sync_enabled?: boolean;
    auto_sync_time?: string;
    last_sync_at?: string | null;
    last_sync_status?: string;
    r2_bucket_name?: string | null;
  } | null;
}

interface CloudSyncPopoverProps {
  data?: SyncStatusSummary | null;
  onClose: () => void;
}

export const CloudSyncPopover: React.FC<CloudSyncPopoverProps> = ({ data, onClose }) => {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [syncError, setSyncError] = React.useState<string | null>(null);

  const syncMutation = useMutation({
    mutationFn: () => api.post('/api/sync/now'),
    onSuccess: () => {
      setSyncError(null);
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
    onError: (err: any) => {
      setSyncError(
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          'Cloud sync failed.'
      );
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
  });

  const configured = Boolean(data?.cloudConfig?.overallConfigured);
  const lastStatus = data?.state?.last_sync_status;

  const badgeStatus = syncMutation.isPending
    ? 'SYNCING'
    : !configured
    ? 'LOCAL_ONLY'
    : lastStatus === 'SUCCESS'
    ? 'SYNCED'
    : lastStatus === 'FAILED'
    ? 'FAILED'
    : 'OFFLINE';

  const badgeLabel = syncMutation.isPending
    ? 'SYNCING'
    : !configured
    ? 'NOT CONFIGURED'
    : lastStatus === 'SUCCESS'
    ? 'SYNCED'
    : lastStatus === 'FAILED'
    ? 'FAILED'
    : 'NEVER SYNCED';

  const lastSyncText = !configured
    ? 'Not configured'
    : data?.state?.last_sync_at
    ? new Date(data.state.last_sync_at).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'No successful backup yet';

  const nextAutoText = !configured
    ? 'Paused (configure R2 first)'
    : data?.state?.auto_sync_enabled === false
    ? 'Disabled'
    : `Daily, ${data?.state?.auto_sync_time || '23:00'} IST`;

  return (
    <div
      role="dialog"
      aria-label="Local DB and Cloud Sync status"
      className="animate-dropdown-in absolute right-0 z-50 mt-2.5 w-[360px] max-w-[90vw] rounded-3xl border border-[#E4E4E4] bg-white p-5 shadow-[0_24px_64px_rgba(0,0,0,0.18)]"
    >
      <div className="mb-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-[#0A0A0A]">
          {configured ? (
            <Cloud className="h-4 w-4 text-[#0A0A0A]" />
          ) : (
            <CloudOff className="h-4 w-4 text-[#B8390F]" />
          )}
          <span>Local DB &amp; Cloud Sync</span>
        </div>
        <StatusBadge status={badgeStatus} label={badgeLabel} />
      </div>

      <div className="space-y-2 rounded-2xl border border-[#E4E4E4] bg-[#F7F7F7] p-3.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#4A4A4A]">Local PostgreSQL</span>
          <span className="font-semibold text-[#0A0A0A]">Connected (srl_db)</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#4A4A4A]">Last Cloudflare R2 Sync</span>
          <span className={configured ? 'font-mono font-semibold text-[#0A0A0A]' : 'font-medium text-[#B8390F]'}>
            {lastSyncText}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#4A4A4A]">Next Auto Daily Sync</span>
          <span className="font-mono font-semibold text-[#B8390F]">{nextAutoText}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#4A4A4A]">Pending Sync Events</span>
          <span className="font-mono font-semibold text-[#0A0A0A]">
            {data?.pendingOutboxCount ?? 0} queued
          </span>
        </div>
      </div>

      {!configured && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#E14F1F]/50 bg-[#FDEEE8] p-3 text-[11px] text-[#0A0A0A]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[#B8390F]" />
          <span>
            Cloudflare R2 credentials are not set up yet. Your data is stored only on this machine until configured.
          </span>
        </div>
      )}

      {syncError && (
        <div className="mt-3 rounded-2xl border border-[#E14F1F] bg-[#FDEEE8] p-3 text-[11px] font-medium text-[#B8390F]">
          {syncError}
        </div>
      )}

      {user?.role === 'OWNER' && (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#111111] px-4 text-[13px] font-semibold text-white hover:bg-[#1F1F1F] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
            <span>{syncMutation.isPending ? 'Syncing...' : 'Sync Now'}</span>
          </button>
          <Link
            to="/settings/sync"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-full border border-[#CFCFCF] bg-white px-4 text-[13px] font-semibold text-[#0A0A0A] hover:bg-[#F7F7F7]"
          >
            Sync Center
          </Link>
        </div>
      )}
    </div>
  );
};
