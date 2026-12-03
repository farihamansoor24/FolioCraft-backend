import 'dotenv/config';
import { createBackendApp } from './app.js';
import { connectDatabase } from './config/db.js';

const PORT = Number(process.env.PORT || 5000);
const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

const app = createBackendApp({ mountNotFound: true });

if (!isVercel) {
  connectDatabase()
    .then(() => {
      app.listen(PORT, '0.0.0.0', () => {
        console.info(`[Server] FolioCraft API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[Server] Failed to start backend:', err);
      process.exit(1);
    });
}

export default app;
