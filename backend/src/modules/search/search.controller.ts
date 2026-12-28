import { Request, Response } from 'express';
import { AppError } from '../../errors/AppError';
import { logger } from '../../utils/logger';
import { globalSearch } from './search.service';

const MAX_SEARCH_QUERY_LENGTH = 100;

export const search = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const rawQ = req.query.q;
    if (rawQ !== undefined && typeof rawQ !== 'string') {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_QUERY',
          message: 'Search query must be a string.',
        },
      });
      return;
    }

    const q = (rawQ ?? '').trim();
    if (q.length > MAX_SEARCH_QUERY_LENGTH) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_QUERY',
          message: `Search query must not exceed ${MAX_SEARCH_QUERY_LENGTH} characters.`,
        },
      });
      return;
    }

    const results = await globalSearch(user, q);

    res.json({
      success: true,
      data: results,
    });
  } catch (error: any) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message,
        },
      });
      return;
    }
    logger.error({ err: error }, 'Search error');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to perform search.',
      },
    });
  }
};
