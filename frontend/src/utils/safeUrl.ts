/**
 * Allow only safe navigation URLs (http, https, blob, or root-relative paths).
 * Blocks javascript:, vbscript:, data:, and malformed schemes.
 */
export function getSafeHref(rawUrl?: string | null): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'blob:') {
      return trimmed;
    }
    return undefined;
  } catch {
    return undefined;
  }
}
