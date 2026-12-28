import { pool } from '../../db';
import { config, resolveAppMode } from '../../config';
import { logger } from '../../utils/logger';
import { isHostedDbDistinctFromLocal } from './two-way-sync.engine';
import { resolveR2Config } from './r2-storage.client';
import { runManualSync } from './sync.service';

let tickTimer: NodeJS.Timeout | null = null;
let bootTimer: NodeJS.Timeout | null = null;
let lastScheduledRunDate = '';
let lastRetryAtMs = 0;

const TICK_INTERVAL_MS = 60_000;
const RETRY_COOLDOWN_MS = 10 * 60_000;

function getTodayDateKey(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentHHMM(now: Date): string {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

async function evaluateAndRunScheduledSync(isBootCheck: boolean) {
  if (resolveAppMode() === 'web') {
    return;
  }

  let state: any = null;
  try {
    const res = await pool.query('SELECT * FROM sync_state WHERE id = 1');
    state = res.rows[0];
  } catch (err: any) {
    logger.warn({ err: err?.message }, 'Sync scheduler could not read sync_state');
    return;
  }

  if (!state || !state.auto_sync_enabled) return;

  const hostedUrl = process.env.HOSTED_DATABASE_URL?.trim();
  const hasHostedDb = Boolean(hostedUrl && isHostedDbDistinctFromLocal(config.db.url, hostedUrl));
  const hasR2 = resolveR2Config(state).configured;
  if (!hasHostedDb && !hasR2) {
    return;
  }

  const now = new Date();
  const todayKey = getTodayDateKey(now);
  const currentHHMM = getCurrentHHMM(now);
  const lastSyncDate = state.last_sync_at ? getTodayDateKey(new Date(state.last_sync_at)) : '';

  const shouldCatchUp =
    isBootCheck &&
    state.catch_up_on_boot &&
    (lastSyncDate !== todayKey || state.last_sync_status === 'FAILED');

  const shouldDailyRun =
    state.auto_sync_time === currentHHMM && lastScheduledRunDate !== todayKey;

  const shouldRetry =
    state.retry_on_failure &&
    state.last_sync_status === 'FAILED' &&
    Date.now() - lastRetryAtMs >= RETRY_COOLDOWN_MS;

  if (!shouldCatchUp && !shouldDailyRun && !shouldRetry) return;

  if (shouldDailyRun) {
    lastScheduledRunDate = todayKey;
  }
  lastRetryAtMs = Date.now();

  try {
    logger.info(
      {
        reason: shouldCatchUp
          ? 'catch_up_on_boot'
          : shouldDailyRun
          ? 'daily_schedule'
          : 'retry_on_failure',
        hostedDb: hasHostedDb,
        r2Backup: hasR2,
      },
      'Starting automatic sync / R2 backup'
    );
    await runManualSync('AUTO_DAILY');
  } catch (err: any) {
    logger.warn({ err: err?.message }, 'Automatic sync / R2 backup failed; app continues offline normally');
  }
}

export function startSyncScheduler(): void {
  if (resolveAppMode() === 'web') {
    logger.info('Auto-sync scheduler disabled in web mode (cloud database is primary)');
    return;
  }

  const hostedUrl = process.env.HOSTED_DATABASE_URL?.trim();
  const hasHostedDb = Boolean(hostedUrl && isHostedDbDistinctFromLocal(config.db.url, hostedUrl));
  const hasR2Env = resolveR2Config(null).hasAccessKeys;

  if (!hasHostedDb && !hasR2Env) {
    logger.info(
      'Auto-sync scheduler idle (neither HOSTED_DATABASE_URL nor R2 backup keys configured in backend/.env)'
    );
    return;
  }

  stopSyncScheduler();
  logger.info(
    { hasHostedDb, hasR2Env },
    'Auto-sync scheduler active for local mode'
  );

  bootTimer = setTimeout(() => {
    void evaluateAndRunScheduledSync(true);
  }, 15_000);
  bootTimer.unref();

  tickTimer = setInterval(() => {
    void evaluateAndRunScheduledSync(false);
  }, TICK_INTERVAL_MS);
  tickTimer.unref();
}

export function stopSyncScheduler(): void {
  if (bootTimer) {
    clearTimeout(bootTimer);
    bootTimer = null;
  }
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
}
