import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { getCloudflareAiBinding } from './config/cloudflare-ai.js';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { betaRouter } from './modules/beta/beta.routes.js';
import { coachingRouter } from './modules/coaching-agent/coaching.routes.js';
import { competitiveSettingsRouter } from './modules/competitive-settings/settings.routes.js';
import { esportsRouter } from './modules/esports/esports.routes.js';
import { gamesRouter } from './modules/games/games.routes.js';
import { legalRouter } from './modules/legal/legal.routes.js';
import { OPENAPI_DOCUMENT } from './modules/legal/openapi.js';
import { moderationRouter } from './modules/moderation/moderation.routes.js';
import { oauthRouter } from './modules/oauth/oauth.routes.js';
import { profileRouter } from './modules/profile/profile.routes.js';
import { scrimmagesRouter } from './modules/scrimmages/scrimmages.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json({ limit: '8mb' }));

  if (env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const startedAt = Date.now();
      res.on('finish', () => {
        console.log(
          JSON.stringify({
            service: 'gaminghub-api',
            method: req.method,
            path: req.originalUrl,
            status: res.statusCode,
            duration_ms: Date.now() - startedAt,
          }),
        );
      });
      next();
    });
  }

  const isCloudflareWorker =
    typeof globalThis === 'object' && 'WebSocketPair' in globalThis;

  if (!isCloudflareWorker) {
    app.use(
      '/api',
      rateLimit({
        windowMs: 60 * 1000,
        max: 120,
        standardHeaders: true,
        legacyHeaders: false,
        validate: { xForwardedForHeader: false },
      }),
    );
  }

  app.get('/health', (_req, res) => {
    const runtime = isCloudflareWorker ? 'cloudflare-workers' : 'node';
    const activeAiProvider = env.GEMINI_API_KEY
      ? 'gemini'
      : getCloudflareAiBinding()
        ? 'cloudflare-workers-ai'
        : env.AI_PROVIDER;
    res.json({
      service: 'gaminghub-api',
      status: 'ok',
      runtime,
      ai_provider: activeAiProvider,
      ai_live: Boolean(env.GEMINI_API_KEY || env.OPENAI_API_KEY || getCloudflareAiBinding()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/beta', betaRouter);
  app.use('/api/v1/oauth', oauthRouter);
  app.use('/api/v1/games', gamesRouter);
  app.use('/api/v1/profile', profileRouter);
  app.use('/api/v1/esports', esportsRouter);
  app.use('/api/v1/settings', competitiveSettingsRouter);
  app.use('/api/v1/scrimmages', scrimmagesRouter);
  app.use('/api/v1/coaching', coachingRouter);
  app.use('/api/v1/moderation', moderationRouter);
  app.use('/legal', legalRouter);
  app.get('/riot.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8');
    if (env.RIOT_VERIFICATION_TOKEN) {
      res.send(env.RIOT_VERIFICATION_TOKEN.trim());
      return;
    }
    res.status(404).send('RIOT_VERIFICATION_TOKEN not configured yet');
  });
  app.get('/api/docs/openapi.json', (_req, res) => {
    res.json(OPENAPI_DOCUMENT);
  });

  app.use(errorHandler);

  return app;
}
