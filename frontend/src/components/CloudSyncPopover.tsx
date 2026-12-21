import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Cloud, RefreshCw } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { StatusBadge } from './StatusBadge';

export interface SyncStatusSummary {
  localDb?: { status: string; sizeBytes: number };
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

  const syncMutation = useMutation({
    mutationFn: () => api.post('/api/sync/now'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
  });

  const lastStatus = data?.state?.last_sync_status;
  const badgeStatus = syncMutation.isPending
    ? 'SYNCING'
    : lastStatus === 'SUCCESS'
    ? 'SYNCED'
    : lastStatus === 'FAILED'
    ? 'FAILED'
    : data?.state?.r2_bucket_name
    ? 'OFFLINE'
    : 'LOCAL_ONLY';

  const badgeLabel = syncMutation.isPending
    ? 'SYNCING'
    : lastStatus === 'SUCCESS'
    ? 'SYNCED'
    : lastStatus === 'FAILED'
    ? 'FAILED'
    : data?.state?.r2_bucket_name
    ? 'PENDING'
    : 'LOCAL ONLY';

  const lastSyncText = data?.state?.last_sync_at
    ? new Date(data.state.last_sync_at).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Not yet backed up';

  const nextAutoText =
    data?.state?.auto_sync_enabled === false
      ? 'Disabled'
      : `Daily, ${data?.state?.auto_sync_time || '23:00'} IST`;

  return (
    <div
      role="dialog"
      aria-label="Local DB and Cloud Sync status"
      className="absolute right-0 mt-2 w-[360px] max-w-[90vw] rounded-xl border border-gray-200 bg-white p-4 shadow-lg z-50"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
          <Cloud className="h-4 w-4 text-[#2563EB]" />
          <span>Local DB &amp; Cloud Sync</span>
        </div>
        <StatusBadge status={badgeStatus} label={badgeLabel} />
      </div>

      <div className="rounded-lg border border-gray-200 bg-[#F9FAFB] p-3 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#6B7280]">Local PostgreSQL</span>
          <span className="font-semibold text-[#166534]">Connected (srl_db)</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#6B7280]">Last Cloudflare R2 Sync</span>
          <span className="font-medium text-[#111827]">{lastSyncText}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#6B7280]">Next Auto Daily Sync</span>
          <span className="font-medium text-[#2563EB]">{nextAutoText}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#6B7280]">Pending Sync Events</span>
          <span className="font-mono font-medium text-[#111827]">
            {data?.pendingOutboxCount ?? 0} queued
          </span>
        </div>
      </div>

      {user?.role === 'OWNER' && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
            <span>{syncMutation.isPending ? 'Syncing...' : 'Sync Now'}</span>
          </button>
          <Link
            to="/settings/sync"
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium text-[#111827] hover:bg-gray-50"
          >
            Sync Center
          </Link>
        </div>
      )}
    </div>
  );
};
