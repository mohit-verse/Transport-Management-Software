import { pool } from '../../db';
import { config } from '../../config';
import { AppError } from '../../errors/AppError';
import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { isHostedDbDistinctFromLocal, runTwoWaySync } from './two-way-sync.engine';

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

function buildPgDumpEnv(databaseUrl: string): NodeJS.ProcessEnv {
  const parsed = new URL(databaseUrl);
  const env: NodeJS.ProcessEnv = { ...process.env };
  env.PGHOST = parsed.hostname;
  env.PGPORT = parsed.port || '5432';
  env.PGDATABASE = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (parsed.username) env.PGUSER = decodeURIComponent(parsed.username);
  if (parsed.password) env.PGPASSWORD = decodeURIComponent(parsed.password);
  const sslMode = parsed.searchParams.get('sslmode');
  if (sslMode) {
    env.PGSSLMODE = sslMode;
  } else if (config.db.ssl) {
    env.PGSSLMODE = 'require';
  }
  return env;
}

function runPgDump(tmpDumpPath: string): void {
  execFileSync('pg_dump', ['-Fc', '-f', tmpDumpPath], {
    env: buildPgDumpEnv(config.db.url),
    stdio: 'pipe',
    timeout: 120_000,
  });
}

export function evaluateCloudConfig(state: any) {
  const missing: string[] = [];
  const hostedUrl = process.env.HOSTED_DATABASE_URL?.trim();
  const hasHostedDb = Boolean(hostedUrl && isHostedDbDistinctFromLocal(config.db.url, hostedUrl));
  const hasR2Account = Boolean(state?.r2_account_id?.trim() || process.env.R2_ACCOUNT_ID?.trim());
  const hasR2Bucket = Boolean(state?.r2_bucket_name?.trim() || process.env.R2_BUCKET_NAME?.trim());
  const hasR2Keys = Boolean(process.env.R2_ACCESS_KEY_ID?.trim() && process.env.R2_SECRET_ACCESS_KEY?.trim());

  if (!hasHostedDb) missing.push('HOSTED_DATABASE_URL (Supabase Session Pooler URL) in backend/.env');
  if (!hasR2Account) missing.push('Cloudflare Account ID (optional for R2 dump backup)');
  if (!hasR2Bucket) missing.push('R2 Bucket Name (optional for R2 dump backup)');
  if (!hasR2Keys) missing.push('R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY (optional for R2 dump backup)');

  const r2Configured = hasR2Account && hasR2Bucket && hasR2Keys;
  const hostedDbConfigured = hasHostedDb;
  const overallConfigured = hostedDbConfigured || r2Configured;

  return {
    r2Configured,
    hostedDbConfigured,
    overallConfigured,
    missing,
  };
}

export async function getSyncStatus(userRole?: string) {
  const isOwner = userRole === 'OWNER';
  const [stateRes, outboxRes, runsRes, dbSizeRes] = await Promise.all([
    pool.query('SELECT * FROM sync_state WHERE id = 1'),
    pool.query('SELECT count(*)::int AS pending_count FROM sync_outbox WHERE synced_at IS NULL'),
    isOwner
      ? pool.query('SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT 20')
      : Promise.resolve({ rows: [] }),
    pool.query('SELECT pg_database_size(current_database())::bigint AS db_bytes'),
  ]);

  const rawState = stateRes.rows[0] || null;
  const cloudConfig = evaluateCloudConfig(rawState);

  const honestStatus = isSyncRunning
    ? 'SYNCING'
    : !cloudConfig.overallConfigured
    ? 'NOT_CONFIGURED'
    : rawState?.last_sync_status || 'NEVER_SYNCED';

  return {
    localDb: {
      status: 'CONNECTED',
      database: isOwner ? 'srl_db' : undefined,
      sizeBytes: Number(dbSizeRes.rows[0]?.db_bytes || 0),
    },
    cloudConfig: isOwner
      ? cloudConfig
      : {
          r2Configured: cloudConfig.r2Configured,
          hostedDbConfigured: cloudConfig.hostedDbConfigured,
          overallConfigured: cloudConfig.overallConfigured,
          missing: [],
        },
    pendingOutboxCount: outboxRes.rows[0]?.pending_count || 0,
    state: rawState
      ? {
          auto_sync_enabled: rawState.auto_sync_enabled,
          auto_sync_time: rawState.auto_sync_time,
          last_sync_status: honestStatus,
          last_sync_at: cloudConfig.overallConfigured ? rawState.last_sync_at : null,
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

export async function runManualSync(triggerType: 'MANUAL' | 'AUTO_DAILY' = 'MANUAL') {
  if (isSyncRunning) {
    throw new AppError('CONFLICT', 'A sync operation is already in progress. Please wait a moment.', 409);
  }

  const stateRes = await pool.query('SELECT * FROM sync_state WHERE id = 1');
  const rawState = stateRes.rows[0];
  const cloudConfig = evaluateCloudConfig(rawState);

  if (!cloudConfig.hostedDbConfigured && !cloudConfig.r2Configured) {
    const errMsg = `Cloud sync is not configured yet. Set HOSTED_DATABASE_URL (your Supabase Session Pooler link) in backend/.env.`;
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

  if (!cloudConfig.hostedDbConfigured) {
    const errMsg =
      `Cloudflare R2 credentials are present, but HOSTED_DATABASE_URL (Supabase) is not configured for live 2-way database sync. Use "Download Local Backup" for manual snapshots.`;
    await pool.query(
      `INSERT INTO sync_runs (trigger_type, status, error_message, completed_at)
       VALUES ($1, 'FAILED', $2, now())`,
      [triggerType, errMsg]
    );
    throw new AppError('BUSINESS_RULE_VIOLATION', errMsg, 422);
  }

  isSyncRunning = true;
  const runInsert = await pool.query(
    `INSERT INTO sync_runs (trigger_type, status) VALUES ($1, 'IN_PROGRESS') RETURNING id`,
    [triggerType]
  );
  const runId = runInsert.rows[0].id;

  try {
    const hostedUrl = process.env.HOSTED_DATABASE_URL!.trim();
    const prevCursorMs = Number(rawState?.last_remote_cursor || 0);
    // If the previous run was PARTIAL, run a full idempotent reconcile (cursor = 0)
    // so any previously skipped parent rows (e.g., payment_allocations) are pushed
    // alongside their child rows (e.g., payment_allocation_history).
    const effectiveCursorMs = rawState?.last_sync_status === 'PARTIAL' ? 0 : prevCursorMs;
    const result = await runTwoWaySync(hostedUrl, effectiveCursorMs);

    const runStatus = result.conflicts > 0 ? 'PARTIAL' : 'SUCCESS';
    const nextCursorMs = runStatus === 'SUCCESS' ? result.newCursorMs : prevCursorMs;
    const note =
      result.conflicts > 0
        ? `Synced with ${result.conflicts} skipped row conflict(s): ${result.conflictDetails.slice(0, 3).join(' | ')}`
        : null;

    const updatedRun = await pool.query(
      `UPDATE sync_runs
       SET status = $2,
           outbox_pushed = $3,
           remote_pulled = $4,
           error_message = $5,
           completed_at = now()
       WHERE id = $1
       RETURNING *`,
      [runId, runStatus, result.pushed, result.pulled, note]
    );

    await pool.query(
      `UPDATE sync_state
       SET last_sync_at = now(),
           last_sync_status = $1,
           last_remote_cursor = $2,
           hosted_db_configured = true,
           updated_at = now()
       WHERE id = 1`,
      [runStatus, nextCursorMs]
    );

    if (runStatus === 'SUCCESS') {
      await pool.query(
        `UPDATE sync_outbox SET synced_at = now() WHERE synced_at IS NULL`
      );
    }

    return updatedRun.rows[0];
  } catch (err: any) {
    const rawMsg = err?.message || '2-way Supabase sync failed unexpectedly.';
    const friendlyMsg =
      rawMsg.includes('ENOTFOUND') || rawMsg.includes('ETIMEDOUT') || rawMsg.includes('ECONNREFUSED')
        ? `Offline or unreachable (${rawMsg}). Local data is safe and sync will retry automatically.`
        : rawMsg;

    await pool.query(
      `UPDATE sync_runs SET status = 'FAILED', error_message = $2, completed_at = now() WHERE id = $1`,
      [runId, friendlyMsg]
    );
    await pool.query(
      `UPDATE sync_state SET last_sync_status = 'FAILED', updated_at = now() WHERE id = 1`
    );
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
