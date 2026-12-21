import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/rbac';
import * as syncService from './sync.service';

export const syncRouter = Router();

syncRouter.use(authenticate);

syncRouter.get('/status', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await syncService.getSyncStatus();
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

syncRouter.get('/local-backup', requireRole(['OWNER']), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { filename, buffer } = await syncService.createLocalBackupSnapshot();
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

syncRouter.post('/schedule', requireRole(['OWNER']), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await syncService.updateSyncSchedule(req.body || {});
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

syncRouter.post('/config', requireRole(['OWNER']), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await syncService.updateSyncConfig(req.body || {});
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});
