import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Cloud, Database, RefreshCw, CheckCircle2, AlertTriangle, Clock, Shield } from 'lucide-react';
import api from '../services/api';
import { PageContainer } from '../components/PageContainer';
import { Card, CardHeader, CardContent } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';

export default function CloudSync() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const { data, isLoading } = useQuery({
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

  const syncNowMutation = useMutation({
    mutationFn: () => api.post('/api/sync/now'),
    onSuccess: () => {
      setFeedback({ type: 'success', msg: 'Local database snapshot & sync completed successfully.' });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Sync failed.' });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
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
      setFeedback({ type: 'success', msg: 'Everyday automatic sync schedule saved.' });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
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
      setFeedback({ type: 'success', msg: 'Cloudflare R2 & hosted database settings saved.' });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
    },
  });

  const formatBytes = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  return (
    <PageContainer
      title="Local Database & Cloudflare Sync"
      actions={
        <Button
          onClick={() => syncNowMutation.mutate()}
          disabled={syncNowMutation.isPending}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${syncNowMutation.isPending ? 'animate-spin' : ''}`} />
          {syncNowMutation.isPending ? 'Syncing...' : 'Sync Now'}
        </Button>
      }
    >
      {feedback && (
        <div
          className={`mb-4 p-3 rounded-md border text-sm flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* 3-Card Health Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-500 flex items-center gap-1.5">
                <Database className="h-4 w-4 text-blue-600" /> Local PostgreSQL
              </span>
              <StatusBadge status="success" label={data?.localDb?.status || 'CONNECTED'} />
            </div>
            <div className="text-xl font-bold font-mono text-gray-900">
              {isLoading ? '...' : formatBytes(data?.localDb?.sizeBytes || 0)}
            </div>
            <p className="text-xs text-gray-500 mt-1">Running locally on this machine (srl_db)</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-500 flex items-center gap-1.5">
                <RefreshCw className="h-4 w-4 text-amber-600" /> 2-Way Sync Outbox
              </span>
              <StatusBadge
                status={data?.pendingOutboxCount === 0 ? 'success' : 'warning'}
                label={data?.pendingOutboxCount === 0 ? 'Up to Date' : `${data?.pendingOutboxCount} Pending`}
              />
            </div>
            <div className="text-xl font-bold font-mono text-gray-900">
              {data?.pendingOutboxCount ?? 0} events
            </div>
            <p className="text-xs text-gray-500 mt-1">Conflict-free UUID + HLC outbox queue</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-500 flex items-center gap-1.5">
                <Cloud className="h-4 w-4 text-blue-600" /> Cloudflare Backup
              </span>
              <StatusBadge
                status={data?.state?.last_sync_status === 'SUCCESS' ? 'success' : 'default'}
                label={data?.state?.last_sync_status || 'NEVER_SYNCED'}
              />
            </div>
            <div className="text-sm font-semibold text-gray-900">
              {data?.state?.last_sync_at
                ? new Date(data.state.last_sync_at).toLocaleString('en-IN')
                : 'No backup yet'}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Next auto-sync: {autoSyncEnabled ? `Daily at ${autoSyncTime} IST` : 'Disabled'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Schedule & Cloudflare Config */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 font-semibold text-gray-900">
              <Clock className="h-4 w-4 text-blue-600" />
              Everyday Automatic Sync Schedule
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Enable Daily Automatic Sync</span>
              <input
                type="checkbox"
                checked={autoSyncEnabled}
                onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                className="h-4 w-4 text-blue-600 rounded"
              />
            </label>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Daily Sync Time (IST)</label>
              <input
                type="time"
                value={autoSyncTime}
                onChange={(e) => setAutoSyncTime(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Catch-up sync on app launch if missed</span>
              <input
                type="checkbox"
                checked={catchUpOnBoot}
                onChange={(e) => setCatchUpOnBoot(e.target.checked)}
                className="h-4 w-4 text-blue-600 rounded"
              />
            </label>
            <label className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Retry automatically when internet returns</span>
              <input
                type="checkbox"
                checked={retryOnFailure}
                onChange={(e) => setRetryOnFailure(e.target.checked)}
                className="h-4 w-4 text-blue-600 rounded"
              />
            </label>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cloud Backup Retention (snapshots)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={retentionCount}
                onChange={(e) => setRetentionCount(Number(e.target.value))}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="pt-2 flex justify-end">
              <Button onClick={() => saveScheduleMutation.mutate()} disabled={saveScheduleMutation.isPending}>
                Save Schedule
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 font-semibold text-gray-900">
              <Shield className="h-4 w-4 text-blue-600" />
              Cloudflare R2 & Hosted DB Configuration
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cloudflare Account ID</label>
              <input
                type="text"
                value={r2AccountId}
                onChange={(e) => setR2AccountId(e.target.value)}
                placeholder="e.g. 9f8e7d6c5b4a3210..."
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">R2 Bucket Name</label>
              <input
                type="text"
                value={r2BucketName}
                onChange={(e) => setR2BucketName(e.target.value)}
                placeholder="srl-storage-backups"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <label className="flex items-center justify-between">
              <span className="text-sm text-gray-700">2-Way Hosted PostgreSQL Sync Enabled</span>
              <input
                type="checkbox"
                checked={hostedDbConfigured}
                onChange={(e) => setHostedDbConfigured(e.target.checked)}
                className="h-4 w-4 text-blue-600 rounded"
              />
            </label>
            <p className="text-xs text-gray-500">
              API secrets (R2 Access Key / Hosted DB URL) are stored securely in local <code>.env</code>, never in the database.
            </p>
            <div className="pt-2 flex justify-end">
              <Button onClick={() => saveConfigMutation.mutate()} disabled={saveConfigMutation.isPending}>
                Save Configuration
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sync History Table */}
      <Card>
        <CardHeader>
          <div className="font-semibold text-gray-900">Sync & Backup History</div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Date & Time</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Trigger</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Snapshot Size</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Outbox Pushed</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">SHA-256</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {(data?.runs || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                    No sync runs recorded yet. Click <strong>Sync Now</strong> to create your first snapshot.
                  </td>
                </tr>
              ) : (
                data.runs.map((run: any) => (
                  <tr key={run.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-gray-900">
                      {new Date(run.started_at).toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status="info" label={run.trigger_type} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right font-mono">
                      {formatBytes(Number(run.db_snapshot_bytes || 0))}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right font-mono">
                      {run.outbox_pushed}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-gray-500">
                      {run.sha256_checksum ? `${run.sha256_checksum.slice(0, 12)}...` : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge
                        status={run.status === 'SUCCESS' ? 'success' : run.status === 'FAILED' ? 'error' : 'info'}
                        label={run.status}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
