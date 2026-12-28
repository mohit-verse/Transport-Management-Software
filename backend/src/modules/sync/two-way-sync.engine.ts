import fs from 'fs';
import path from 'path';
import { Pool, PoolClient, PoolConfig } from 'pg';
import { config } from '../../config';
import { pool as localPool } from '../../db';
import { logger } from '../../utils/logger';

export interface SyncTableConfig {
  table: string;
  mode: 'mutable' | 'append_only';
  /** Guard preventing irreversible terminal business states from reverting */
  irreversibleColumn?: string;
  irreversibleValues?: string[];
  /** Columns owned exclusively by PostgreSQL triggers (omitted from INSERT and UPDATE) */
  excludeColumns?: string[];
  /** Columns excluded only from UPDATE SET (e.g., bill_status handled via safe transition) */
  excludeOnUpdate?: string[];
  /** Additional SQL predicate appended to ON CONFLICT DO UPDATE ... WHERE */
  extraUpdateWhere?: string;
}

/**
 * Canonical foreign-key topological order (parents before children).
 * Matches 001_initial_schema.sql – 004_vehicle_type_and_driver_name.sql.
 * Note: user_sessions and sync_* tables are intentionally local-only.
 */
export const SYNC_TABLES_ORDERED: SyncTableConfig[] = [
  { table: 'users', mode: 'mutable' },
  { table: 'financial_years', mode: 'mutable' },
  { table: 'business_settings', mode: 'mutable' },
  {
    table: 'other_business_categories',
    mode: 'mutable',
    // Avoids guard_payment_entity_type_change evaluating NEW.party_type on UPDATE
    excludeOnUpdate: ['category_type'],
  },
  { table: 'dynamic_field_definitions', mode: 'mutable' },
  { table: 'bill_templates', mode: 'mutable' },
  { table: 'bill_template_components', mode: 'mutable' },
  { table: 'bill_template_dynamic_fields', mode: 'mutable' },
  { table: 'bill_template_assets', mode: 'mutable' },
  {
    table: 'parties',
    mode: 'mutable',
    // Avoids guard_payment_entity_type_change evaluating NEW.category_type on UPDATE
    excludeOnUpdate: ['party_type'],
  },
  { table: 'party_billing_configs', mode: 'mutable' },
  { table: 'vehicle_owners', mode: 'mutable' },
  { table: 'market_vehicles', mode: 'mutable' },
  { table: 'own_fleet_vehicles', mode: 'mutable' },
  { table: 'own_fleet_vehicle_status_history', mode: 'append_only' },
  { table: 'bill_numbering_series', mode: 'mutable' },
  { table: 'trips', mode: 'mutable' },
  { table: 'trip_destinations', mode: 'mutable' },
  {
    table: 'trip_party_financials',
    mode: 'mutable',
    // Derived by guard_trip_financial_cache / recalculate_trip_financials
    excludeColumns: ['receivable_amount'],
  },
  {
    table: 'trip_vehicle_owner_financials',
    mode: 'mutable',
    // Derived by guard_trip_financial_cache / recalculate_trip_financials
    excludeColumns: ['payable_amount'],
  },
  { table: 'trip_other_charges', mode: 'append_only' },
  { table: 'trip_deductions', mode: 'append_only' },
  { table: 'trip_unloading_charges', mode: 'append_only' },
  { table: 'trip_pods', mode: 'mutable' },
  { table: 'trip_issues', mode: 'mutable' },
  { table: 'own_fleet_expense_details', mode: 'append_only' },
  {
    table: 'bills',
    mode: 'mutable',
    irreversibleColumn: 'bill_status',
    irreversibleValues: ['CANCELLED'],
    // Derived by guard_bill_derived_values / recalculate_bill
    excludeColumns: ['total_amount', 'balance_amount', 'paid_at'],
    // bill_status transitions (PAID/CANCELLED) are derived or finalized post-children;
    // party_id excluded to avoid guard_active_credit_target_change evaluating NEW.status on bills
    excludeOnUpdate: ['bill_status', 'party_id'],
  },
  {
    table: 'bill_items',
    mode: 'mutable',
    // Managed by bill_item_set_active / sync_bill_item_activity triggers
    excludeColumns: ['is_active'],
    // Never mutate items belonging to an already-cancelled bill
    extraUpdateWhere: `EXISTS (SELECT 1 FROM "bills" _b WHERE _b."id" = "bill_items"."bill_id" AND _b."bill_status" <> 'CANCELLED')`,
  },
  { table: 'bill_versions', mode: 'append_only' },
  { table: 'bill_version_items', mode: 'append_only' },
  {
    table: 'payments',
    mode: 'mutable',
    irreversibleColumn: 'payment_status',
    irreversibleValues: ['REVERSED'],
  },
  {
    table: 'payment_allocations',
    mode: 'mutable',
    irreversibleColumn: 'allocation_status',
    irreversibleValues: ['REVERSED'],
  },
  { table: 'payment_allocation_history', mode: 'append_only' },
  { table: 'payment_fifo_runs', mode: 'append_only' },
  { table: 'payment_fifo_run_allocations', mode: 'append_only' },
  { table: 'party_credits', mode: 'append_only' },
  { table: 'documents', mode: 'mutable' },
  { table: 'document_links', mode: 'append_only' },
  { table: 'audit_events', mode: 'append_only' },
];

interface ColumnMeta {
  name: string;
  udtName: string;
}

interface TableMeta {
  columns: ColumnMeta[];
  hasUpdatedAt: boolean;
  cursorCol: string | null;
}

export interface TwoWaySyncResult {
  pulled: number;
  pushed: number;
  conflicts: number;
  conflictDetails: string[];
  newCursorMs: number;
}

function getDbIdentity(rawUrl: string): string {
  const u = new URL(rawUrl);
  const host = u.hostname.toLowerCase();
  const port = u.port || '5432';
  const db = decodeURIComponent(u.pathname.replace(/^\//, ''));
  return `${host}:${port}/${db}`;
}

export function isHostedDbDistinctFromLocal(
  localUrl: string = config.db.url,
  hostedUrl: string | undefined = process.env.HOSTED_DATABASE_URL
): boolean {
  const trimmed = hostedUrl?.trim();
  if (!trimmed) return false;
  try {
    return getDbIdentity(localUrl) !== getDbIdentity(trimmed);
  } catch {
    return false;
  }
}

export function createHostedPool(hostedUrl: string): Pool {
  const parsed = new URL(hostedUrl);
  const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname.toLowerCase());
  const requireSsl =
    process.env.HOSTED_DATABASE_SSL === 'true' ||
    parsed.searchParams.get('sslmode') === 'require' ||
    (!isLocalHost && process.env.HOSTED_DATABASE_SSL !== 'false');

  const poolConfig: PoolConfig = {
    connectionString: hostedUrl,
    max: 5,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 10_000,
  };

  if (requireSsl) {
    let ca: string | undefined;
    const configuredCa = process.env.HOSTED_DATABASE_SSL_CA?.trim() || config.db.sslCa;
    if (configuredCa) {
      ca = configuredCa.includes('BEGIN CERTIFICATE')
        ? configuredCa
        : fs.existsSync(configuredCa)
        ? fs.readFileSync(configuredCa, 'utf8')
        : undefined;
    } else {
      const defaultCaPath = path.resolve(__dirname, '../../../certs/prod-ca-2021.crt');
      if (fs.existsSync(defaultCaPath)) {
        ca = fs.readFileSync(defaultCaPath, 'utf8');
      }
    }
    poolConfig.ssl = {
      rejectUnauthorized: true,
      ca,
    };
  }

  return new Pool(poolConfig);
}

function quoteIdent(name: string): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
    throw new Error(`Unsafe SQL identifier rejected: ${name}`);
  }
  return `"${name}"`;
}

function buildTableMetaFromRows(rows: any[]): TableMeta | null {
  if (rows.length === 0) return null;

  const columns: ColumnMeta[] = rows
    .filter((r: any) => r.is_generated !== 'ALWAYS' && !r.generation_expression)
    .map((r: any) => ({ name: r.column_name, udtName: r.udt_name }));

  const names = new Set(columns.map((c) => c.name));
  const hasUpdatedAt = names.has('updated_at');
  const cursorCol = hasUpdatedAt
    ? 'updated_at'
    : names.has('created_at')
    ? 'created_at'
    : names.has('event_time')
    ? 'event_time'
    : names.has('event_at')
    ? 'event_at'
    : names.has('uploaded_at')
    ? 'uploaded_at'
    : names.has('changed_at')
    ? 'changed_at'
    : null;

  return { columns, hasUpdatedAt, cursorCol };
}

export async function loadAllTablesMeta(
  client: PoolClient,
  tables: string[]
): Promise<Map<string, TableMeta>> {
  const result = new Map<string, TableMeta>();
  if (tables.length === 0) return result;

  const { rows } = await client.query(
    `SELECT table_name, column_name, udt_name, is_generated, generation_expression
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = ANY($1::text[])
     ORDER BY table_name ASC, ordinal_position ASC`,
    [tables]
  );

  const grouped = new Map<string, any[]>();
  for (const row of rows) {
    let list = grouped.get(row.table_name);
    if (!list) {
      list = [];
      grouped.set(row.table_name, list);
    }
    list.push(row);
  }

  for (const [tableName, tableRows] of grouped.entries()) {
    const meta = buildTableMetaFromRows(tableRows);
    if (meta) result.set(tableName, meta);
  }

  return result;
}

function serializeParam(value: any, udtName: string): any {
  if (value === null || value === undefined) return null;
  if (udtName === 'jsonb' || udtName === 'json') {
    return typeof value === 'string' ? value : JSON.stringify(value);
  }
  return value;
}

async function fetchChangedRows(
  source: PoolClient,
  table: string,
  meta: TableMeta,
  sinceIso: string | null
): Promise<any[]> {
  const colList = meta.columns.map((c) => quoteIdent(c.name)).join(', ');
  if (sinceIso && meta.cursorCol) {
    const res = await source.query(
      `SELECT ${colList} FROM ${quoteIdent(table)} WHERE ${quoteIdent(meta.cursorCol)} >= $1::timestamptz ORDER BY ${quoteIdent(meta.cursorCol)} ASC`,
      [sinceIso]
    );
    return res.rows;
  }
  const res = await source.query(`SELECT ${colList} FROM ${quoteIdent(table)}`);
  return res.rows;
}

async function applyRows(
  target: PoolClient,
  cfg: SyncTableConfig,
  meta: TableMeta,
  rows: any[],
  directionLabel: 'PULL' | 'PUSH',
  ctx: {
    pendingCancelledBills: Array<{
      id: string;
      cancel_reason: string | null;
      cancelled_by: string | null;
      cancelled_at: string | null;
    }>;
    alreadyCancelledBillIds: Set<string>;
  }
): Promise<{ applied: number; conflicts: number; conflictDetails: string[] }> {
  if (rows.length === 0) {
    return { applied: 0, conflicts: 0, conflictDetails: [] };
  }

  const colNames = meta.columns.map((c) => c.name);
  if (!colNames.includes('id')) {
    return { applied: 0, conflicts: 0, conflictDetails: [] };
  }

  // Ensure self-referencing CREDIT_GENERATED allocations insert before CREDIT_UTILIZED
  const orderedRows =
    cfg.table === 'payment_allocations'
      ? [...rows].sort((a, b) => {
          const rank = (r: any) =>
            r.allocation_type === 'CREDIT_GENERATED'
              ? 0
              : r.allocation_type === 'CREDIT_UTILIZED'
              ? 2
              : 1;
          return rank(a) - rank(b);
        })
      : rows;

  const excludeOnUpdate = new Set(cfg.excludeOnUpdate || []);
  const quotedCols = colNames.map(quoteIdent).join(', ');
  const placeholders = colNames.map((_, idx) => `$${idx + 1}`).join(', ');
  const updatableCols = colNames.filter(
    (n) => n !== 'id' && n !== 'created_at' && !excludeOnUpdate.has(n)
  );

  let upsertSql: string;
  if (cfg.mode === 'append_only' || (updatableCols.length === 0 && cfg.table !== 'bills')) {
    upsertSql = `
      INSERT INTO ${quoteIdent(cfg.table)} (${quotedCols})
      VALUES (${placeholders})
      ON CONFLICT ("id") DO NOTHING
    `;
  } else {
    const setParts = updatableCols.map((n) => `${quoteIdent(n)} = EXCLUDED.${quoteIdent(n)}`);
    if (cfg.table === 'bills') {
      // Allow safe GENERATED -> SUBMITTED promotion; PAID is derived by recalculate_bill
      // and CANCELLED is finalized after bill_items/payment_allocations sync.
      setParts.push(
        `"bill_status" = CASE WHEN "bills"."bill_status" = 'GENERATED' AND EXCLUDED."bill_status" = 'SUBMITTED' AND EXCLUDED."submitted_at" IS NOT NULL THEN 'SUBMITTED' ELSE "bills"."bill_status" END`
      );
    }
    const setClause = setParts.join(', ');

    const whereGuards: string[] = [];
    if (meta.hasUpdatedAt) {
      whereGuards.push(
        `(${quoteIdent(cfg.table)}."updated_at" IS NULL OR EXCLUDED."updated_at" > ${quoteIdent(cfg.table)}."updated_at")`
      );
    }
    if (cfg.irreversibleColumn && cfg.irreversibleValues && cfg.irreversibleValues.length > 0) {
      const vals = cfg.irreversibleValues.map((v) => `'${v.replace(/'/g, "''")}'`).join(', ');
      whereGuards.push(
        `${quoteIdent(cfg.table)}.${quoteIdent(cfg.irreversibleColumn)} NOT IN (${vals})`
      );
    }
    if (cfg.extraUpdateWhere) {
      whereGuards.push(`(${cfg.extraUpdateWhere})`);
    }
    const whereSql = whereGuards.length > 0 ? ` WHERE ${whereGuards.join(' AND ')}` : '';

    upsertSql = `
      INSERT INTO ${quoteIdent(cfg.table)} (${quotedCols})
      VALUES (${placeholders})
      ON CONFLICT ("id") DO UPDATE SET ${setClause}${whereSql}
    `;
  }

  let applied = 0;
  let conflicts = 0;
  const conflictDetails: string[] = [];

  for (let i = 0; i < orderedRows.length; i++) {
    const rawRow = orderedRows[i];

    // Never attempt to insert/update items on an already-cancelled bill
    if (cfg.table === 'bill_items' && rawRow.bill_id && ctx.alreadyCancelledBillIds.has(rawRow.bill_id)) {
      continue;
    }

    let row = rawRow;
    if (cfg.table === 'bills') {
      if (rawRow.bill_status === 'CANCELLED') {
        ctx.pendingCancelledBills.push({
          id: rawRow.id,
          cancel_reason: rawRow.cancel_reason ?? 'Cancelled (synced)',
          cancelled_by: rawRow.cancelled_by ?? rawRow.created_by,
          cancelled_at: rawRow.cancelled_at ?? rawRow.updated_at ?? new Date().toISOString(),
        });
        row = { ...rawRow, bill_status: 'GENERATED' };
      } else if (rawRow.bill_status === 'PAID') {
        // Insert as SUBMITTED (if submitted_at exists) or GENERATED so guard_bill_derived_values allows it;
        // recalculate_bill will automatically promote it to PAID once bill_items & payment_allocations apply.
        row = { ...rawRow, bill_status: rawRow.submitted_at ? 'SUBMITTED' : 'GENERATED' };
      } else if (rawRow.bill_status === 'SUBMITTED' && !rawRow.submitted_at) {
        row = { ...rawRow, bill_status: 'GENERATED' };
      }
    }

    const params = meta.columns.map((c) => serializeParam(row[c.name], c.udtName));
    const sp = `sp_sync_${i % 1000}`;
    await target.query(`SAVEPOINT ${sp}`);
    try {
      const res = await target.query(upsertSql, params);
      await target.query(`RELEASE SAVEPOINT ${sp}`);
      if (res.rowCount && res.rowCount > 0) {
        applied += res.rowCount;
      }
    } catch (err: any) {
      await target.query(`ROLLBACK TO SAVEPOINT ${sp}`);
      await target.query(`RELEASE SAVEPOINT ${sp}`);
      conflicts += 1;
      const msg = `${directionLabel} ${cfg.table}(${row.id}): ${err?.code || 'ERR'} ${err?.message || 'conflict'}`;
      conflictDetails.push(msg);
      logger.warn({ table: cfg.table, id: row.id, pgCode: err?.code, direction: directionLabel }, 'Sync row skipped due to constraint conflict');
    }
  }

  return { applied, conflicts, conflictDetails };
}

async function finalizeCancelledBills(
  target: PoolClient,
  pendingCancelledBills: Array<{
    id: string;
    cancel_reason: string | null;
    cancelled_by: string | null;
    cancelled_at: string | null;
  }>,
  directionLabel: 'PULL' | 'PUSH'
): Promise<{ applied: number; conflicts: number; conflictDetails: string[] }> {
  let applied = 0;
  let conflicts = 0;
  const conflictDetails: string[] = [];

  for (let i = 0; i < pendingCancelledBills.length; i++) {
    const b = pendingCancelledBills[i];
    const sp = `sp_cancel_bill_${i % 1000}`;
    await target.query(`SAVEPOINT ${sp}`);
    try {
      const res = await target.query(
        `UPDATE "bills"
         SET "bill_status" = 'CANCELLED',
             "cancel_reason" = COALESCE("cancel_reason", $2),
             "cancelled_by" = COALESCE("cancelled_by", $3),
             "cancelled_at" = COALESCE("cancelled_at", $4::timestamptz)
         WHERE "id" = $1 AND "bill_status" <> 'CANCELLED'`,
        [b.id, b.cancel_reason, b.cancelled_by, b.cancelled_at]
      );
      await target.query(`RELEASE SAVEPOINT ${sp}`);
      if (res.rowCount && res.rowCount > 0) {
        applied += res.rowCount;
      }
    } catch (err: any) {
      await target.query(`ROLLBACK TO SAVEPOINT ${sp}`);
      await target.query(`RELEASE SAVEPOINT ${sp}`);
      conflicts += 1;
      const msg = `${directionLabel} bills.cancel(${b.id}): ${err?.code || 'ERR'} ${err?.message || 'conflict'}`;
      conflictDetails.push(msg);
      logger.warn({ table: 'bills', id: b.id, pgCode: err?.code, direction: directionLabel }, 'Sync bill cancellation skipped due to constraint conflict');
    }
  }

  return { applied, conflicts, conflictDetails };
}

/**
 * Executes a deterministic, transaction-safe 2-way sync between local srl_db
 * and Supabase HOSTED_DATABASE_URL.
 */
export async function runTwoWaySync(
  hostedUrl: string,
  lastCursorMs: number,
  options?: { localPoolOverride?: Pool }
): Promise<TwoWaySyncResult> {
  const activeLocalPool = options?.localPoolOverride || localPool;
  if (!isHostedDbDistinctFromLocal(config.db.url, hostedUrl) && !options?.localPoolOverride) {
    throw new Error('HOSTED_DATABASE_URL points to the same database as DATABASE_URL. Skipping self-sync.');
  }

  const remotePool = createHostedPool(hostedUrl);
  const runStartMs = Date.now();
  // 5-minute clock-skew overlap buffer; idempotent ON CONFLICT prevents duplicate rows
  const sinceIso = lastCursorMs > 0 ? new Date(Math.max(0, lastCursorMs - 5 * 60_000)).toISOString() : null;

  let pulled = 0;
  let pushed = 0;
  let conflicts = 0;
  const conflictDetails: string[] = [];

  try {
    // Verify remote connectivity and schema readiness
    const check = await remotePool.query("SELECT to_regclass('public.trips') AS trips_tbl");
    if (!check.rows[0]?.trips_tbl) {
      throw new Error('Supabase database is missing SSRL tables. Run migrations against Supabase first.');
    }

    // Build shared metadata map for tables present in BOTH databases
    const localMetaClient = await activeLocalPool.connect();
    const remoteMetaClient = await remotePool.connect();
    const activeTables: Array<{ cfg: SyncTableConfig; meta: TableMeta }> = [];
    try {
      const tableNames = SYNC_TABLES_ORDERED.map((c) => c.table);
      const [localMetaMap, remoteMetaMap] = await Promise.all([
        loadAllTablesMeta(localMetaClient, tableNames),
        loadAllTablesMeta(remoteMetaClient, tableNames),
      ]);
      for (const cfg of SYNC_TABLES_ORDERED) {
        const localMeta = localMetaMap.get(cfg.table);
        const remoteMeta = remoteMetaMap.get(cfg.table);
        if (!localMeta || !remoteMeta) continue;
        // Intersect columns so minor additive version drift doesn't crash sync,
        // and omit trigger-derived columns so guard triggers never reject synced writes.
        const remoteNames = new Set(remoteMeta.columns.map((c) => c.name));
        const excluded = new Set(cfg.excludeColumns || []);
        const sharedCols = localMeta.columns.filter(
          (c) => remoteNames.has(c.name) && !excluded.has(c.name)
        );
        if (sharedCols.length === 0) continue;
        const sharedSet = new Set(sharedCols.map((c) => c.name));
        activeTables.push({
          cfg,
          meta: {
            columns: sharedCols,
            hasUpdatedAt: sharedSet.has('updated_at'),
            cursorCol: localMeta.cursorCol && sharedSet.has(localMeta.cursorCol) ? localMeta.cursorCol : null,
          },
        });
      }
    } finally {
      localMetaClient.release();
      remoteMetaClient.release();
    }

    // Read changed rows from BOTH sides BEFORE mutating so pull/push don't echo each other
    const localReadClient = await activeLocalPool.connect();
    const remoteReadClient = await remotePool.connect();
    const remoteChanges = new Map<string, any[]>();
    const localChanges = new Map<string, any[]>();
    try {
      for (const { cfg, meta } of activeTables) {
        const [rRows, lRows] = await Promise.all([
          fetchChangedRows(remoteReadClient, cfg.table, meta, sinceIso),
          fetchChangedRows(localReadClient, cfg.table, meta, sinceIso),
        ]);
        remoteChanges.set(cfg.table, rRows);
        localChanges.set(cfg.table, lRows);
      }
    } finally {
      localReadClient.release();
      remoteReadClient.release();
    }

    // Phase 1: PULL (Supabase -> Local) inside a single deferred-constraints transaction
    const localWriteClient = await activeLocalPool.connect();
    try {
      await localWriteClient.query('BEGIN');
      await localWriteClient.query('SET CONSTRAINTS ALL DEFERRED');
      const cancelledRes = await localWriteClient.query(
        `SELECT id FROM "bills" WHERE "bill_status" = 'CANCELLED'`
      );
      const pullCtx = {
        pendingCancelledBills: [] as Array<{
          id: string;
          cancel_reason: string | null;
          cancelled_by: string | null;
          cancelled_at: string | null;
        }>,
        alreadyCancelledBillIds: new Set<string>(cancelledRes.rows.map((r: any) => r.id)),
      };
      for (const { cfg, meta } of activeTables) {
        const rows = remoteChanges.get(cfg.table) || [];
        const res = await applyRows(localWriteClient, cfg, meta, rows, 'PULL', pullCtx);
        pulled += res.applied;
        conflicts += res.conflicts;
        conflictDetails.push(...res.conflictDetails);
      }
      if (pullCtx.pendingCancelledBills.length > 0) {
        const cRes = await finalizeCancelledBills(localWriteClient, pullCtx.pendingCancelledBills, 'PULL');
        pulled += cRes.applied;
        conflicts += cRes.conflicts;
        conflictDetails.push(...cRes.conflictDetails);
      }
      await localWriteClient.query('COMMIT');
    } catch (err) {
      await localWriteClient.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      localWriteClient.release();
    }

    // Phase 2: PUSH (Local -> Supabase) inside a single deferred-constraints transaction
    const remoteWriteClient = await remotePool.connect();
    try {
      await remoteWriteClient.query('BEGIN');
      await remoteWriteClient.query('SET CONSTRAINTS ALL DEFERRED');
      const cancelledRes = await remoteWriteClient.query(
        `SELECT id FROM "bills" WHERE "bill_status" = 'CANCELLED'`
      );
      const pushCtx = {
        pendingCancelledBills: [] as Array<{
          id: string;
          cancel_reason: string | null;
          cancelled_by: string | null;
          cancelled_at: string | null;
        }>,
        alreadyCancelledBillIds: new Set<string>(cancelledRes.rows.map((r: any) => r.id)),
      };
      for (const { cfg, meta } of activeTables) {
        const rows = localChanges.get(cfg.table) || [];
        const res = await applyRows(remoteWriteClient, cfg, meta, rows, 'PUSH', pushCtx);
        pushed += res.applied;
        conflicts += res.conflicts;
        conflictDetails.push(...res.conflictDetails);
      }
      if (pushCtx.pendingCancelledBills.length > 0) {
        const cRes = await finalizeCancelledBills(remoteWriteClient, pushCtx.pendingCancelledBills, 'PUSH');
        pushed += cRes.applied;
        conflicts += cRes.conflicts;
        conflictDetails.push(...cRes.conflictDetails);
      }
      await remoteWriteClient.query('COMMIT');
    } catch (err) {
      await remoteWriteClient.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      remoteWriteClient.release();
    }

    return {
      pulled,
      pushed,
      conflicts,
      conflictDetails,
      newCursorMs: runStartMs,
    };
  } finally {
    await remotePool.end().catch(() => {});
  }
}
