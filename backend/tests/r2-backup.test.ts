import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import http from 'http';
import crypto from 'crypto';
import {
  buildAwsSigV4Headers,
  buildR2BackupKey,
  deleteR2Object,
  listR2Objects,
  parseListObjectsV2Xml,
  pruneR2Backups,
  resolveR2Config,
  uploadDatabaseBackupToR2,
  uploadR2Object,
} from '../src/modules/sync/r2-storage.client';
import { resolveAppMode } from '../src/config';

describe('Cloudflare R2 Storage Client & App Mode', () => {
  describe('resolveAppMode', () => {
    it('defaults to local when unset or unrecognized', () => {
      expect(resolveAppMode({})).toBe('local');
      expect(resolveAppMode({ APP_MODE: 'local' })).toBe('local');
      expect(resolveAppMode({ APP_MODE: '' })).toBe('local');
    });

    it('returns web when APP_MODE=web (case-insensitive)', () => {
      expect(resolveAppMode({ APP_MODE: 'web' })).toBe('web');
      expect(resolveAppMode({ APP_MODE: 'WEB' })).toBe('web');
    });
  });

  describe('resolveR2Config', () => {
    it('derives Cloudflare R2 HTTPS endpoint from accountId and reports configured when complete', () => {
      const cfg = resolveR2Config(
        { r2_account_id: 'acc123456', r2_bucket_name: 'srl-backups' },
        {
          R2_ACCESS_KEY_ID: 'key_abc123',
          R2_SECRET_ACCESS_KEY: 'secret_xyz789',
        }
      );

      expect(cfg.configured).toBe(true);
      expect(cfg.endpoint).toBe('https://acc123456.r2.cloudflarestorage.com');
      expect(cfg.bucketName).toBe('srl-backups');
      expect(cfg.prefix).toBe('backups/db');
      expect(cfg.missing).toEqual([]);
    });

    it('reports missing fields clearly when credentials are absent', () => {
      const cfg = resolveR2Config({}, {});
      expect(cfg.configured).toBe(false);
      expect(cfg.missing.length).toBeGreaterThanOrEqual(3);
    });

    it('rejects invalid bucket names', () => {
      const cfg = resolveR2Config(
        { r2_account_id: 'acc123456', r2_bucket_name: 'INVALID_BUCKET' },
        {
          R2_ACCESS_KEY_ID: 'key_abc123',
          R2_SECRET_ACCESS_KEY: 'secret_xyz789',
        }
      );
      expect(cfg.configured).toBe(false);
      expect(cfg.hasBucketName).toBe(false);
    });
  });

  describe('AWS SigV4 Signing & Key/XML helpers', () => {
    it('builds valid SigV4 authorization headers with auto/s3 scope', () => {
      const url = new URL('https://acc123.r2.cloudflarestorage.com/srl-backups/backups/db/test.dump');
      const bodyHash = crypto.createHash('sha256').update('hello').digest('hex');
      const headers = buildAwsSigV4Headers({
        method: 'PUT',
        url,
        accessKeyId: 'test-key',
        secretAccessKey: 'test-secret',
        payloadHash: bodyHash,
        headers: { 'content-type': 'application/octet-stream' },
        now: new Date('2026-12-28T10:15:30.000Z'),
      });

      expect(headers['x-amz-date']).toBe('20261228T101530Z');
      expect(headers['x-amz-content-sha256']).toBe(bodyHash);
      expect(headers.authorization).toContain('AWS4-HMAC-SHA256 Credential=test-key/20261228/auto/s3/aws4_request');
      expect(headers.authorization).toContain('SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date');
      expect(headers.authorization).toMatch(/Signature=[0-9a-f]{64}$/);
    });

    it('builds dated backup keys with normalized prefix', () => {
      const key = buildR2BackupKey('/custom/prefix/', new Date('2026-12-28T10:15:30.123Z'));
      expect(key).toBe('custom/prefix/2026-12-28/srl_backup_2026-12-28T10-15-30-123Z.dump');
    });

    it('parses S3 ListObjectsV2 XML including escaped characters', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
        <ListBucketResult>
          <IsTruncated>false</IsTruncated>
          <Contents>
            <Key>backups/db/2026-12-28/a&amp;b.dump</Key>
            <LastModified>2026-12-28T12:00:00.000Z</LastModified>
            <Size>4096</Size>
          </Contents>
        </ListBucketResult>`;
      const parsed = parseListObjectsV2Xml(xml);
      expect(parsed.isTruncated).toBe(false);
      expect(parsed.objects).toEqual([
        {
          key: 'backups/db/2026-12-28/a&b.dump',
          lastModified: '2026-12-28T12:00:00.000Z',
          sizeBytes: 4096,
        },
      ]);
    });
  });

  describe('Live HTTP mock server integration (upload, list, delete, retention)', () => {
    let server: http.Server;
    let baseUrl: string;
    const objects = new Map<string, { body: Buffer; lastModified: string; metaSha256?: string; auth?: string }>();
    let failPutWithSecret = false;

    beforeAll(async () => {
      server = http.createServer((req, res) => {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        const pathParts = reqUrl.pathname.replace(/^\/+/, '').split('/');
        const objectKey = pathParts.slice(1).map(decodeURIComponent).join('/');

        if (req.method === 'PUT') {
          const chunks: Buffer[] = [];
          req.on('data', (c) => chunks.push(c));
          req.on('end', () => {
            if (failPutWithSecret) {
              res.writeHead(403, { 'Content-Type': 'text/plain' });
              res.end('Signature mismatch for super_secret_r2_value');
              return;
            }
            const buf = Buffer.concat(chunks);
            objects.set(objectKey, {
              body: buf,
              lastModified: new Date().toISOString(),
              metaSha256: req.headers['x-amz-meta-sha256'] as string,
              auth: req.headers.authorization,
            });
            res.writeHead(200, { ETag: '"mock-etag-1"' });
            res.end();
          });
          return;
        }

        if (req.method === 'GET' && reqUrl.searchParams.get('list-type') === '2') {
          const prefix = reqUrl.searchParams.get('prefix') || '';
          const contents = Array.from(objects.entries())
            .filter(([k]) => k.startsWith(prefix))
            .map(
              ([k, v]) =>
                `<Contents><Key>${k}</Key><LastModified>${v.lastModified}</LastModified><Size>${v.body.byteLength}</Size></Contents>`
            )
            .join('');
          res.writeHead(200, { 'Content-Type': 'application/xml' });
          res.end(`<ListBucketResult><IsTruncated>false</IsTruncated>${contents}</ListBucketResult>`);
          return;
        }

        if (req.method === 'DELETE') {
          objects.delete(objectKey);
          res.writeHead(204);
          res.end();
          return;
        }

        res.writeHead(404);
        res.end('Not found');
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
      const addr = server.address() as any;
      baseUrl = `http://127.0.0.1:${addr.port}`;
    });

    afterAll(async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    });

    beforeEach(() => {
      objects.clear();
      failPutWithSecret = false;
    });

    it('uploads exact bytes with SHA-256 metadata and SigV4 header', async () => {
      const cfg = resolveR2Config(
        { r2_account_id: 'acc123456', r2_bucket_name: 'srl-test-bucket' },
        {
          R2_ACCESS_KEY_ID: 'mock_key_id',
          R2_SECRET_ACCESS_KEY: 'super_secret_r2_value',
          R2_ENDPOINT: baseUrl,
        }
      );

      const payload = Buffer.from('PGDMP-mock-database-backup-payload');
      const expectedHash = crypto.createHash('sha256').update(payload).digest('hex');

      const result = await uploadR2Object(cfg, 'backups/db/2026-12-28/test.dump', payload);
      expect(result.objectKey).toBe('backups/db/2026-12-28/test.dump');
      expect(result.sizeBytes).toBe(payload.byteLength);
      expect(result.sha256).toBe(expectedHash);

      const stored = objects.get('backups/db/2026-12-28/test.dump');
      expect(stored?.body.equals(payload)).toBe(true);
      expect(stored?.metaSha256).toBe(expectedHash);
      expect(stored?.auth).toContain('AWS4-HMAC-SHA256 Credential=mock_key_id/');
    });

    it('redacts R2 secrets from error messages on HTTP failure', async () => {
      failPutWithSecret = true;
      const cfg = resolveR2Config(
        { r2_account_id: 'acc123456', r2_bucket_name: 'srl-test-bucket' },
        {
          R2_ACCESS_KEY_ID: 'mock_key_id',
          R2_SECRET_ACCESS_KEY: 'super_secret_r2_value',
          R2_ENDPOINT: baseUrl,
        }
      );

      await expect(
        uploadR2Object(cfg, 'backups/db/fail.dump', Buffer.from('abc'))
      ).rejects.toThrow(/HTTP 403/);
      await expect(
        uploadR2Object(cfg, 'backups/db/fail.dump', Buffer.from('abc'))
      ).rejects.not.toThrow(/super_secret_r2_value/);
    });

    it('lists, prunes beyond retentionCount, and deletes old objects while preserving latest', async () => {
      const cfg = resolveR2Config(
        { r2_account_id: 'acc123456', r2_bucket_name: 'srl-test-bucket' },
        {
          R2_ACCESS_KEY_ID: 'mock_key_id',
          R2_SECRET_ACCESS_KEY: 'super_secret_r2_value',
          R2_ENDPOINT: baseUrl,
        }
      );

      objects.set('backups/db/old-1.dump', {
        body: Buffer.from('1'),
        lastModified: '2026-11-01T00:00:00.000Z',
      });
      objects.set('backups/db/old-2.dump', {
        body: Buffer.from('2'),
        lastModified: '2026-12-01T00:00:00.000Z',
      });
      objects.set('backups/db/newest.dump', {
        body: Buffer.from('3'),
        lastModified: '2026-12-28T00:00:00.000Z',
      });

      const listed = await listR2Objects(cfg);
      expect(listed.map((o) => o.key)).toEqual([
        'backups/db/newest.dump',
        'backups/db/old-2.dump',
        'backups/db/old-1.dump',
      ]);

      const pruned = await pruneR2Backups(cfg, 2, 90, 'backups/db/newest.dump');
      expect(pruned).toBe(1);
      expect(objects.has('backups/db/old-1.dump')).toBe(false);
      expect(objects.has('backups/db/old-2.dump')).toBe(true);
      expect(objects.has('backups/db/newest.dump')).toBe(true);

      await deleteR2Object(cfg, 'backups/db/old-2.dump');
      expect(objects.has('backups/db/old-2.dump')).toBe(false);
    });

    it('uploads a database backup snapshot and prunes stale entries via uploadDatabaseBackupToR2', async () => {
      const cfg = resolveR2Config(
        { r2_account_id: 'acc123456', r2_bucket_name: 'srl-test-bucket' },
        {
          R2_ACCESS_KEY_ID: 'mock_key_id',
          R2_SECRET_ACCESS_KEY: 'super_secret_r2_value',
          R2_ENDPOINT: baseUrl,
        }
      );

      objects.set('backups/db/2026-01-01/srl_old.dump', {
        body: Buffer.from('old'),
        lastModified: '2026-01-01T00:00:00.000Z',
      });

      const res = await uploadDatabaseBackupToR2(cfg, {
        dumpBufferOverride: Buffer.from('PGDMP-new-backup'),
        retentionCount: 1,
        retentionDays: 30,
        appMode: 'local',
        triggerType: 'MANUAL',
      });

      expect(res.objectKey).toMatch(/^backups\/db\/\d{4}-\d{2}-\d{2}\/srl_backup_.*\.dump$/);
      expect(res.prunedCount).toBe(1);
      expect(objects.has(res.objectKey)).toBe(true);
      expect(objects.has('backups/db/2026-01-01/srl_old.dump')).toBe(false);
    });
  });
});
