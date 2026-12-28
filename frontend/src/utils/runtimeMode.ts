export type AppMode = 'local' | 'web';

export function isTauriDesktop(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window ||
      window.location.hostname === 'tauri.localhost' ||
      window.location.protocol === 'tauri:')
  );
}

export function resolveAppMode(serverMode?: string | null): AppMode {
  const envMode = import.meta.env?.VITE_APP_MODE?.trim().toLowerCase();
  if (envMode === 'web' || envMode === 'local') {
    return envMode;
  }
  if (serverMode === 'web' || serverMode === 'local') {
    return serverMode;
  }
  if (isTauriDesktop()) {
    return 'local';
  }
  // In local Vite dev / Vitest test runs, default to local mode;
  // in production browser builds (e.g., Cloudflare Workers), default to web mode.
  return import.meta.env?.DEV ? 'local' : 'web';
}

const SYNC_TIMESTAMP_FORMAT = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatSyncTimestamp(iso?: string | null): string {
  if (!iso) return 'Not recorded yet';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not recorded yet';
  return SYNC_TIMESTAMP_FORMAT.format(d);
}

export function formatBytesCompact(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${Math.round(bytes / Math.pow(1024, i))} ${units[i]}`;
}
