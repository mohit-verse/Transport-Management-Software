import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { logger } from './utils/logger';
import { errorHandler } from './errors/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { healthRouter } from './modules/health/health.routes';
import { syncRouter } from './modules/sync/sync.routes';
import { usersRouter } from './modules/users/users.routes';
import { systemRouter } from './modules/system/system.routes';

import { config } from './config';

export const app = express();

// Security middleware
if (config.env === 'production') {
  app.set('trust proxy', 1);
}
app.disable('x-powered-by');
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'self'", 'blob:'],
        frameSrc: ["'self'", 'blob:'],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'self'"],
      },
    },
  })
);

const TAURI_DESKTOP_ORIGINS = [
  'http://tauri.localhost',
  'https://tauri.localhost',
  'tauri://localhost',
];

const allowedOrigins = config.corsOrigin === '*'
  ? '*'
  : Array.from(
      new Set([
        ...config.corsOrigin.split(',').map((o) => o.trim()).filter(Boolean),
        ...TAURI_DESKTOP_ORIGINS,
      ])
    );

app.use(
  cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Request logging
app.use(pinoHttp({ logger, autoLogging: false })); // customize as needed for prod

// Rate limiting foundation
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

import { partiesRouter } from './modules/parties/parties.routes';
import { ownersRouter } from './modules/vehicle-owners/owners.routes';
import { mvRouter } from './modules/market-vehicles/mv.routes';
import { ofRouter } from './modules/own-fleet/of.routes';
import { tripsRouter } from './modules/trips/trips.routes';
import { documentsRouter } from './modules/documents/documents.routes';
import { paymentsRouter } from './modules/payments/payments.routes';
import { billsRouter } from './modules/bills/bills.routes';
import { reportsRouter } from './modules/reports/reports.routes';
import dashboardRouter from './modules/dashboard/dashboard.routes';
import searchRouter from './modules/search/search.routes';
import { otherBusinessRouter } from './modules/other-business/other-business.routes';
import { financialYearsRouter } from './modules/financial-years/financial-years.routes';
import { dynamicFieldsRouter } from './modules/bill-templates/dynamic-fields.routes';
import { billTemplatesRouter } from './modules/bill-templates/bill-templates.routes';
import { numberingSeriesRouter } from './modules/numbering-series/numbering-series.routes';

// Routes
app.use('/api/health', healthRouter);
app.use('/api/sync', syncRouter);
app.use('/api/users', usersRouter);
app.use('/api/system', systemRouter);
app.use('/api/auth', authRouter);
app.use('/api/parties', partiesRouter);
app.use('/api/vehicle-owners', ownersRouter);
app.use('/api/market-vehicles', mvRouter);
app.use('/api/own-fleet', ofRouter);
app.use('/api/trips', tripsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/bills', billsRouter);
app.use('/api/financial-years', financialYearsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/search', searchRouter);
app.use('/api/other-business-categories', otherBusinessRouter);
app.use('/api/dynamic-fields', dynamicFieldsRouter);
app.use('/api/bill-templates', billTemplatesRouter);
app.use('/api/numbering-series', numberingSeriesRouter);

// Serve built frontend bundle for single-app / Tauri local runtime
const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(path.join(frontendDistDir, 'index.html'))) {
  app.use(
    '/assets',
    express.static(path.join(frontendDistDir, 'assets'), {
      maxAge: '365d',
      immutable: true,
    })
  );
  app.use(
    express.static(frontendDistDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(path.join(frontendDistDir, 'index.html'));
    }
    return next();
  });
}

// 404 handler
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource could not be found.',
    },
  });
});

// Centralized error handler
app.use(errorHandler);
