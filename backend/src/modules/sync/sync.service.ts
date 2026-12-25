import { pool } from '../../db';
import { config } from '../../config';
import { AppError } from '../../errors/AppError';
import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';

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
  const hasR2Account = Boolean(state?.r2_account_id?.trim() || process.env.R2_ACCOUNT_ID?.trim());
  const hasR2Bucket = Boolean(state?.r2_bucket_name?.trim() || process.env.R2_BUCKET_NAME?.trim());
  const hasR2Keys = Boolean(process.env.R2_ACCESS_KEY_ID?.trim() && process.env.R2_SECRET_ACCESS_KEY?.trim());
  const hasHostedDb = Boolean(process.env.HOSTED_DATABASE_URL?.trim());

  if (!hasR2Account) missing.push('Cloudflare Account ID');
  if (!hasR2Bucket) missing.push('R2 Bucket Name');
  if (!hasR2Keys) missing.push('R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY in backend/.env');

  const r2Configured = hasR2Account && hasR2Bucket && hasR2Keys;
  const hostedDbConfigured = hasHostedDb;
  const overallConfigured = r2Configured;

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

  // Never falsely report SYNCED/SUCCESS when cloud credentials are not configured!
  const honestStatus = !cloudConfig.overallConfigured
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
                hosted_db_configured: rawState.hosted_db_configured,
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
  const stateRes = await pool.query('SELECT * FROM sync_state WHERE id = 1');
  const cloudConfig = evaluateCloudConfig(stateRes.rows[0]);

  if (!cloudConfig.overallConfigured) {
    const errMsg = `Cloudflare backup is not configured yet. Missing: ${cloudConfig.missing.join(', ')}.`;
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

  // Real cloud upload is not wired yet — refuse to fake SUCCESS!
  const runInsert = await pool.query(
    `INSERT INTO sync_runs (trigger_type, status) VALUES ($1, 'IN_PROGRESS') RETURNING id`,
    [triggerType]
  );
  const runId = runInsert.rows[0].id;
  const tmpDump = path.join(os.tmpdir(), `srl_backup_${crypto.randomUUID()}.dump`);

  try {
    runPgDump(tmpDump);
    const stat = fs.statSync(tmpDump);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(tmpDump)).digest('hex');

    const errMsg =
      `Local snapshot created (${(stat.size / 1024).toFixed(1)} KB, SHA-256 ${hash.slice(0, 12)}…), ` +
      `but Cloudflare R2 remote upload transport is not enabled in local-test mode. Nothing was uploaded to the cloud.`;

    await pool.query(
      `UPDATE sync_runs
       SET status = 'FAILED',
           db_snapshot_bytes = $2,
           sha256_checksum = $3,
           error_message = $4,
           completed_at = now()
       WHERE id = $1`,
      [runId, stat.size, hash, errMsg]
    );
    await pool.query(
      `UPDATE sync_state SET last_sync_status = 'FAILED', updated_at = now() WHERE id = 1`
    );
    throw new AppError('INTERNAL_SERVER_ERROR', errMsg, 501);
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    const msg = err?.message || 'Backup failed unexpectedly.';
    await pool.query(
      `UPDATE sync_runs SET status = 'FAILED', error_message = $2, completed_at = now() WHERE id = $1`,
      [runId, msg]
    );
    await pool.query(
      `UPDATE sync_state SET last_sync_status = 'FAILED', updated_at = now() WHERE id = 1`
    );
    throw err;
  } finally {
    if (fs.existsSync(tmpDump)) fs.unlinkSync(tmpDump);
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
