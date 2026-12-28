import { Request, Response } from 'express';
import { AppError } from '../../errors/AppError';
import { logger } from '../../utils/logger';
import { getDashboardData } from './dashboard.service';

export const getDashboard = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const query = req.query;

    const dashboardData = await getDashboardData(user, query);

    res.json({
      success: true,
      data: dashboardData,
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
    logger.error({ err: error }, 'Dashboard error');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to load dashboard data.',
      },
    });
  }
};
