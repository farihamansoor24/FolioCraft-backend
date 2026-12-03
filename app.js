import cors from 'cors';
import express from 'express';
import { UPLOADS_DIR } from './middleware/uploadMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import resumeRoutes from './routes/resumeRoutes.js';

/**
 * Create and configure the Express API application.
 * Exported separately so it can run standalone via backend/server.js
 * or mount inside the unified preview server.
 */
export function createBackendApp({ mountNotFound = true } = {}) {
  const app = express();

  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173,http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (process.env.APP_URL) {
    allowedOrigins.push(process.env.APP_URL.trim());
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin / non-browser requests or explicitly allowed origins
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve locally stored fallback profile images when Cloudinary credentials are not configured
  app.use('/uploads', express.static(UPLOADS_DIR));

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
