import { render, screen } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { CloudSyncPopover, type SyncStatusSummary } from './CloudSyncPopover';
import { useAuthStore } from '../store/authStore';

const renderPopover = (data: SyncStatusSummary) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <CloudSyncPopover data={data} onClose={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('CloudSyncPopover mode awareness', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: { id: 'u-1', name: 'Owner', email: 'owner@example.com', role: 'OWNER' },
      token: 'jwt',
    });
  });

  it('shows Cloud Database Connected and last local sync timestamp in web mode', () => {
    renderPopover({
      appMode: 'web',
      database: { status: 'CONNECTED', mode: 'web', label: 'Cloud Database Connected', sizeBytes: 2048 },
      cloudConfig: {
        r2Configured: true,
        hostedDbConfigured: false,
        overallConfigured: true,
        missing: [],
      },
      lastLocalSync: {
        id: 'run-1',
        trigger_type: 'AUTO_DAILY',
        status: 'SUCCESS',
        outbox_pushed: 12,
        remote_pulled: 4,
        completed_at: '2026-12-27T17:30:00.000Z',
      },
      lastR2Backup: {
        id: 'run-2',
        trigger_type: 'MANUAL',
        status: 'SUCCESS',
        db_snapshot_bytes: 5 * 1024 * 1024,
        completed_at: '2026-12-28T06:00:00.000Z',
      },
      state: { last_sync_status: 'CLOUD_CONNECTED', last_sync_at: '2026-12-27T17:30:00.000Z' },
    });

    expect(screen.getByText('Cloud Database Status')).toBeInTheDocument();
    expect(screen.getByText('CONNECTED')).toBeInTheDocument();
    expect(screen.getByText('Last Local DB Backup / Sync')).toBeInTheDocument();
    expect(screen.getByText('Last R2 Backup Snapshot')).toBeInTheDocument();
    expect(screen.getByText('5 MB')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Backup to R2/i })).toBeInTheDocument();
  });

  it('shows separate Hosted DB and Cloudflare R2 lines in local mode', () => {
    renderPopover({
      appMode: 'local',
      cloudConfig: {
        r2Configured: true,
        hostedDbConfigured: false,
        overallConfigured: true,
        missing: ['HOSTED_DATABASE_URL'],
      },
      pendingOutboxCount: 3,
      state: { last_sync_status: 'SUCCESS', auto_sync_enabled: true, auto_sync_time: '23:00' },
    });

    expect(screen.getByText('Local DB & Cloud Sync')).toBeInTheDocument();
    expect(screen.getByText('Hosted DB (2-Way Sync)')).toBeInTheDocument();
    expect(screen.getByText('Not configured')).toBeInTheDocument();
    expect(screen.getByText('Cloudflare R2 Backup')).toBeInTheDocument();
    expect(screen.getByText('Configured')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sync Now/i })).toBeInTheDocument();
  });
});
