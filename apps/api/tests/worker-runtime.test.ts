import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env, hydrateRuntimeEnv } from '../src/config/env.js';

describe('Cloudflare Workers Runtime Readiness', () => {
  const originalSnapshot = { ...env };

  afterEach(() => {
    Object.assign(env, originalSnapshot);
  });

  it('hydrates Cloudflare Worker env bindings cleanly and ignores blank secret placeholders', () => {
    const hydrated = hydrateRuntimeEnv({
      NODE_ENV: 'test',
      AI_PROVIDER: 'fallback',
      SUPABASE_URL: 'https://tsyrwhmwfydnubzbzodk.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
      GEMINI_API_KEY: '   ',
      REVENUECAT_WEBHOOK_SECRET: 'rc_secret_123',
    });

    expect(hydrated.AI_PROVIDER).toBe('fallback');
    expect(hydrated.SUPABASE_URL).toBe('https://tsyrwhmwfydnubzbzodk.supabase.co');
    expect(hydrated.GEMINI_API_KEY).toBeUndefined();
    expect(hydrated.REVENUECAT_WEBHOOK_SECRET).toBe('rc_secret_123');
    expect(env.REVENUECAT_WEBHOOK_SECRET).toBe('rc_secret_123');
  });

  it('exposes runtime metadata on GET /health for Worker and Node verification', async () => {
    const app = createApp();
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(['node', 'cloudflare-workers']).toContain(res.body.runtime);
  });
});
