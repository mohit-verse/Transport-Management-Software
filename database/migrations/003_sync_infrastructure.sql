-- ==============================================================================
-- 003_sync_infrastructure.sql
-- Adds conflict-free 2-way sync outbox, sync state/schedule, and R2 backup runs
-- ==============================================================================

CREATE TABLE IF NOT EXISTS sync_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(64) NOT NULL,
  entity_id UUID NOT NULL,
  operation VARCHAR(16) NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
  payload JSONB NOT NULL,
  hlc_timestamp BIGINT NOT NULL,
  origin_device_id VARCHAR(128) NOT NULL,
  synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sync_outbox_pending ON sync_outbox (created_at ASC) WHERE synced_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sync_outbox_hlc ON sync_outbox (hlc_timestamp ASC);

CREATE TABLE IF NOT EXISTS sync_state (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  device_id VARCHAR(128) NOT NULL DEFAULT gen_random_uuid()::text,
  auto_sync_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_sync_time VARCHAR(5) NOT NULL DEFAULT '23:00',
  catch_up_on_boot BOOLEAN NOT NULL DEFAULT true,
  retry_on_failure BOOLEAN NOT NULL DEFAULT true,
  retention_count INTEGER NOT NULL DEFAULT 30,
  retention_days INTEGER NOT NULL DEFAULT 90,
  r2_account_id VARCHAR(128),
  r2_bucket_name VARCHAR(128),
  hosted_db_configured BOOLEAN NOT NULL DEFAULT false,
  last_sync_at TIMESTAMPTZ,
  last_sync_status VARCHAR(32) DEFAULT 'NEVER_SYNCED',
  last_remote_cursor BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO sync_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger_type VARCHAR(16) NOT NULL CHECK (trigger_type IN ('MANUAL', 'AUTO_DAILY', 'RESTORE')),
  status VARCHAR(16) NOT NULL CHECK (status IN ('IN_PROGRESS', 'SUCCESS', 'FAILED', 'PARTIAL')),
  outbox_pushed INTEGER NOT NULL DEFAULT 0,
  remote_pulled INTEGER NOT NULL DEFAULT 0,
  files_synced INTEGER NOT NULL DEFAULT 0,
  db_snapshot_bytes BIGINT NOT NULL DEFAULT 0,
  sha256_checksum VARCHAR(64),
  r2_object_key VARCHAR(512),
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sync_runs_started_at ON sync_runs (started_at DESC);
