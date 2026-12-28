import { describe, it, expect, beforeEach, afterAll, jest } from '@jest/globals';

const mockQuery = jest.fn<(...args: any[]) => Promise<any>>();
const mockRunTwoWaySync = jest.fn<(...args: any[]) => Promise<any>>();
const mockUploadDatabaseBackupToR2 = jest.fn<(...args: any[]) => Promise<any>>();

jest.mock('../src/db', () => ({
  pool: { query: (...args: any[]) => mockQuery(...args) },
}));

jest.mock('../src/modules/sync/two-way-sync.engine', () => ({
  isHostedDbDistinctFromLocal: jest.fn((localUrl: string, hostedUrl: string) => Boolean(hostedUrl && hostedUrl !== localUrl)),
  runTwoWaySync: (...args: any[]) => mockRunTwoWaySync(...args),
}));

jest.mock('../src/modules/sync/r2-storage.client', () => {
  const actual = jest.requireActual('../src/modules/sync/r2-storage.client') as Record<string, any>;
  return {
    ...actual,
    uploadDatabaseBackupToR2: (...args: any[]) => mockUploadDatabaseBackupToR2(...args),
  };
});

// Ensure required env vars exist before loading config/service
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/srl_db';
process.env.JWT_SECRET = 'a_very_long_secure_jwt_secret_key_at_least_32_chars';
process.env.NODE_ENV = 'test';

import { evaluateCloudConfig, getSyncStatus, runManualSync } from '../src/modules/sync/sync.service';

describe('sync.service APP_MODE & R2 integration', () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...origEnv,
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/srl_db',
      JWT_SECRET: 'a_very_long_secure_jwt_secret_key_at_least_32_chars',
      NODE_ENV: 'test',
    };
    delete process.env.APP_MODE;
    delete process.env.HOSTED_DATABASE_URL;
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_BUCKET_NAME;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
  });

  afterAll(() => {
    process.env = origEnv;
  });

  it('distinguishes r2Configured and hostedDbConfigured accurately', () => {
    process.env.APP_MODE = 'local';
    process.env.R2_ACCOUNT_ID = 'acc123456';
    process.env.R2_BUCKET_NAME = 'srl-backups';
    process.env.R2_ACCESS_KEY_ID = 'ak1234';
    process.env.R2_SECRET_ACCESS_KEY = 'sk1234';

    const cfg = evaluateCloudConfig({});
    expect(cfg.r2Configured).toBe(true);
    expect(cfg.hostedDbConfigured).toBe(false);
    expect(cfg.overallConfigured).toBe(true);
  });

  it('returns CLOUD_CONNECTED with lastLocalSync and lastR2Backup in web mode', async () => {
    process.env.APP_MODE = 'web';
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: 1, auto_sync_enabled: true, auto_sync_time: '23:00', last_sync_at: '2026-12-27T18:00:00Z', last_sync_status: 'SUCCESS' }] }) // sync_state
      .mockResolvedValueOnce({ rows: [{ pending_count: 0 }] }) // sync_outbox
      .mockResolvedValueOnce({ rows: [] }) // sync_runs
      .mockResolvedValueOnce({ rows: [{ id: 'r1', trigger_type: 'AUTO_DAILY', status: 'SUCCESS', outbox_pushed: 5, remote_pulled: 2, db_snapshot_bytes: 1024, r2_object_key: 'backups/db/a.dump', started_at: '2026-12-27T18:00:00Z', completed_at: '2026-12-27T18:01:00Z' }] }) // lastLocalSync
      .mockResolvedValueOnce({ rows: [{ id: 'r1', trigger_type: 'AUTO_DAILY', status: 'SUCCESS', db_snapshot_bytes: 1024, r2_object_key: 'backups/db/a.dump', started_at: '2026-12-27T18:00:00Z', completed_at: '2026-12-27T18:01:00Z' }] }) // lastR2Backup
      .mockResolvedValueOnce({ rows: [{ db_bytes: '204800' }] }); // size

    const status = await getSyncStatus('OWNER');
    expect(status.appMode).toBe('web');
    expect(status.state?.last_sync_status).toBe('CLOUD_CONNECTED');
    expect(status.state?.auto_sync_enabled).toBe(false);
    expect(status.lastLocalSync?.outbox_pushed).toBe(5);
    expect(status.lastR2Backup?.r2_object_key).toBe('backups/db/a.dump');
  });

  it('rejects manual sync in web mode when R2 is not configured', async () => {
    process.env.APP_MODE = 'web';
    mockQuery.mockResolvedValueOnce({ rows: [{ id: 1, last_remote_cursor: 0 }] });

    await expect(runManualSync('MANUAL')).rejects.toThrow(/desktop app/i);
  });

  it('runs R2-only backup in local mode without requiring HOSTED_DATABASE_URL', async () => {
    process.env.APP_MODE = 'local';
    process.env.R2_ACCOUNT_ID = 'acc123456';
    process.env.R2_BUCKET_NAME = 'srl-backups';
    process.env.R2_ACCESS_KEY_ID = 'ak1234';
    process.env.R2_SECRET_ACCESS_KEY = 'sk1234';

    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: 1, retention_count: 30, retention_days: 90, last_remote_cursor: 0 }] }) // select state
      .mockResolvedValueOnce({ rows: [{ id: 'run-r2-only' }] }) // insert IN_PROGRESS
      .mockResolvedValueOnce({
        rows: [{
          id: 'run-r2-only',
          status: 'SUCCESS',
          outbox_pushed: 0,
          remote_pulled: 0,
          db_snapshot_bytes: 5120,
          sha256_checksum: 'deadbeef',
          r2_object_key: 'backups/db/2026-12-28/srl_backup.dump',
        }],
      }) // update run
      .mockResolvedValueOnce({ rows: [] }); // update sync_state

    mockUploadDatabaseBackupToR2.mockResolvedValueOnce({
      objectKey: 'backups/db/2026-12-28/srl_backup.dump',
      sizeBytes: 5120,
      sha256: 'deadbeef',
      prunedCount: 0,
    });

    const result = await runManualSync('MANUAL');
    expect(mockRunTwoWaySync).not.toHaveBeenCalled();
    expect(mockUploadDatabaseBackupToR2).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('SUCCESS');
    expect(result.r2_object_key).toBe('backups/db/2026-12-28/srl_backup.dump');
    expect(result.r2_uploaded).toBe(true);
  });

  it('runs 2-way sync FIRST and then R2 backup when both are configured, marking PARTIAL if R2 fails', async () => {
    process.env.APP_MODE = 'local';
    process.env.HOSTED_DATABASE_URL = 'postgresql://user:pass@supabase.example.com:6543/postgres';
    process.env.R2_ACCOUNT_ID = 'acc123456';
    process.env.R2_BUCKET_NAME = 'srl-backups';
    process.env.R2_ACCESS_KEY_ID = 'ak1234';
    process.env.R2_SECRET_ACCESS_KEY = 'sk1234';

    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: 1, retention_count: 30, retention_days: 90, last_remote_cursor: 100 }] })
      .mockResolvedValueOnce({ rows: [{ id: 'run-both' }] })
      .mockResolvedValueOnce({
        rows: [{
          id: 'run-both',
          status: 'PARTIAL',
          outbox_pushed: 7,
          remote_pulled: 3,
          db_snapshot_bytes: 0,
          sha256_checksum: null,
          r2_object_key: null,
          error_message: 'R2 backup error: R2 upload failed (HTTP 503)',
        }],
      })
      .mockResolvedValueOnce({ rows: [] }) // update sync_state
      .mockResolvedValueOnce({ rows: [] }); // mark outbox synced

    mockRunTwoWaySync.mockResolvedValueOnce({
      pushed: 7,
      pulled: 3,
      conflicts: 0,
      conflictDetails: [],
      newCursorMs: 999,
    });
    mockUploadDatabaseBackupToR2.mockRejectedValueOnce(new Error('R2 upload failed (HTTP 503)'));

    const result = await runManualSync('MANUAL');
    expect(mockRunTwoWaySync).toHaveBeenCalledTimes(1);
    expect(mockUploadDatabaseBackupToR2).toHaveBeenCalledTimes(1);
    expect(mockRunTwoWaySync.mock.invocationCallOrder[0]).toBeLessThan(
      mockUploadDatabaseBackupToR2.mock.invocationCallOrder[0]
    );
    expect(result.status).toBe('PARTIAL');
    expect(result.outbox_pushed).toBe(7);
    expect(result.remote_pulled).toBe(3);
  });
});
