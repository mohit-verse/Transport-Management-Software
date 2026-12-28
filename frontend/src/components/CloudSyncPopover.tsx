import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Cloud, CloudOff, RefreshCw, AlertTriangle, CheckCircle2, Database } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { StatusBadge } from './StatusBadge';
import {
  formatBytesCompact,
  formatSyncTimestamp,
  resolveAppMode,
  type AppMode,
} from '../utils/runtimeMode';

export interface SyncStatusSummary {
  appMode?: AppMode;
  database?: {
    status: string;
    mode: AppMode;
    label: string;
    database?: string;
    sizeBytes: number;
  };
  localDb?: { status: string; database?: string; sizeBytes: number };
  cloudConfig?: {
    r2Configured: boolean;
    r2HasKeys?: boolean;
    r2HasBucket?: boolean;
    r2HasAccount?: boolean;
    r2Prefix?: string;
    hostedDbConfigured: boolean;
    overallConfigured: boolean;
    missing: string[];
  };
  pendingOutboxCount?: number;
  lastLocalSync?: {
    id: string;
    trigger_type: string;
    status: string;
    outbox_pushed?: number;
    remote_pulled?: number;
    db_snapshot_bytes?: number;
    sha256_checksum?: string;
    r2_object_key?: string;
    has_r2_backup?: boolean;
    started_at?: string;
    completed_at?: string | null;
  } | null;
  lastR2Backup?: {
    id: string;
    trigger_type: string;
    status: string;
    db_snapshot_bytes?: number;
    sha256_checksum?: string;
    r2_object_key?: string;
    started_at?: string;
    completed_at?: string | null;
  } | null;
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
  const [syncNotice, setSyncNotice] = React.useState<string | null>(null);

  const appMode = resolveAppMode(data?.appMode);
  const isWeb = appMode === 'web';
  const r2Configured = Boolean(data?.cloudConfig?.r2Configured);
  const hostedDbConfigured = Boolean(data?.cloudConfig?.hostedDbConfigured);
  const configured = Boolean(data?.cloudConfig?.overallConfigured);
  const lastStatus = data?.state?.last_sync_status;

  const syncMutation = useMutation({
    mutationFn: () => api.post('/api/sync/now'),
    onSuccess: (res: any) => {
      setSyncError(null);
      const run = res?.data?.data;
      if (isWeb) {
        setSyncNotice(
          run?.r2_object_key
            ? `Cloud DB backed up to R2 (${formatBytesCompact(Number(run.db_snapshot_bytes || 0))}).`
            : 'Cloud backup completed.'
        );
      } else {
        const parts: string[] = [];
        if (hostedDbConfigured) {
          parts.push(`2-way sync done (+${run?.outbox_pushed ?? 0} / ↓${run?.remote_pulled ?? 0})`);
        }
        if (run?.r2_object_key) {
          parts.push(`R2 backup uploaded`);
        }
        setSyncNotice(parts.length > 0 ? parts.join(' · ') : 'Sync completed.');
      }
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
    onError: (err: any) => {
      setSyncNotice(null);
      setSyncError(
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          'Cloud sync failed.'
      );
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
  });

  const badgeStatus = syncMutation.isPending
    ? 'SYNCING'
    : isWeb
    ? 'SYNCED'
    : !configured
    ? 'LOCAL_ONLY'
    : lastStatus === 'SUCCESS'
    ? 'SYNCED'
    : lastStatus === 'FAILED'
    ? 'FAILED'
    : lastStatus === 'PARTIAL'
    ? 'warning'
    : 'OFFLINE';

  const badgeLabel = syncMutation.isPending
    ? isWeb
      ? 'BACKING UP'
      : 'SYNCING'
    : isWeb
    ? 'CONNECTED'
    : !configured
    ? 'NOT CONFIGURED'
    : lastStatus === 'SUCCESS'
    ? 'SYNCED'
    : lastStatus === 'FAILED'
    ? 'FAILED'
    : lastStatus === 'PARTIAL'
    ? 'PARTIAL'
    : 'NEVER SYNCED';

  const lastLocalSyncAt =
    data?.lastLocalSync?.completed_at ||
    data?.lastLocalSync?.started_at ||
    data?.state?.last_sync_at ||
    null;

  const lastR2At = data?.lastR2Backup?.completed_at || data?.lastR2Backup?.started_at || null;

  const nextAutoText = !configured
    ? 'Paused (configure Hosted DB or R2)'
    : data?.state?.auto_sync_enabled === false
    ? 'Disabled'
    : `Daily, ${data?.state?.auto_sync_time || '23:00'} IST`;

  return (
    <div
      role="dialog"
      aria-label={isWeb ? 'Cloud Database and Local Backup status' : 'Local DB and Cloud Sync status'}
      className="w-[372px] max-w-[calc(100vw-24px)] rounded-3xl border border-[#E4E4E4] bg-white/95 p-5 shadow-[0_20px_48px_rgba(0,0,0,0.14)]"
    >
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[#0A0A0A]">
          {isWeb || configured ? (
            <Cloud className="h-4 w-4 text-[#0A0A0A]" />
          ) : (
            <CloudOff className="h-4 w-4 text-[#B8390F]" />
          )}
          <span>{isWeb ? 'Cloud Database Status' : 'Local DB & Cloud Sync'}</span>
        </div>
        <StatusBadge status={badgeStatus} label={badgeLabel} />
      </div>

      {isWeb ? (
        <>
          <div className="space-y-2 rounded-2xl border border-[#E4E4E4] bg-[#F7F7F7] p-3.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-[#4A4A4A]">
                <Database className="h-3.5 w-3.5 text-[#111111]" />
                Cloud Database
              </span>
              <span className="font-semibold text-[#166534]">Connected</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#4A4A4A]">Last Local DB Backup / Sync</span>
              <span className="font-mono font-semibold text-[#0A0A0A] text-right">
                {lastLocalSyncAt ? formatSyncTimestamp(lastLocalSyncAt) : 'No local sync yet'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#4A4A4A]">Last R2 Backup Snapshot</span>
              <span className="font-mono font-semibold text-[#0A0A0A] text-right">
                {lastR2At ? formatSyncTimestamp(lastR2At) : 'Not uploaded yet'}
              </span>
            </div>
            {data?.lastR2Backup?.db_snapshot_bytes ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#4A4A4A]">Latest Snapshot Size</span>
                <span className="font-mono font-semibold text-[#0A0A0A]">
                  {formatBytesCompact(data.lastR2Backup.db_snapshot_bytes)}
                </span>
              </div>
            ) : null}
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#E4E4E4] bg-[#F7F7F7] p-3 text-[11px] text-[#4A4A4A]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[#111111]" />
            <span>
              {lastLocalSyncAt
                ? 'Always check the last local sync time before editing the same records on both desktop and web to avoid conflicts.'
                : 'No sync from the desktop app has been recorded yet. Sync from the desktop app first so local and cloud stay aligned.'}
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="space-y-2 rounded-2xl border border-[#E4E4E4] bg-[#F7F7F7] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#4A4A4A]">Local PostgreSQL</span>
              <span className="font-semibold text-[#0A0A0A]">Connected (srl_db)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#4A4A4A]">Hosted DB (2-Way Sync)</span>
              <span className={hostedDbConfigured ? 'font-semibold text-[#166534]' : 'font-medium text-[#B8390F]'}>
                {hostedDbConfigured ? 'Configured' : 'Not configured'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#4A4A4A]">Cloudflare R2 Backup</span>
              <span className={r2Configured ? 'font-semibold text-[#166534]' : 'font-medium text-[#B8390F]'}>
                {r2Configured
                  ? lastR2At
                    ? formatSyncTimestamp(lastR2At)
                    : 'Configured'
                  : 'Not configured'}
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
                Neither Supabase Hosted DB nor Cloudflare R2 is configured yet. Your data is stored only on this machine until configured.
              </span>
            </div>
          )}
        </>
      )}

      {syncNotice && (
        <div className="mt-3 rounded-2xl border border-[#BBF7D0] bg-[#DCFCE7] p-3 text-[11px] font-medium text-[#166534]">
          {syncNotice}
        </div>
      )}

      {syncError && (
        <div className="mt-3 rounded-2xl border border-[#E14F1F] bg-[#FDEEE8] p-3 text-[11px] font-medium text-[#B8390F]">
          {syncError}
        </div>
      )}

      {user?.role === 'OWNER' && (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {(!isWeb || r2Configured) ? (
            <button
              type="button"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#111111] px-4 text-[13px] font-semibold text-white hover:bg-[#1F1F1F] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
              <span>
                {syncMutation.isPending
                  ? isWeb
                    ? 'Backing up...'
                    : 'Syncing...'
                  : isWeb
                  ? 'Backup to R2'
                  : 'Sync Now'}
              </span>
            </button>
          ) : (
            <div className="inline-flex h-10 items-center justify-center rounded-full border border-[#E4E4E4] bg-[#F7F7F7] px-3 text-[11px] font-medium text-[#595959]">
              Cloud DB Live
            </div>
          )}
          <Link
            to="/settings/sync"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-full border border-[#CFCFCF] bg-white px-4 text-[13px] font-semibold text-[#0A0A0A] hover:bg-[#F7F7F7]"
          >
            {isWeb ? 'Cloud Status' : 'Sync Center'}
          </Link>
        </div>
      )}
    </div>
  );
};
