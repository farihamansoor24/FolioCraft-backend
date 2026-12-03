import 'dotenv/config';
import { createBackendApp } from './app.js';
import { connectDatabase } from './config/db.js';

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  await connectDatabase();

  const app = createBackendApp({ mountNotFound: true });

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`[Server] FolioCraft API running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Failed to start backend:', err);
  process.exit(1);
});
