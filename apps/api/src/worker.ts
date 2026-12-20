import { httpServerHandler } from 'cloudflare:node';
import { createApp } from './app.js';
import { setCloudflareAiBinding } from './config/cloudflare-ai.js';
import { hydrateRuntimeEnv } from './config/env.js';
import { HybridMatchSyncService } from './modules/esports/match-sync.service.js';

export type WorkerEnvBindings = Record<string, unknown>;

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException?(): void;
}

interface WorkerScheduledController {
  cron: string;
  scheduledTime: number;
}

const WORKER_EXPRESS_PORT = 8080;

const app = createApp();
app.listen(WORKER_EXPRESS_PORT);

const expressHandler = httpServerHandler({ port: WORKER_EXPRESS_PORT });

function syncWorkerBindings(cfEnv: WorkerEnvBindings): void {
  hydrateRuntimeEnv(cfEnv);
  setCloudflareAiBinding(cfEnv.AI);
}

export default {
  async fetch(
    request: Request,
    cfEnv: WorkerEnvBindings,
    ctx: WorkerExecutionContext,
  ): Promise<Response> {
    syncWorkerBindings(cfEnv);
    return expressHandler.fetch(request, cfEnv, ctx);
  },

  async scheduled(
    _controller: WorkerScheduledController,
    cfEnv: WorkerEnvBindings,
    ctx: WorkerExecutionContext,
  ): Promise<void> {
    syncWorkerBindings(cfEnv);
    const syncService = HybridMatchSyncService.createFromEnv();
    ctx.waitUntil(
      syncService.syncAll().catch((err) => {
        console.error('[GamingHub Worker Cron] Match sync error:', err);
      }),
    );
  },
};
