import cors from 'cors';
import express from 'express';
import { connectDatabase } from './config/db.js';
import { ensureUploadsDir } from './middleware/uploadMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import resumeRoutes from './routes/resumeRoutes.js';

function cleanOrigin(value) {
  if (!value || typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim().replace(/\/+$/, '');
}

const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://foliocraft-frontend-kappa.vercel.app',
];

const VERCEL_PREVIEW_ORIGIN_REGEX = /^https:\/\/foliocraft-frontend(?:-[a-z0-9-]+)?\.vercel\.app$/;

/**
 * Create and configure the Express API application.
 * Exported separately so it can run standalone via backend/server.js,
 * as a Vercel serverless handler, or inside the unified preview server.
 */
export function createBackendApp({ mountNotFound = true } = {}) {
  const app = express();

  const envOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map(cleanOrigin)
    .filter(Boolean);

  const allowedOrigins = new Set([...DEFAULT_ORIGINS, ...envOrigins]);

  if (process.env.APP_URL) {
    const cleanedAppUrl = cleanOrigin(process.env.APP_URL);
    if (cleanedAppUrl) allowedOrigins.add(cleanedAppUrl);
  }

  const corsOptions = {
    origin: (origin, callback) => {
      // Allow same-origin / non-browser requests or explicitly allowlisted origins
      if (!origin) {
        return callback(null, true);
      }
      const normalized = cleanOrigin(origin);
      if (allowedOrigins.has(normalized) || VERCEL_PREVIEW_ORIGIN_REGEX.test(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Ensure DB connection is ready on serverless cold starts
  app.use('/api', async (_req, _res, next) => {
    try {
      await connectDatabase();
      next();
    } catch (err) {
      next(err);
    }
  });

  // Serve locally stored fallback profile images when Cloudinary credentials are not configured
  app.use('/uploads', (req, res, next) => {
    try {
      const dir = ensureUploadsDir();
      return express.static(dir)(req, res, next);
    } catch {
      return next();
    }
  });

  if (mountNotFound) {
    app.get('/', (_req, res) => {
      res.status(200).json({ ok: true, service: 'FolioCraft API' });
    });
  }

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/resumes', resumeRoutes);

  if (mountNotFound) {
    app.use('/api', notFoundHandler);
  }
  app.use(errorHandler);

  return app;
}
