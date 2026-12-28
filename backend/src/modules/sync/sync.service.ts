import { pool } from '../../db';
import { config, resolveAppMode } from '../../config';
import { AppError } from '../../errors/AppError';
import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { isHostedDbDistinctFromLocal, runTwoWaySync } from './two-way-sync.engine';
import {
  buildPgDumpEnv,
  listR2Objects,
  resolveR2Config,
  uploadDatabaseBackupToR2,
} from './r2-storage.client';

let isSyncRunning = false;

export interface SyncScheduleInput {
  auto_sync_enabled?: boolean;
  auto_sync_time?: string;
  catch_up_on_boot?: boolean;
  retry_on_failure?: boolean;
  retention_count?: number;
  retention_days?: number;
}

export interface SyncConfigInput {
  r2_account_id?: string;
  r2_bucket_name?: string;
  hosted_db_configured?: boolean;
}

function runPgDump(tmpDumpPath: string): void {
  execFileSync('pg_dump', ['-Fc', '-f', tmpDumpPath], {
    env: buildPgDumpEnv(config.db.url),
    stdio: 'pipe',
    timeout: 120_000,
  });
}

export function evaluateCloudConfig(state: any) {
  const appMode = resolveAppMode();
  const missing: string[] = [];
  const hostedUrl = process.env.HOSTED_DATABASE_URL?.trim();
  const hasHostedDb =
    appMode === 'local' &&
    Boolean(hostedUrl && isHostedDbDistinctFromLocal(config.db.url, hostedUrl));

  const r2 = resolveR2Config(state);

  if (appMode === 'local' && !hasHostedDb) {
    missing.push('HOSTED_DATABASE_URL (Supabase Session Pooler URL) in backend/.env');
  }
  if (!r2.hasAccountId) {
    missing.push('Cloudflare Account ID (R2_ACCOUNT_ID or Sync Center setting)');
  }
  if (!r2.hasBucketName) {
    missing.push('R2 Bucket Name (R2_BUCKET_NAME or Sync Center setting)');
  }
  if (!r2.hasAccessKeys) {
    missing.push('R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY in backend/.env');
  }

  const r2Configured = r2.configured;
  const hostedDbConfigured = hasHostedDb;
  const overallConfigured = hostedDbConfigured || r2Configured;

  return {
    r2Configured,
    r2HasKeys: r2.hasAccessKeys,
    r2HasBucket: r2.hasBucketName,
    r2HasAccount: r2.hasAccountId,
    r2Prefix: r2.prefix,
    hostedDbConfigured,
    overallConfigured,
    missing,
  };
}

export async function getSyncStatus(userRole?: string) {
  const isOwner = userRole === 'OWNER';
  const appMode = resolveAppMode();
  const [stateRes, outboxRes, runsRes, lastLocalSyncRes, lastR2BackupRes, dbSizeRes] =
    await Promise.all([
      pool.query('SELECT * FROM sync_state WHERE id = 1'),
      pool.query('SELECT count(*)::int AS pending_count FROM sync_outbox WHERE synced_at IS NULL'),
      isOwner
        ? pool.query('SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT 20')
        : Promise.resolve({ rows: [] }),
      pool.query(
        `SELECT id, trigger_type, status, outbox_pushed, remote_pulled, db_snapshot_bytes,
                sha256_checksum, r2_object_key, started_at, completed_at
         FROM sync_runs
         WHERE status IN ('SUCCESS', 'PARTIAL')
           AND (outbox_pushed > 0 OR remote_pulled > 0 OR r2_object_key IS NULL)
         ORDER BY COALESCE(completed_at, started_at) DESC
         LIMIT 1`
      ),
      pool.query(
        `SELECT id, trigger_type, status, db_snapshot_bytes, sha256_checksum, r2_object_key,
                started_at, completed_at
         FROM sync_runs
         WHERE r2_object_key IS NOT NULL
         ORDER BY COALESCE(completed_at, started_at) DESC
         LIMIT 1`
      ),
      pool.query('SELECT pg_database_size(current_database())::bigint AS db_bytes'),
    ]);

  const rawState = stateRes.rows[0] || null;
  const cloudConfig = evaluateCloudConfig(rawState);
  const lastLocalSync = lastLocalSyncRes.rows[0] || null;
  const lastR2Backup = lastR2BackupRes.rows[0] || null;
  const dbSizeBytes = Number(dbSizeRes.rows[0]?.db_bytes || 0);

  const honestStatus = isSyncRunning
    ? 'SYNCING'
    : appMode === 'web'
    ? 'CLOUD_CONNECTED'
    : !cloudConfig.overallConfigured
    ? 'NOT_CONFIGURED'
    : rawState?.last_sync_status || 'NEVER_SYNCED';

  return {
    appMode,
    database: {
      status: 'CONNECTED',
      mode: appMode,
      label: appMode === 'web' ? 'Cloud Database Connected' : 'Local PostgreSQL Connected',
      database: isOwner ? (appMode === 'web' ? 'cloud_db' : 'srl_db') : undefined,
      sizeBytes: dbSizeBytes,
    },
    // Backwards-compatible shape for existing desktop UI/tests
    localDb: {
      status: 'CONNECTED',
      database: isOwner ? (appMode === 'web' ? 'cloud_db' : 'srl_db') : undefined,
      sizeBytes: dbSizeBytes,
    },
    cloudConfig: isOwner
      ? cloudConfig
      : {
          r2Configured: cloudConfig.r2Configured,
          r2HasKeys: cloudConfig.r2HasKeys,
          r2HasBucket: cloudConfig.r2HasBucket,
          r2HasAccount: cloudConfig.r2HasAccount,
          r2Prefix: cloudConfig.r2Prefix,
          hostedDbConfigured: cloudConfig.hostedDbConfigured,
          overallConfigured: cloudConfig.overallConfigured,
          missing: [],
        },
    pendingOutboxCount: outboxRes.rows[0]?.pending_count || 0,
    lastLocalSync: lastLocalSync
      ? {
          id: lastLocalSync.id,
          trigger_type: lastLocalSync.trigger_type,
          status: lastLocalSync.status,
          outbox_pushed: lastLocalSync.outbox_pushed,
          remote_pulled: lastLocalSync.remote_pulled,
          db_snapshot_bytes: Number(lastLocalSync.db_snapshot_bytes || 0),
          sha256_checksum: isOwner ? lastLocalSync.sha256_checksum : undefined,
          r2_object_key: isOwner ? lastLocalSync.r2_object_key : undefined,
          has_r2_backup: Boolean(lastLocalSync.r2_object_key),
          started_at: lastLocalSync.started_at,
          completed_at: lastLocalSync.completed_at,
        }
      : null,
    lastR2Backup: lastR2Backup
      ? {
          id: lastR2Backup.id,
          trigger_type: lastR2Backup.trigger_type,
          status: lastR2Backup.status,
          db_snapshot_bytes: Number(lastR2Backup.db_snapshot_bytes || 0),
          sha256_checksum: isOwner ? lastR2Backup.sha256_checksum : undefined,
          r2_object_key: isOwner ? lastR2Backup.r2_object_key : undefined,
          started_at: lastR2Backup.started_at,
          completed_at: lastR2Backup.completed_at,
        }
      : null,
    state: rawState
      ? {
          auto_sync_enabled: appMode === 'web' ? false : rawState.auto_sync_enabled,
          auto_sync_time: rawState.auto_sync_time,
          last_sync_status: honestStatus,
          last_sync_at:
            appMode === 'web'
              ? rawState.last_sync_at || lastLocalSync?.completed_at || null
              : cloudConfig.overallConfigured
              ? rawState.last_sync_at
              : null,
          ...(isOwner
            ? {
                catch_up_on_boot: rawState.catch_up_on_boot,
                retry_on_failure: rawState.retry_on_failure,
                retention_count: rawState.retention_count,
                retention_days: rawState.retention_days,
                r2_account_id: rawState.r2_account_id,
                r2_bucket_name: rawState.r2_bucket_name,
                hosted_db_configured: cloudConfig.hostedDbConfigured,
              }
            : {}),
        }
      : null,
    runs: isOwner ? runsRes.rows : [],
  };
}

export async function updateSyncSchedule(input: SyncScheduleInput) {
  const res = await pool.query(
    `UPDATE sync_state
     SET auto_sync_enabled = COALESCE($1, auto_sync_enabled),
         auto_sync_time = COALESCE($2, auto_sync_time),
         catch_up_on_boot = COALESCE($3, catch_up_on_boot),
         retry_on_failure = COALESCE($4, retry_on_failure),
         retention_count = COALESCE($5, retention_count),
         retention_days = COALESCE($6, retention_days),
         updated_at = now()
     WHERE id = 1
     RETURNING *`,
    [
      input.auto_sync_enabled ?? null,
      input.auto_sync_time ?? null,
      input.catch_up_on_boot ?? null,
      input.retry_on_failure ?? null,
      input.retention_count ?? null,
      input.retention_days ?? null,
    ]
  );
  return res.rows[0];
}

export async function updateSyncConfig(input: SyncConfigInput) {
  const res = await pool.query(
    `UPDATE sync_state
     SET r2_account_id = COALESCE($1, r2_account_id),
         r2_bucket_name = COALESCE($2, r2_bucket_name),
         hosted_db_configured = COALESCE($3, hosted_db_configured),
         updated_at = now()
     WHERE id = 1
     RETURNING *`,
    [
      input.r2_account_id ?? null,
      input.r2_bucket_name ?? null,
      input.hosted_db_configured ?? null,
    ]
  );
  return res.rows[0];
}

export async function listR2Backups() {
  const stateRes = await pool.query('SELECT r2_account_id, r2_bucket_name FROM sync_state WHERE id = 1');
  const r2 = resolveR2Config(stateRes.rows[0] || null);
  if (!r2.configured) {
    throw new AppError(
      'BUSINESS_RULE_VIOLATION',
      `Cloudflare R2 is not configured. Missing: ${r2.missing.join(', ')}`,
      422
    );
  }
  const objects = await listR2Objects(r2, r2.prefix);
  return objects;
}

export async function runManualSync(triggerType: 'MANUAL' | 'AUTO_DAILY' = 'MANUAL') {
  if (isSyncRunning) {
    throw new AppError('CONFLICT', 'A sync operation is already in progress. Please wait a moment.', 409);
  }

  const appMode = resolveAppMode();
  const stateRes = await pool.query('SELECT * FROM sync_state WHERE id = 1');
  const rawState = stateRes.rows[0];
  const cloudConfig = evaluateCloudConfig(rawState);
  const r2Config = resolveR2Config(rawState);

  if (appMode === 'web' && !r2Config.configured) {
    throw new AppError(
      'BUSINESS_RULE_VIOLATION',
      'Web app is connected directly to the cloud database. Run local-to-cloud 2-way sync from the desktop app, or configure Cloudflare R2 keys to create cloud database backups.',
      422
    );
  }

  if (appMode === 'local' && !cloudConfig.hostedDbConfigured && !cloudConfig.r2Configured) {
    const errMsg =
      'Cloud sync is not configured yet. Configure HOSTED_DATABASE_URL (Supabase) and/or Cloudflare R2 credentials in backend/.env.';
    await pool.query(
      `INSERT INTO sync_runs (trigger_type, status, error_message, completed_at)
       VALUES ($1, 'FAILED', $2, now())`,
      [triggerType, errMsg]
    );
    await pool.query(
      `UPDATE sync_state SET last_sync_status = 'NOT_CONFIGURED', updated_at = now() WHERE id = 1`
    );
    throw new AppError('BUSINESS_RULE_VIOLATION', errMsg, 422);
  }

  isSyncRunning = true;
  const runInsert = await pool.query(
    `INSERT INTO sync_runs (trigger_type, status) VALUES ($1, 'IN_PROGRESS') RETURNING id`,
    [triggerType]
  );
  const runId = runInsert.rows[0].id;

  let pushed = 0;
  let pulled = 0;
  let dbConflicts = 0;
  let twoWaySucceeded = false;
  let nextCursorMs = Number(rawState?.last_remote_cursor || 0);
  const notes: string[] = [];

  let r2ObjectKey: string | null = null;
  let dbSnapshotBytes = 0;
  let sha256Checksum: string | null = null;
  let r2PrunedCount = 0;
  let r2FailedMessage: string | null = null;

  try {
    // 1. In local mode with HOSTED_DATABASE_URL configured, run 2-way DB sync FIRST
    //    so the R2 snapshot captures the freshly reconciled database state.
    if (appMode === 'local' && cloudConfig.hostedDbConfigured) {
      const hostedUrl = process.env.HOSTED_DATABASE_URL!.trim();
      const prevCursorMs = Number(rawState?.last_remote_cursor || 0);
      const effectiveCursorMs = rawState?.last_sync_status === 'PARTIAL' ? 0 : prevCursorMs;
      const syncResult = await runTwoWaySync(hostedUrl, effectiveCursorMs);
      pushed = syncResult.pushed;
      pulled = syncResult.pulled;
      dbConflicts = syncResult.conflicts;
      twoWaySucceeded = true;

      if (dbConflicts > 0) {
        notes.push(
          `Synced with ${dbConflicts} skipped row conflict(s): ${syncResult.conflictDetails.slice(0, 3).join(' | ')}`
        );
      } else {
        nextCursorMs = syncResult.newCursorMs;
      }
    }

    // 2. If Cloudflare R2 is configured, create a verified pg_dump backup and upload it to R2.
    if (r2Config.configured) {
      try {
        const uploadRes = await uploadDatabaseBackupToR2(r2Config, {
          databaseUrl: config.db.url,
          retentionCount: Number(rawState?.retention_count || 30),
          retentionDays: Number(rawState?.retention_days || 90),
          appMode,
          triggerType,
        });
        r2ObjectKey = uploadRes.objectKey;
        dbSnapshotBytes = uploadRes.sizeBytes;
        sha256Checksum = uploadRes.sha256;
        r2PrunedCount = uploadRes.prunedCount;
      } catch (r2Err: any) {
        const errText = r2Err?.message || 'Cloudflare R2 backup upload failed.';
        r2FailedMessage = errText;
        notes.push(`R2 backup error: ${errText}`);
        // If R2 was the ONLY configured target (no 2-way sync ran), fail the run.
        if (!twoWaySucceeded) {
          throw new Error(errText);
        }
      }
    }

    const hasPartialIssue = dbConflicts > 0 || Boolean(r2FailedMessage);
    const runStatus: 'SUCCESS' | 'PARTIAL' = hasPartialIssue ? 'PARTIAL' : 'SUCCESS';
    const note = notes.length > 0 ? notes.join(' | ') : null;

    const updatedRun = await pool.query(
      `UPDATE sync_runs
       SET status = $2,
           outbox_pushed = $3,
           remote_pulled = $4,
           db_snapshot_bytes = $5,
           sha256_checksum = $6,
           r2_object_key = $7,
           error_message = $8,
           completed_at = now()
       WHERE id = $1
       RETURNING *`,
      [runId, runStatus, pushed, pulled, dbSnapshotBytes, sha256Checksum, r2ObjectKey, note]
    );

    if (appMode === 'local') {
      await pool.query(
        `UPDATE sync_state
         SET last_sync_at = now(),
             last_sync_status = $1,
             last_remote_cursor = $2,
             hosted_db_configured = $3,
             updated_at = now()
         WHERE id = 1`,
        [runStatus, nextCursorMs, cloudConfig.hostedDbConfigured]
      );
    } else {
      // In web mode, keep local-sync timestamp untouched unless it wasn't set yet,
      // because web backups should not masquerade as a local-DB 2-way sync.
      await pool.query(
        `UPDATE sync_state
         SET updated_at = now()
         WHERE id = 1`
      );
    }

    if (twoWaySucceeded && dbConflicts === 0) {
      await pool.query(`UPDATE sync_outbox SET synced_at = now() WHERE synced_at IS NULL`);
    }

    return {
      ...updatedRun.rows[0],
      r2_pruned_count: r2PrunedCount,
      r2_uploaded: Boolean(r2ObjectKey),
    };
  } catch (err: any) {
    const rawMsg = err?.message || 'Cloud sync/backup failed unexpectedly.';
    const friendlyMsg =
      rawMsg.includes('ENOTFOUND') || rawMsg.includes('ETIMEDOUT') || rawMsg.includes('ECONNREFUSED')
        ? `Offline or unreachable (${rawMsg}). Local data is safe and sync will retry automatically.`
        : rawMsg;

    await pool.query(
      `UPDATE sync_runs SET status = 'FAILED', error_message = $2, completed_at = now() WHERE id = $1`,
      [runId, friendlyMsg]
    );
    if (appMode === 'local') {
      await pool.query(
        `UPDATE sync_state SET last_sync_status = 'FAILED', updated_at = now() WHERE id = 1`
      );
    }
    throw new AppError('INTERNAL_SERVER_ERROR', friendlyMsg, 502);
  } finally {
    isSyncRunning = false;
  }
}

export async function createLocalBackupSnapshot() {
  const tmpDump = path.join(os.tmpdir(), `srl_local_backup_${crypto.randomUUID()}.dump`);
  try {
    runPgDump(tmpDump);
    const buffer = fs.readFileSync(tmpDump);
    return {
      filename: `srl_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.dump`,
      buffer,
    };
  } finally {
    if (fs.existsSync(tmpDump)) fs.unlinkSync(tmpDump);
  }
}
