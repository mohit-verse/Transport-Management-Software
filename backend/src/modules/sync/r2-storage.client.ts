import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { config } from '../../config';
import { logger } from '../../utils/logger';

export interface R2ResolvedConfig {
  accountId: string;
  bucketName: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpoint: string;
  prefix: string;
  hasAccountId: boolean;
  hasBucketName: boolean;
  hasAccessKeys: boolean;
  configured: boolean;
  missing: string[];
}

export interface R2ObjectInfo {
  key: string;
  lastModified: string;
  sizeBytes: number;
}

export interface R2UploadResult {
  objectKey: string;
  sizeBytes: number;
  sha256: string;
  etag?: string | null;
}

export interface R2BackupUploadResult extends R2UploadResult {
  prunedCount: number;
}

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const ACCOUNT_ID_REGEX = /^[a-zA-Z0-9_-]{3,128}$/;
const BUCKET_NAME_REGEX = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;

export function encodeRfc3986(input: string): string {
  return encodeURIComponent(input).replace(/[!'()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeObjectPath(key: string): string {
  return key
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeRfc3986(segment))
    .join('/');
}

function normalizePrefix(raw?: string): string {
  const cleaned = (raw || 'backups/db').trim().replace(/^\/+|\/+$/g, '');
  return cleaned || 'backups/db';
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function unescapeXml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function sanitizeSecrets(message: string, secretValues: string[]): string {
  let result = message;
  for (const secret of secretValues) {
    if (secret && secret.length >= 4) {
      result = result.split(secret).join('***');
    }
  }
  return result;
}

export function resolveR2Config(
  state?: { r2_account_id?: string | null; r2_bucket_name?: string | null } | null,
  env: NodeJS.ProcessEnv = process.env
): R2ResolvedConfig {
  const accountId = (state?.r2_account_id?.trim() || env.R2_ACCOUNT_ID?.trim() || '');
  const bucketName = (state?.r2_bucket_name?.trim() || env.R2_BUCKET_NAME?.trim() || '');
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim() || '';
  const rawEndpoint = env.R2_ENDPOINT?.trim() || '';
  const prefix = normalizePrefix(env.R2_PREFIX);

  let endpoint = '';
  if (rawEndpoint) {
    try {
      const parsed = new URL(rawEndpoint);
      const isLoopback =
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === 'localhost' ||
        parsed.hostname === '::1';
      if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && isLoopback)) {
        endpoint = rawEndpoint.replace(/\/+$/, '');
      }
    } catch {
      endpoint = '';
    }
  } else if (accountId && ACCOUNT_ID_REGEX.test(accountId)) {
    endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
  }

  const hasAccountId = Boolean((rawEndpoint && endpoint) || (accountId && ACCOUNT_ID_REGEX.test(accountId)));
  const hasBucketName = Boolean(bucketName && BUCKET_NAME_REGEX.test(bucketName));
  const hasAccessKeys = Boolean(accessKeyId && secretAccessKey);

  const missing: string[] = [];
  if (!hasAccountId) missing.push('R2_ACCOUNT_ID (or valid HTTPS R2_ENDPOINT)');
  if (!hasBucketName) missing.push('R2_BUCKET_NAME (or R2 Bucket Name in Sync Center)');
  if (!hasAccessKeys) missing.push('R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY in backend/.env');

  return {
    accountId,
    bucketName,
    accessKeyId,
    secretAccessKey,
    endpoint,
    prefix,
    hasAccountId,
    hasBucketName,
    hasAccessKeys,
    configured: hasAccountId && hasBucketName && hasAccessKeys && Boolean(endpoint),
    missing,
  };
}

export interface SignedRequestInput {
  method: 'GET' | 'PUT' | 'DELETE' | 'HEAD';
  url: URL;
  accessKeyId: string;
  secretAccessKey: string;
  region?: string;
  service?: string;
  payloadHash: string;
  headers?: Record<string, string>;
  now?: Date;
}

export function buildAwsSigV4Headers(input: SignedRequestInput): Record<string, string> {
  const region = input.region || 'auto';
  const service = input.service || 's3';
  const { amzDate, dateStamp } = formatAmzDate(input.now || new Date());

  const canonicalHeaderMap = new Map<string, string>();
  canonicalHeaderMap.set('host', input.url.host);
  canonicalHeaderMap.set('x-amz-content-sha256', input.payloadHash);
  canonicalHeaderMap.set('x-amz-date', amzDate);

  if (input.headers) {
    for (const [k, v] of Object.entries(input.headers)) {
      canonicalHeaderMap.set(k.toLowerCase(), v.trim().replace(/\s+/g, ' '));
    }
  }

  const sortedHeaderNames = Array.from(canonicalHeaderMap.keys()).sort();
  const canonicalHeaders = sortedHeaderNames
    .map((name) => `${name}:${canonicalHeaderMap.get(name)}\n`)
    .join('');
  const signedHeaders = sortedHeaderNames.join(';');

  const queryEntries: Array<[string, string]> = [];
  input.url.searchParams.forEach((value, key) => {
    queryEntries.push([encodeRfc3986(key), encodeRfc3986(value)]);
  });
  queryEntries.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));
  const canonicalQueryString = queryEntries.map(([k, v]) => `${k}=${v}`).join('&');

  const canonicalUri = input.url.pathname || '/';
  const canonicalRequest = [
    input.method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    input.payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${input.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const outputHeaders: Record<string, string> = {};
  for (const [k, v] of canonicalHeaderMap.entries()) {
    if (k !== 'host') {
      outputHeaders[k] = v;
    }
  }
  outputHeaders.authorization = authorization;
  return outputHeaders;
}

function buildObjectUrl(cfg: R2ResolvedConfig, key?: string): URL {
  if (!cfg.endpoint || !cfg.bucketName) {
    throw new Error('Cloudflare R2 endpoint or bucket name is not configured.');
  }
  const base = cfg.endpoint.replace(/\/+$/, '');
  const encodedBucket = encodeRfc3986(cfg.bucketName);
  if (!key) {
    return new URL(`${base}/${encodedBucket}`);
  }
  return new URL(`${base}/${encodedBucket}/${encodeObjectPath(key)}`);
}

export function buildR2BackupKey(prefix: string, date: Date = new Date()): string {
  const iso = date.toISOString();
  const dateFolder = iso.slice(0, 10);
  const stamp = iso.replace(/[:.]/g, '-');
  return `${normalizePrefix(prefix)}/${dateFolder}/srl_backup_${stamp}.dump`;
}

export async function uploadR2Object(
  cfg: R2ResolvedConfig,
  key: string,
  body: Buffer,
  options?: { contentType?: string; metadata?: Record<string, string>; timeoutMs?: number }
): Promise<R2UploadResult> {
  if (!cfg.configured) {
    throw new Error(`Cloudflare R2 is not fully configured. Missing: ${cfg.missing.join(', ')}`);
  }
  const sha256 = sha256Hex(body);
  const url = buildObjectUrl(cfg, key);
  const extraHeaders: Record<string, string> = {
    'content-type': options?.contentType || 'application/octet-stream',
    'x-amz-meta-sha256': sha256,
  };
  if (options?.metadata) {
    for (const [mk, mv] of Object.entries(options.metadata)) {
      const safeKey = mk.toLowerCase().replace(/[^a-z0-9-]/g, '');
      if (safeKey) extraHeaders[`x-amz-meta-${safeKey}`] = mv;
    }
  }

  const headers = buildAwsSigV4Headers({
    method: 'PUT',
    url,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    payloadHash: sha256,
    headers: extraHeaders,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 120_000);
  try {
    const res = await fetch(url.toString(), {
      method: 'PUT',
      headers,
      body: new Uint8Array(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const cleanErr = sanitizeSecrets(errText.slice(0, 300), [cfg.accessKeyId, cfg.secretAccessKey]);
      throw new Error(`R2 upload failed (HTTP ${res.status}): ${cleanErr || res.statusText}`);
    }
    return {
      objectKey: key,
      sizeBytes: body.byteLength,
      sha256,
      etag: res.headers.get('etag'),
    };
  } catch (err: any) {
    const safeMsg = sanitizeSecrets(err?.message || 'R2 upload error', [cfg.accessKeyId, cfg.secretAccessKey]);
    throw new Error(safeMsg);
  } finally {
    clearTimeout(timeout);
  }
}

export function parseListObjectsV2Xml(xml: string): {
  objects: R2ObjectInfo[];
  isTruncated: boolean;
  nextContinuationToken: string | null;
} {
  const objects: R2ObjectInfo[] = [];
  const contentsRegex = /<Contents>([\s\S]*?)<\/Contents>/g;
  let match: RegExpExecArray | null;
  while ((match = contentsRegex.exec(xml)) !== null) {
    const block = match[1];
    const keyMatch = /<Key>([\s\S]*?)<\/Key>/.exec(block);
    const modMatch = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(block);
    const sizeMatch = /<Size>([\s\S]*?)<\/Size>/.exec(block);
    if (keyMatch) {
      objects.push({
        key: unescapeXml(keyMatch[1].trim()),
        lastModified: modMatch ? unescapeXml(modMatch[1].trim()) : '',
        sizeBytes: sizeMatch ? Number(sizeMatch[1].trim()) || 0 : 0,
      });
    }
  }
  const truncatedMatch = /<IsTruncated>([\s\S]*?)<\/IsTruncated>/.exec(xml);
  const tokenMatch = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml);
  return {
    objects,
    isTruncated: truncatedMatch ? truncatedMatch[1].trim().toLowerCase() === 'true' : false,
    nextContinuationToken: tokenMatch ? unescapeXml(tokenMatch[1].trim()) : null,
  };
}

export async function listR2Objects(
  cfg: R2ResolvedConfig,
  prefix?: string,
  options?: { timeoutMs?: number; maxPages?: number }
): Promise<R2ObjectInfo[]> {
  if (!cfg.configured) {
    throw new Error(`Cloudflare R2 is not fully configured. Missing: ${cfg.missing.join(', ')}`);
  }

  const allObjects: R2ObjectInfo[] = [];
  let continuationToken: string | null = null;
  const maxPages = options?.maxPages ?? 20;
  const normalizedPrefix = normalizePrefix(prefix || cfg.prefix);

  for (let page = 0; page < maxPages; page++) {
    const url = buildObjectUrl(cfg);
    url.searchParams.set('list-type', '2');
    url.searchParams.set('prefix', `${normalizedPrefix}/`);
    if (continuationToken) {
      url.searchParams.set('continuation-token', continuationToken);
    }

    const headers = buildAwsSigV4Headers({
      method: 'GET',
      url,
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
      payloadHash: EMPTY_SHA256,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 30_000);
    let xml = '';
    try {
      const res = await fetch(url.toString(), {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        const cleanErr = sanitizeSecrets(errText.slice(0, 300), [cfg.accessKeyId, cfg.secretAccessKey]);
        throw new Error(`R2 list failed (HTTP ${res.status}): ${cleanErr || res.statusText}`);
      }
      xml = await res.text();
    } finally {
      clearTimeout(timeout);
    }

    const parsed = parseListObjectsV2Xml(xml);
    allObjects.push(...parsed.objects);
    if (!parsed.isTruncated || !parsed.nextContinuationToken) {
      break;
    }
    continuationToken = parsed.nextContinuationToken;
  }

  return allObjects.sort((a, b) => b.lastModified.localeCompare(a.lastModified));
}

export async function deleteR2Object(
  cfg: R2ResolvedConfig,
  key: string,
  options?: { timeoutMs?: number }
): Promise<void> {
  if (!cfg.configured) {
    throw new Error(`Cloudflare R2 is not fully configured. Missing: ${cfg.missing.join(', ')}`);
  }
  const url = buildObjectUrl(cfg, key);
  const headers = buildAwsSigV4Headers({
    method: 'DELETE',
    url,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    payloadHash: EMPTY_SHA256,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 30_000);
  try {
    const res = await fetch(url.toString(), {
      method: 'DELETE',
      headers,
      signal: controller.signal,
    });
    if (!res.ok && res.status !== 404) {
      const errText = await res.text().catch(() => '');
      const cleanErr = sanitizeSecrets(errText.slice(0, 300), [cfg.accessKeyId, cfg.secretAccessKey]);
      throw new Error(`R2 delete failed (HTTP ${res.status}): ${cleanErr || res.statusText}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Safe retention policy for R2 database backups:
 * - Never deletes keepKey
 * - Never prunes when total backups <= retentionCount
 * - Deletes backups beyond retentionCount or older than retentionDays (once retentionCount is satisfied)
 */
export async function pruneR2Backups(
  cfg: R2ResolvedConfig,
  retentionCount: number,
  retentionDays: number,
  keepKey: string
): Promise<number> {
  const safeCount = Math.max(1, retentionCount || 30);
  const safeDays = Math.max(1, retentionDays || 90);
  const objects = await listR2Objects(cfg, cfg.prefix);
  if (objects.length <= safeCount) {
    return 0;
  }

  const nowMs = Date.now();
  const maxAgeMs = safeDays * 24 * 60 * 60 * 1000;
  let pruned = 0;

  for (let i = safeCount; i < objects.length; i++) {
    const obj = objects[i];
    if (obj.key === keepKey) continue;
    const modMs = obj.lastModified ? new Date(obj.lastModified).getTime() : 0;
    const isExpired = modMs > 0 && nowMs - modMs > maxAgeMs;
    if (i >= safeCount || isExpired) {
      await deleteR2Object(cfg, obj.key);
      pruned++;
    }
  }

  return pruned;
}

export function buildPgDumpEnv(databaseUrl: string): NodeJS.ProcessEnv {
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

export function createPgDumpBuffer(databaseUrl: string = config.db.url): Buffer {
  const tmpDump = path.join(os.tmpdir(), `srl_r2_backup_${crypto.randomUUID()}.dump`);
  try {
    execFileSync('pg_dump', ['-Fc', '-f', tmpDump], {
      env: buildPgDumpEnv(databaseUrl),
      stdio: 'pipe',
      timeout: 120_000,
    });
    const stats = fs.statSync(tmpDump);
    if (stats.size === 0) {
      throw new Error('pg_dump produced an empty backup archive (0 bytes).');
    }
    return fs.readFileSync(tmpDump);
  } catch (err: any) {
    const parsedPwd = (() => {
      try {
        return decodeURIComponent(new URL(databaseUrl).password || '');
      } catch {
        return '';
      }
    })();
    const rawMsg = err?.stderr ? err.stderr.toString() : err?.message || 'pg_dump failed';
    throw new Error(`pg_dump failed: ${sanitizeSecrets(rawMsg, [parsedPwd])}`);
  } finally {
    if (fs.existsSync(tmpDump)) {
      try {
        fs.unlinkSync(tmpDump);
      } catch {}
    }
  }
}

export async function uploadDatabaseBackupToR2(
  cfg: R2ResolvedConfig,
  options?: {
    databaseUrl?: string;
    retentionCount?: number;
    retentionDays?: number;
    appMode?: 'local' | 'web';
    triggerType?: string;
    dumpBufferOverride?: Buffer;
  }
): Promise<R2BackupUploadResult> {
  const dumpBuffer = options?.dumpBufferOverride || createPgDumpBuffer(options?.databaseUrl || config.db.url);
  const objectKey = buildR2BackupKey(cfg.prefix);

  const uploadRes = await uploadR2Object(cfg, objectKey, dumpBuffer, {
    contentType: 'application/octet-stream',
    metadata: {
      'app-mode': options?.appMode || config.appMode,
      'trigger-type': options?.triggerType || 'MANUAL',
    },
  });

  let prunedCount = 0;
  try {
    prunedCount = await pruneR2Backups(
      cfg,
      options?.retentionCount ?? 30,
      options?.retentionDays ?? 90,
      objectKey
    );
  } catch (err: any) {
    logger.warn({ err: err?.message }, 'R2 backup uploaded, but retention pruning encountered an error');
  }

  return {
    ...uploadRes,
    prunedCount,
  };
}
