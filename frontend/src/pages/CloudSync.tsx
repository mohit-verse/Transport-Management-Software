import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Cloud,
  CloudOff,
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Shield,
  Download,
} from 'lucide-react';
import api from '../services/api';
import { PageContainer } from '../components/PageContainer';
import { Card, CardHeader, CardContent } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { DetailSkeleton } from '../components/ui/Skeleton';
import { formatBytesCompact, formatSyncTimestamp, resolveAppMode } from '../utils/runtimeMode';

export default function CloudSync() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'warning'; msg: string } | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['sync-status'],
    queryFn: async () => {
      const res = await api.get('/api/sync/status');
      return res.data.data;
    },
  });

  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [autoSyncTime, setAutoSyncTime] = useState('23:00');
  const [catchUpOnBoot, setCatchUpOnBoot] = useState(true);
  const [retryOnFailure, setRetryOnFailure] = useState(true);
  const [retentionCount, setRetentionCount] = useState(30);
  const [r2AccountId, setR2AccountId] = useState('');
  const [r2BucketName, setR2BucketName] = useState('');
  const [hostedDbConfigured, setHostedDbConfigured] = useState(false);

  useEffect(() => {
    if (data?.state) {
      setAutoSyncEnabled(Boolean(data.state.auto_sync_enabled));
      setAutoSyncTime(data.state.auto_sync_time || '23:00');
      setCatchUpOnBoot(Boolean(data.state.catch_up_on_boot));
      setRetryOnFailure(Boolean(data.state.retry_on_failure));
      setRetentionCount(Number(data.state.retention_count || 30));
      setR2AccountId(data.state.r2_account_id || '');
      setR2BucketName(data.state.r2_bucket_name || '');
      setHostedDbConfigured(Boolean(data.state.hosted_db_configured));
    }
  }, [data]);

  const appMode = resolveAppMode(data?.appMode);
  const isWeb = appMode === 'web';
  const r2Configured = Boolean(data?.cloudConfig?.r2Configured);
  const r2HasKeys = Boolean(data?.cloudConfig?.r2HasKeys);
  const hostedConfigured = Boolean(data?.cloudConfig?.hostedDbConfigured);
  const cloudConfigured = Boolean(data?.cloudConfig?.overallConfigured);
  const missingList: string[] = data?.cloudConfig?.missing || [];

  const lastLocalSyncAt =
    data?.lastLocalSync?.completed_at ||
    data?.lastLocalSync?.started_at ||
    data?.state?.last_sync_at ||
    null;
  const lastR2At = data?.lastR2Backup?.completed_at || data?.lastR2Backup?.started_at || null;

  const syncNowMutation = useMutation({
    mutationFn: () => api.post('/api/sync/now'),
    onSuccess: (res: any) => {
      const run = res?.data?.data;
      const pushed = run?.outbox_pushed ?? 0;
      const pulled = run?.remote_pulled ?? 0;
      const status = run?.status || 'SUCCESS';
      const r2Note = run?.r2_object_key
        ? ` R2 backup uploaded: ${run.r2_object_key} (${formatBytesCompact(Number(run.db_snapshot_bytes || 0))})${run.r2_pruned_count ? `, pruned ${run.r2_pruned_count} old snapshot(s)` : ''}.`
        : '';

      if (isWeb) {
        setFeedback({
          type: status === 'PARTIAL' ? 'warning' : 'success',
          msg: `Cloud database backup completed.${r2Note}`,
        });
      } else {
        const prefix =
          hostedConfigured
            ? status === 'PARTIAL'
              ? `Sync finished with warnings (pushed ${pushed}, pulled ${pulled}): ${run?.error_message || ''}`
              : `2-way Supabase sync completed cleanly (pushed ${pushed}, pulled ${pulled}).`
            : 'Database snapshot uploaded to Cloudflare R2.';
        setFeedback({
          type: status === 'PARTIAL' ? 'warning' : 'success',
          msg: `${prefix}${r2Note}`,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Cloud sync failed.';
      setFeedback({ type: 'error', msg });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
  });

  const downloadBackupMutation = useMutation({
    mutationFn: async () => {
      const res = await api.get('/api/sync/local-backup', { responseType: 'blob' });
      const disposition = res.headers['content-disposition'] || '';
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match ? match[1] : `srl_backup_${Date.now()}.dump`;
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return filename;
    },
    onSuccess: (filename) => {
      setFeedback({ type: 'success', msg: `PostgreSQL snapshot downloaded: ${filename}` });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.error?.message || 'Failed to create backup snapshot.' });
    },
  });

  const saveScheduleMutation = useMutation({
    mutationFn: () =>
      api.post('/api/sync/schedule', {
        auto_sync_enabled: autoSyncEnabled,
        auto_sync_time: autoSyncTime,
        catch_up_on_boot: catchUpOnBoot,
        retry_on_failure: retryOnFailure,
        retention_count: retentionCount,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', msg: 'Automatic sync schedule preference saved.' });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.error?.message || 'Failed to save schedule.' });
    },
  });

  const saveConfigMutation = useMutation({
    mutationFn: () =>
      api.post('/api/sync/config', {
        r2_account_id: r2AccountId,
        r2_bucket_name: r2BucketName,
        hosted_db_configured: hostedDbConfigured,
      }),
    onSuccess: () => {
      setFeedback({
        type: r2HasKeys ? 'success' : 'warning',
        msg: r2HasKeys
          ? 'Cloudflare R2 settings saved and API keys are detected.'
          : 'Cloudflare identifiers saved. Add R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY in backend/.env to enable remote uploads.',
      });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.error?.message || 'Failed to save configuration.' });
    },
  });

  const dbSizeText = formatBytesCompact(data?.database?.sizeBytes ?? data?.localDb?.sizeBytes ?? 0);

  return (
    <PageContainer
      title={isWeb ? 'Cloud Database & R2 Backups' : 'Local Database & Cloudflare Sync'}
      subtitle={
        isWeb
          ? 'Connected directly to the cloud database. Review the last local desktop sync to avoid edit conflicts.'
          : 'Sync local PostgreSQL with Supabase and upload verified snapshots to Cloudflare R2.'
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => downloadBackupMutation.mutate()}
            disabled={downloadBackupMutation.isPending}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {downloadBackupMutation.isPending ? 'Creating Dump...' : isWeb ? 'Download Cloud Backup' : 'Download Local Backup'}
          </Button>
          {(!isWeb || r2Configured) && (
            <Button
              onClick={() => syncNowMutation.mutate()}
              disabled={syncNowMutation.isPending}
            >
              <RefreshCw className={`mr-1.5 h-4 w-4 ${syncNowMutation.isPending ? 'animate-spin' : ''}`} />
              {syncNowMutation.isPending
                ? isWeb
                  ? 'Backing up...'
                  : 'Syncing...'
                : isWeb
                ? 'Backup Cloud DB to R2'
                : 'Sync & Backup Now'}
            </Button>
          )}
        </div>
      }
    >
      <Breadcrumb items={[{ label: 'Dashboard', to: '/dashboard' }, { label: isWeb ? 'Cloud Status & Backups' : 'Cloud Sync & Backup' }]} />

      {isError && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>Failed to load sync status: {(error as any)?.response?.data?.error?.message || (error as any)?.message}</span>
        </div>
      )}

      {!isLoading && isWeb && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] p-4 text-sm text-[#166534]">
          <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" />
          <div>
            <div className="font-semibold">Cloud Database Connected (Web Mode)</div>
            <p className="mt-0.5 text-xs">
              This web app reads and writes directly to the hosted cloud database. Two-way local↔cloud sync runs from the SSRL desktop app.
              {lastLocalSyncAt ? (
                <> Last sync from local database: <strong>{formatSyncTimestamp(lastLocalSyncAt)}</strong>.</>
              ) : (
                <> No local-to-cloud sync has been recorded yet.</>
              )}
            </p>
          </div>
        </div>
      )}

      {!isLoading && !isWeb && !cloudConfigured && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-[#FEF3C7] p-4 text-sm text-[#92400E]">
          <CloudOff className="mt-0.5 h-5 w-5 flex-shrink-0" />
          <div>
            <div className="font-semibold">Cloud Sync &amp; Backup Are Not Configured</div>
            <p className="mt-0.5 text-xs">
              Your software is currently running in <strong>Local-Only Mode</strong> on this machine. Nothing is being synced or uploaded to Cloudflare.
              {missingList.length > 0 && (
                <> Missing: <strong>{missingList.join(', ')}</strong>.</>
              )}
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`mb-4 flex items-start gap-2 rounded-lg border p-3 text-sm ${
            feedback.type === 'success'
              ? 'border-green-200 bg-[#DCFCE7] text-[#166534]'
              : feedback.type === 'warning'
              ? 'border-amber-200 bg-[#FEF3C7] text-[#92400E]'
              : 'border-red-200 bg-[#FEE2E2] text-[#991B1B]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {isLoading ? (
        <DetailSkeleton />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardContent className="pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-[#6B7280]">
                    <Database className="h-4 w-4 text-[#111111]" /> {isWeb ? 'Cloud Database' : 'Local PostgreSQL'}
                  </span>
                  <StatusBadge status="success" label={data?.database?.status || data?.localDb?.status || 'CONNECTED'} />
                </div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#111827]">
                  {dbSizeText}
                </div>
                <p className="mt-1 text-xs text-[#6B7280]">
                  {isWeb ? 'Primary hosted PostgreSQL database' : `Live local database (${data?.localDb?.database || 'srl_db'})`}
                </p>
              </CardContent>
            </Card>

            {isWeb ? (
              <Card>
                <CardContent className="pt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-sm font-medium text-[#6B7280]">
                      <RefreshCw className="h-4 w-4 text-[#111111]" /> Last Sync from Local DB
                    </span>
                    <StatusBadge
                      status={lastLocalSyncAt ? 'SYNCED' : 'LOCAL_ONLY'}
                      label={lastLocalSyncAt ? data?.lastLocalSync?.status || 'SYNCED' : 'No Sync Yet'}
                    />
                  </div>
                  <div className="text-sm font-semibold text-[#111827]">
                    {lastLocalSyncAt ? formatSyncTimestamp(lastLocalSyncAt) : 'No desktop sync recorded'}
                  </div>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    {data?.lastLocalSync
                      ? `Pushed ${data.lastLocalSync.outbox_pushed ?? 0} · Pulled ${data.lastLocalSync.remote_pulled ?? 0} row(s)`
                      : 'Check before making concurrent edits'}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="pt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-sm font-medium text-[#6B7280]">
                      <RefreshCw className="h-4 w-4 text-[#111111]" /> 2-Way Sync Outbox
                    </span>
                    <StatusBadge
                      status={!hostedConfigured ? 'LOCAL_ONLY' : data?.pendingOutboxCount === 0 ? 'SYNCED' : 'warning'}
                      label={!hostedConfigured ? 'No Hosted DB' : `${data?.pendingOutboxCount || 0} Pending`}
                    />
                  </div>
                  <div className="font-mono text-xl font-bold tabular-nums text-[#111827]">
                    {data?.pendingOutboxCount ?? 0} events
                  </div>
                  <p className="mt-1 text-xs text-[#6B7280]">Queued changes awaiting Supabase sync</p>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardContent className="pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-[#6B7280]">
                    {r2Configured ? (
                      <Cloud className="h-4 w-4 text-[#111111]" />
                    ) : (
                      <CloudOff className="h-4 w-4 text-[#92400E]" />
                    )}
                    Cloudflare R2 Backup
                  </span>
                  <StatusBadge
                    status={
                      !r2Configured
                        ? 'LOCAL_ONLY'
                        : lastR2At
                        ? 'SYNCED'
                        : 'warning'
                    }
                    label={!r2Configured ? 'Not Configured' : lastR2At ? 'UPLOADED' : 'READY'}
                  />
                </div>
                <div className="text-sm font-semibold text-[#111827]">
                  {lastR2At
                    ? formatSyncTimestamp(lastR2At)
                    : r2Configured
                    ? 'Ready — no backup uploaded yet'
                    : 'Not configured'}
                </div>
                <p className="mt-1 text-xs text-[#6B7280]">
                  {data?.lastR2Backup?.db_snapshot_bytes
                    ? `Last snapshot: ${formatBytesCompact(data.lastR2Backup.db_snapshot_bytes)}`
                    : !isWeb && autoSyncEnabled && r2Configured
                    ? `Scheduled daily at ${autoSyncTime} IST`
                    : 'Encrypted S3-compatible pg_dump backups'}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {!isWeb && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2 font-semibold text-[#111827]">
                    <Clock className="h-4 w-4 text-[#111111]" />
                    Everyday Automatic Sync Schedule
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <label className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#374151]">Enable Daily Automatic Sync &amp; R2 Backup</span>
                    <input
                      type="checkbox"
                      checked={autoSyncEnabled}
                      onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                      className="h-4 w-4 rounded text-[#111111]"
                    />
                  </label>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#374151]">Daily Sync Time (IST)</label>
                    <input
                      type="time"
                      value={autoSyncTime}
                      onChange={(e) => setAutoSyncTime(e.target.value)}
                      className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                    />
                  </div>
                  <label className="flex items-center justify-between">
                    <span className="text-sm text-[#374151]">Catch-up sync on app launch if missed</span>
                    <input
                      type="checkbox"
                      checked={catchUpOnBoot}
                      onChange={(e) => setCatchUpOnBoot(e.target.checked)}
                      className="h-4 w-4 rounded text-[#111111]"
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span className="text-sm text-[#374151]">Retry automatically when internet returns</span>
                    <input
                      type="checkbox"
                      checked={retryOnFailure}
                      onChange={(e) => setRetryOnFailure(e.target.checked)}
                      className="h-4 w-4 rounded text-[#111111]"
                    />
                  </label>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#374151]">Cloud Backup Retention (snapshots)</label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={retentionCount}
                      onChange={(e) => setRetentionCount(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                    />
                  </div>
                  <div className="flex justify-end pt-2">
                    <Button onClick={() => saveScheduleMutation.mutate()} disabled={saveScheduleMutation.isPending}>
                      Save Schedule
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className={isWeb ? 'lg:col-span-2' : ''}>
              <CardHeader>
                <div className="flex items-center gap-2 font-semibold text-[#111827]">
                  <Shield className="h-4 w-4 text-[#111111]" />
                  Cloudflare R2 {isWeb ? 'Backup Configuration' : '& Hosted DB Configuration'}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className={`grid grid-cols-1 gap-4 ${isWeb ? 'md:grid-cols-2' : ''}`}>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#374151]">Cloudflare Account ID</label>
                    <input
                      type="text"
                      value={r2AccountId}
                      onChange={(e) => setR2AccountId(e.target.value)}
                      placeholder="Not configured"
                      className="h-10 w-full rounded-lg border border-gray-300 px-3 font-mono text-sm focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#374151]">R2 Bucket Name</label>
                    <input
                      type="text"
                      value={r2BucketName}
                      onChange={(e) => setR2BucketName(e.target.value)}
                      placeholder="e.g. srl-storage-backups"
                      className="h-10 w-full rounded-lg border border-gray-300 px-3 font-mono text-sm focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                    />
                  </div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-[#F9FAFB] p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B7280]">R2 API Keys in backend/.env</span>
                    <StatusBadge
                      status={r2HasKeys ? 'success' : 'LOCAL_ONLY'}
                      label={r2HasKeys ? 'Configured' : 'Missing'}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B7280]">R2 Backup Uploads Ready</span>
                    <StatusBadge
                      status={r2Configured ? 'success' : 'LOCAL_ONLY'}
                      label={r2Configured ? 'Ready' : 'Incomplete'}
                    />
                  </div>
                  {!isWeb && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#6B7280]">Hosted PostgreSQL URL in backend/.env</span>
                      <StatusBadge
                        status={hostedConfigured ? 'success' : 'LOCAL_ONLY'}
                        label={hostedConfigured ? 'Configured' : 'Missing'}
                      />
                    </div>
                  )}
                </div>
                <div className="flex justify-end pt-2">
                  <Button onClick={() => saveConfigMutation.mutate()} disabled={saveConfigMutation.isPending}>
                    Save Configuration
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="font-semibold text-[#111827]">Sync &amp; Backup History</div>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-[#F9FAFB]">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Date &amp; Time</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Trigger</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-[#6B7280]">Rows</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-[#6B7280]">Snapshot</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">R2 Object / Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {(data?.runs || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#6B7280]">
                        No sync attempts recorded yet. You can download a PostgreSQL backup above anytime.
                      </td>
                    </tr>
                  ) : (
                    data.runs.map((run: any) => (
                      <tr key={run.id} className="hover:bg-[#F8FAFC]">
                        <td className="whitespace-nowrap px-4 py-3 text-[#111827]">
                          {new Date(run.started_at).toLocaleString('en-IN')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusBadge status="info" label={run.trigger_type} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-[#374151]">
                          {run.outbox_pushed || run.remote_pulled
                            ? `↑${run.outbox_pushed ?? 0} ↓${run.remote_pulled ?? 0}`
                            : '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                          {run.db_snapshot_bytes ? formatBytesCompact(Number(run.db_snapshot_bytes)) : '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusBadge
                            status={
                              run.status === 'SUCCESS'
                                ? 'SYNCED'
                                : run.status === 'FAILED'
                                ? 'FAILED'
                                : 'SYNCING'
                            }
                            label={run.status}
                          />
                        </td>
                        <td className="px-4 py-3 text-xs text-[#6B7280]">
                          {run.error_message ? (
                            <span className="text-[#991B1B]">{run.error_message}</span>
                          ) : run.r2_object_key ? (
                            <span className="font-mono text-[11px] text-[#374151]">
                              {run.r2_object_key}
                              {run.sha256_checksum ? ` · ${run.sha256_checksum.slice(0, 10)}…` : ''}
                            </span>
                          ) : run.sha256_checksum ? (
                            `SHA-256: ${run.sha256_checksum.slice(0, 12)}…`
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </PageContainer>
  );
}
