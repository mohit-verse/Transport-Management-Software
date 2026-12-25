import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/rbac';
import { validateRequest } from '../../middlewares/validate';
import { query } from '../../db';
import { AppError } from '../../errors/AppError';
import { createAudit } from '../../utils/audit';
import { hashPassword } from '../auth/auth.service';

export const usersRouter = Router();
usersRouter.use(authenticate, requireRole(['OWNER']));

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const assertUuid = (id: string) => {
  if (!UUID_REGEX.test(id)) {
    throw new AppError('VALIDATION_ERROR', 'Invalid user ID format.', 400);
  }
};

const createUserSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(150),
    mobile_number: z.string().trim().min(10, 'Enter a valid 10-digit mobile number').max(20),
    role: z.enum(['OWNER', 'STAFF', 'CA']),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  }),
});

const updateUserSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(150).optional(),
    mobile_number: z.string().trim().min(10).max(20).optional(),
    role: z.enum(['OWNER', 'STAFF', 'CA']).optional(),
  }),
});

const resetPasswordSchema = z.object({
  body: z.object({
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  }),
});

const statusSchema = z.object({
  body: z.object({
    is_active: z.boolean(),
  }),
});

usersRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { rows } = await query(
      `SELECT id, name, mobile_number, role, is_active, last_login_at, created_at, updated_at
       FROM users
       ORDER BY created_at ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/', validateRequest(createUserSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, mobile_number, role, password } = req.body;
    const dup = await query('SELECT id FROM users WHERE mobile_number = $1', [mobile_number]);
    if (dup.rows.length > 0) {
      throw new AppError('CONFLICT', 'A user with this mobile number already exists.', 409);
    }
    const passwordHash = await hashPassword(password);
    const { rows } = await query(
      `INSERT INTO users (name, mobile_number, role, password_hash, is_active)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id, name, mobile_number, role, is_active, last_login_at, created_at, updated_at`,
      [name, mobile_number, role, passwordHash]
    );
    await createAudit({
      entityType: 'USER',
      entityId: rows[0].id,
      action: 'CREATE',
      newState: rows[0],
      userId: (req as any).user.id,
    });
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/:id', validateRequest(updateUserSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    assertUuid(id);
    const { rows: existingRows } = await query(
      'SELECT id, name, mobile_number, role, is_active FROM users WHERE id = $1',
      [id]
    );
    if (existingRows.length === 0) throw new AppError('NOT_FOUND', 'User not found', 404);
    const existing = existingRows[0];

    if (req.body.mobile_number && req.body.mobile_number !== existing.mobile_number) {
      const dup = await query('SELECT id FROM users WHERE mobile_number = $1 AND id <> $2', [req.body.mobile_number, id]);
      if (dup.rows.length > 0) {
        throw new AppError('CONFLICT', 'A user with this mobile number already exists.', 409);
      }
    }

    const nextRole = req.body.role ?? existing.role;
    if (existing.role === 'OWNER' && nextRole !== 'OWNER') {
      const owners = await query("SELECT count(*)::int AS c FROM users WHERE role = 'OWNER' AND is_active = true");
      if (owners.rows[0].c <= 1) {
        throw new AppError('BUSINESS_RULE_VIOLATION', 'Cannot demote the last active Owner account.', 422);
      }
    }

    const { rows } = await query(
      `UPDATE users
       SET name = COALESCE($2, name),
           mobile_number = COALESCE($3, mobile_number),
           role = COALESCE($4, role),
           updated_at = now()
       WHERE id = $1
       RETURNING id, name, mobile_number, role, is_active, last_login_at, created_at, updated_at`,
      [id, req.body.name ?? null, req.body.mobile_number ?? null, req.body.role ?? null]
    );
    await createAudit({
      entityType: 'USER',
      entityId: id,
      action: 'UPDATE',
      previousState: existing,
      newState: rows[0],
      userId: (req as any).user.id,
    });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/:id/status', validateRequest(statusSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    assertUuid(id);
    const actorId = (req as any).user.id;
    const { is_active } = req.body;

    if (id === actorId && !is_active) {
      throw new AppError('BUSINESS_RULE_VIOLATION', 'You cannot deactivate your own active account.', 422);
    }

    const { rows: existingRows } = await query(
      'SELECT id, name, mobile_number, role, is_active FROM users WHERE id = $1',
      [id]
    );
    if (existingRows.length === 0) throw new AppError('NOT_FOUND', 'User not found', 404);
    const existing = existingRows[0];

    if (existing.role === 'OWNER' && existing.is_active && !is_active) {
      const owners = await query("SELECT count(*)::int AS c FROM users WHERE role = 'OWNER' AND is_active = true");
      if (owners.rows[0].c <= 1) {
        throw new AppError('BUSINESS_RULE_VIOLATION', 'Cannot deactivate the last active Owner account.', 422);
      }
    }

    const { rows } = await query(
      `UPDATE users SET is_active = $2, updated_at = now() WHERE id = $1
       RETURNING id, name, mobile_number, role, is_active, last_login_at, created_at, updated_at`,
      [id, is_active]
    );
    await createAudit({
      entityType: 'USER',
      entityId: id,
      action: is_active ? 'ACTIVATE' : 'DEACTIVATE',
      previousState: existing,
      newState: rows[0],
      userId: actorId,
    });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/:id/reset-password', validateRequest(resetPasswordSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    assertUuid(id);
    const { rows: existingRows } = await query('SELECT id, name, role FROM users WHERE id = $1', [id]);
    if (existingRows.length === 0) throw new AppError('NOT_FOUND', 'User not found', 404);

    const passwordHash = await hashPassword(req.body.password);
    await query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [id, passwordHash]);
    await createAudit({
      entityType: 'USER',
      entityId: id,
      action: 'PASSWORD_RESET',
      newState: { reset: true },
      userId: (req as any).user.id,
    });
    res.json({ success: true, data: { id, message: 'Password reset successfully.' } });
  } catch (err) {
    next(err);
  }
});
