import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { query } from '../db';
import { AppError } from '../errors/AppError';

export interface AuthUser {
  id: string;
  role: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('UNAUTHENTICATED', 'Missing or invalid authentication token.', 401));
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || !parts[1]) {
    return next(new AppError('UNAUTHENTICATED', 'Missing or invalid authentication token.', 401));
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] }) as AuthUser;
    if (!decoded?.id || !UUID_REGEX.test(decoded.id)) {
      return next(new AppError('UNAUTHENTICATED', 'Invalid or expired token.', 401));
    }

    // Verify account is still active and read authoritative role from DB
    const { rows } = await query(
      'SELECT id, role, is_active FROM users WHERE id = $1',
      [decoded.id]
    );
    if (rows.length === 0) {
      return next(new AppError('UNAUTHENTICATED', 'Invalid or expired token.', 401));
    }
    if (!rows[0].is_active) {
      return next(new AppError('FORBIDDEN', 'Account is deactivated.', 403));
    }

    req.user = { id: rows[0].id, role: rows[0].role };
    next();
  } catch {
    return next(new AppError('UNAUTHENTICATED', 'Invalid or expired token.', 401));
  }
};
