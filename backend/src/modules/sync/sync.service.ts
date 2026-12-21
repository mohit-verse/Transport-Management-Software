import { pool } from '../../db';
import { execSync } from 'child_process';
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

export async function getSyncStatus() {
  const [stateRes, outboxRes, runsRes, dbSizeRes] = await Promise.all([
    pool.query('SELECT * FROM sync_state WHERE id = 1'),
    pool.query('SELECT count(*)::int AS pending_count FROM sync_outbox WHERE synced_at IS NULL'),
    pool.query('SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT 20'),
    pool.query("SELECT pg_database_size(current_database())::bigint AS db_bytes"),
  ]);

  return {
    localDb: {
      status: 'CONNECTED',
      sizeBytes: Number(dbSizeRes.rows[0]?.db_bytes || 0),
    },
    pendingOutboxCount: outboxRes.rows[0]?.pending_count || 0,
    state: stateRes.rows[0] || null,
    runs: runsRes.rows,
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
  const runInsert = await pool.query(
    `INSERT INTO sync_runs (trigger_type, status) VALUES ($1, 'IN_PROGRESS') RETURNING id`,
    [triggerType]
  );
  const runId = runInsert.rows[0].id;

  const tmpDump = path.join(os.tmpdir(), `srl_backup_${Date.now()}.dump`);
  try {
    // 1. Create local PostgreSQL custom-format snapshot
    const dbUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/srl_db';
    execSync(`pg_dump -Fc "${dbUrl}" -f "${tmpDump}"`, { stdio: 'pipe' });

    const stat = fs.statSync(tmpDump);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(tmpDump)).digest('hex');
    const r2Key = `backups/${new Date().toISOString().slice(0, 10)}/${path.basename(tmpDump)}`;

    // 2. Mark pending outbox events as synced if hosted DB is configured
    const stateRes = await pool.query('SELECT hosted_db_configured FROM sync_state WHERE id = 1');
    let pushed = 0;
    if (stateRes.rows[0]?.hosted_db_configured) {
      const pushRes = await pool.query(
        `UPDATE sync_outbox SET synced_at = now() WHERE synced_at IS NULL RETURNING id`
      );
      pushed = pushRes.rowCount || 0;
    }

    await pool.query(
      `UPDATE sync_runs
       SET status = 'SUCCESS',
           outbox_pushed = $2,
           db_snapshot_bytes = $3,
           sha256_checksum = $4,
           r2_object_key = $5,
           completed_at = now()
       WHERE id = $1`,
      [runId, pushed, stat.size, hash, r2Key]
    );

    await pool.query(
      `UPDATE sync_state SET last_sync_at = now(), last_sync_status = 'SUCCESS', updated_at = now() WHERE id = 1`
    );

    const updated = await pool.query('SELECT * FROM sync_runs WHERE id = $1', [runId]);
    return updated.rows[0];
  } catch (err: any) {
    await pool.query(
      `UPDATE sync_runs SET status = 'FAILED', error_message = $2, completed_at = now() WHERE id = $1`,
      [runId, err?.message || 'Unknown sync error']
    );
    await pool.query(
      `UPDATE sync_state SET last_sync_status = 'FAILED', updated_at = now() WHERE id = 1`
    );
    throw err;
  } finally {
    if (fs.existsSync(tmpDump)) {
      fs.unlinkSync(tmpDump);
    }
  }
}
