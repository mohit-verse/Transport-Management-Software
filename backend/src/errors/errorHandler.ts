import { Request, Response, NextFunction } from 'express';
import { AppError } from './AppError';
import { logger } from '../utils/logger';

export const errorHandler = (err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ err }, err.message);
    } else {
      logger.warn({ err }, err.message);
    }

    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        fields: err.fields,
      },
    });
  }

  // Handle malformed JSON request bodies from express.json()
  if (
    err instanceof SyntaxError &&
    (err as any).status === 400 &&
    'body' in err
  ) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON request body.',
      },
    });
  }

  // Handle postgres errors gracefully without exposing raw queries
  if ((err as any).code && typeof (err as any).code === 'string') {
    logger.error({ err, pgCode: (err as any).code }, 'Database constraint violation');

    const isConstraint = ['23505', '23514', '23503'].includes((err as any).code);
    if (isConstraint) {
      return res.status(422).json({
        success: false,
        error: {
          code: 'CONSTRAINT_VIOLATION',
          message: 'A database constraint was violated.',
        },
      });
    }

    if (['22P02', '22007', '22008'].includes((err as any).code)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid identifier, date, or input format.',
        },
      });
    }
  }

  // Fallback
  logger.error({ err }, 'Unhandled internal server error');
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred.',
    },
  });
};
