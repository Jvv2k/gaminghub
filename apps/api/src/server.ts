import { createApp } from './app.js';
import { env } from './config/env.js';
import { hybridMatchSyncService } from './modules/esports/esports.routes.js';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`[GamingHub API] Listening on http://localhost:${env.PORT}`);

  const intervalMs = env.ESPORTS_SYNC_INTERVAL_MINUTES * 60 * 1000;
  setInterval(() => {
    hybridMatchSyncService.syncAll().catch((err) => {
      console.error('[GamingHub Sync] Background sync error:', err);
    });
  }, intervalMs).unref();
});
