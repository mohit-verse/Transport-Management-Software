import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/rbac';
import { validateRequest } from '../../middlewares/validate';
import * as syncService from './sync.service';

export const syncRouter = Router();

syncRouter.use(authenticate);

const scheduleSchema = z.object({
  body: z.object({
    auto_sync_enabled: z.boolean().optional(),
    auto_sync_time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:MM (24-hour) format')
      .optional(),
    catch_up_on_boot: z.boolean().optional(),
    retry_on_failure: z.boolean().optional(),
    retention_count: z.number().int().min(1).max(365).optional(),
    retention_days: z.number().int().min(1).max(3650).optional(),
  }),
});

const configSchema = z.object({
  body: z.object({
    r2_account_id: z.string().trim().max(128).optional(),
    r2_bucket_name: z
      .string()
      .trim()
      .max(128)
      .regex(/^[a-z0-9.-]*$/i, 'Bucket name contains invalid characters')
      .optional(),
    hosted_db_configured: z.boolean().optional(),
  }),
});

syncRouter.get('/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await syncService.getSyncStatus(req.user?.role);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

syncRouter.post('/now', requireRole(['OWNER']), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const run = await syncService.runManualSync('MANUAL');
    res.json({ success: true, data: run });
  } catch (err) {
    next(err);
  }
});

syncRouter.get('/r2-backups', requireRole(['OWNER']), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const backups = await syncService.listR2Backups();
    res.json({ success: true, data: backups });
  } catch (err) {
    next(err);
  }
});

syncRouter.get('/local-backup', requireRole(['OWNER']), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { filename, buffer } = await syncService.createLocalBackupSnapshot();
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

syncRouter.post(
  '/schedule',
  requireRole(['OWNER']),
  validateRequest(scheduleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await syncService.updateSyncSchedule(req.body);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

syncRouter.post(
  '/config',
  requireRole(['OWNER']),
  validateRequest(configSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await syncService.updateSyncConfig(req.body);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);
