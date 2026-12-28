import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { loginHandler, meHandler } from './auth.controller';
import { authenticate } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { z } from 'zod';

export const authRouter = Router();

const loginSchema = z.object({
  body: z.object({
    mobile_number: z.string().min(10).max(20),
    password: z.string().min(1).max(256),
  }),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // Throttle repeated failed attempts per IP
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many failed login attempts. Please try again after 15 minutes.',
    },
  },
});

authRouter.post('/login', loginLimiter, validateRequest(loginSchema), loginHandler);
authRouter.get('/me', authenticate, meHandler);
