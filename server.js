import 'dotenv/config';
import { createBackendApp } from './app.js';
import { connectDatabase } from './config/db.js';

const PORT = Number(process.env.PORT || 5000);

let dbConnected = false;
let appInstance = null;

async function getApp() {
  if (!dbConnected) {
    await connectDatabase();
    dbConnected = true;
  }

  if (!appInstance) {
    appInstance = createBackendApp({ mountNotFound: true });
  }

  return appInstance;
}

// Local development ke liye server start karein
if (!process.env.VERCEL) {
  getApp()
    .then((app) => {
      app.listen(PORT, '0.0.0.0', () => {
        console.info(`[Server] FolioCraft API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[Server] Failed to start backend:', err);
      process.exit(1);
    });
}

// Vercel serverless handler
export default async function handler(req, res) {
  const app = await getApp();
  return app(req, res);
}