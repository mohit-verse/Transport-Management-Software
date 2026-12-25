import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import { z } from 'zod';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/rbac';
import { validateRequest } from '../../middlewares/validate';
import { query } from '../../db';
import { withTransaction } from '../../db/transaction';
import { config } from '../../config';
import { createAudit } from '../../utils/audit';
import { AppError } from '../../errors/AppError';

export const systemRouter = Router();
systemRouter.use(authenticate, requireRole(['OWNER']));

const businessProfileSchema = z.object({
  body: z.object({
    company_name: z.string().trim().min(1, 'Company name is required').max(200),
    tagline: z.string().max(250).optional(),
    address: z.string().max(500).optional(),
    phone: z.string().max(30).optional(),
    email: z.string().max(150).optional(),
    gstin: z.string().max(20).optional(),
    pan: z.string().max(20).optional(),
  }),
});

const createFySchema = z.object({
  body: z.object({
    code: z.string().trim().min(4, 'FY code is required (e.g. FY27-28)'),
    start_date: z.string().min(10),
    end_date: z.string().min(10),
    set_active: z.boolean().optional(),
  }),
});

systemRouter.get('/settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [settingsRes, fyRes, dbStatsRes, tableCountRes] = await Promise.all([
      query("SELECT setting_key, setting_value, updated_at FROM business_settings WHERE setting_key = 'business_profile'"),
      query('SELECT id, code, start_date, end_date, is_active FROM financial_years ORDER BY start_date DESC'),
      query(`
        SELECT
          current_database() AS database_name,
          pg_database_size(current_database())::bigint AS size_bytes,
          (SELECT count(*)::int FROM trips) AS trips_count,
          (SELECT count(*)::int FROM parties) AS parties_count,
          (SELECT count(*)::int FROM vehicle_owners) AS owners_count,
          (SELECT count(*)::int FROM payments) AS payments_count,
          (SELECT count(*)::int FROM bills) AS bills_count,
          (SELECT count(*)::int FROM documents) AS documents_count
      `),
      query("SELECT count(*)::int AS tables_count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"),
    ]);

    const storageDir = config.storage.dir;
    let storageWritable = false;
    try {
      fs.accessSync(storageDir, fs.constants.W_OK);
      storageWritable = true;
    } catch {
      storageWritable = false;
    }

    res.json({
      success: true,
      data: {
        businessProfile: settingsRes.rows[0]?.setting_value || {
          company_name: 'Shri Sanwariya Road Lines',
          tagline: '',
          address: '',
          phone: '',
          email: '',
          gstin: '',
          pan: '',
        },
        financialYears: fyRes.rows,
        database: {
          ...dbStatsRes.rows[0],
          size_bytes: Number(dbStatsRes.rows[0]?.size_bytes || 0),
          tables_count: tableCountRes.rows[0]?.tables_count || 0,
        },
        storage: {
          dir: storageDir,
          writable: storageWritable,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

systemRouter.put(
  '/settings/business-profile',
  validateRequest(businessProfileSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const actorId = (req as any).user.id;
      const existing = await query("SELECT id, setting_value FROM business_settings WHERE setting_key = 'business_profile'");
      const { rows } = await query(
        `INSERT INTO business_settings (setting_key, setting_value, description, updated_by, updated_at)
         VALUES ('business_profile', $1::jsonb, 'Company identity used in headers and bill templates', $2, now())
         ON CONFLICT (setting_key)
         DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_by = EXCLUDED.updated_by, updated_at = now()
         RETURNING id, setting_value, updated_at`,
        [JSON.stringify(req.body), actorId]
      );
      await createAudit({
        entityType: 'BUSINESS_SETTINGS',
        entityId: rows[0].id,
        action: existing.rows.length > 0 ? 'UPDATE' : 'CREATE',
        previousState: existing.rows[0]?.setting_value || null,
        newState: rows[0].setting_value,
        userId: actorId,
      });
      res.json({ success: true, data: rows[0].setting_value });
    } catch (err) {
      next(err);
    }
  }
);

systemRouter.post(
  '/financial-years',
  validateRequest(createFySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { code, start_date, end_date, set_active } = req.body;
      if (new Date(end_date) < new Date(start_date)) {
        throw new AppError('VALIDATION_ERROR', 'End date must be on or after start date.', 422);
      }
      const actorId = (req as any).user.id;
      const created = await withTransaction(async (client) => {
        if (set_active) {
          await client.query('UPDATE financial_years SET is_active = false, updated_at = now() WHERE is_active = true');
        }
        const { rows } = await client.query(
          `INSERT INTO financial_years (code, start_date, end_date, is_active)
           VALUES ($1, $2, $3, $4)
           RETURNING id, code, start_date, end_date, is_active`,
          [code, start_date, end_date, Boolean(set_active)]
        );
        await createAudit(
          { entityType: 'FINANCIAL_YEAR', entityId: rows[0].id, action: 'CREATE', newState: rows[0], userId: actorId },
          client
        );
        return rows[0];
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

systemRouter.post('/financial-years/:id/activate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    if (!UUID_REGEX.test(id)) {
      throw new AppError('VALIDATION_ERROR', 'Invalid financial year ID format.', 400);
    }
    const actorId = (req as any).user.id;
    const activated = await withTransaction(async (client) => {
      const check = await client.query('SELECT id, code, is_active FROM financial_years WHERE id = $1', [id]);
      if (check.rows.length === 0) throw new AppError('NOT_FOUND', 'Financial year not found', 404);
      await client.query('UPDATE financial_years SET is_active = false, updated_at = now() WHERE is_active = true');
      const { rows } = await client.query(
        'UPDATE financial_years SET is_active = true, updated_at = now() WHERE id = $1 RETURNING id, code, start_date, end_date, is_active',
        [id]
      );
      await createAudit(
        { entityType: 'FINANCIAL_YEAR', entityId: id, action: 'ACTIVATE', newState: rows[0], userId: actorId },
        client
      );
      return rows[0];
    });
    res.json({ success: true, data: activated });
  } catch (err) {
    next(err);
  }
});

systemRouter.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.max(1, Math.min(Number(req.query.limit) || 50, 200));
    const entityType = (req.query.entity_type as string) || '';
    const params: any[] = [];
    let where = '';
    if (entityType) {
      params.push(entityType);
      where = `WHERE a.entity_type = $${params.length}`;
    }
    params.push(limit);
    const { rows } = await query(
      `SELECT a.id, a.action_type, a.module_name, a.entity_type, a.entity_id,
              a.entity_reference, a.event_time, a.before_state, a.after_state, a.reason,
              u.name AS actor_name, u.role AS actor_role
       FROM audit_events a
       LEFT JOIN users u ON a.actor_user_id = u.id
       ${where}
       ORDER BY a.event_time DESC
       LIMIT $${params.length}`,
      params
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});
