import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { getCloudflareAiBinding, setCloudflareAiBinding } from '../src/config/cloudflare-ai.js';
import { env, hydrateRuntimeEnv } from '../src/config/env.js';
import {
  CloudflareAiLanguageModelProvider,
  extractJsonFromLlmText,
} from '../src/modules/coaching-agent/cloudflare-ai.provider.js';

describe('Cloudflare Workers Runtime Readiness', () => {
  const originalSnapshot = { ...env };

  afterEach(() => {
    Object.assign(env, originalSnapshot);
    setCloudflareAiBinding(null);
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

  it('extracts JSON from fenced LLM replies and wires Cloudflare AI binding cleanly', async () => {
    const parsed = extractJsonFromLlmText('```json\n{"reply":"Usa humo en mid","action_bullets":["1","2","3"]}\n```') as {
      reply: string;
    };
    expect(parsed.reply).toBe('Usa humo en mid');

    const mockAi = {
      run: async () => ({
        response: '{"plan_title":"Valorant AI Plan","coach_summary":"Focus","detected_weaknesses":["peeks"],"exercises":[]}',
      }),
    };
    setCloudflareAiBinding(mockAi);
    expect(getCloudflareAiBinding()).not.toBeNull();

    const provider = new CloudflareAiLanguageModelProvider(getCloudflareAiBinding(), '@cf/meta/llama-3.3-70b-instruct-fp8-fast');
    expect(provider.isConfigured()).toBe(true);
  });

  it('exposes runtime metadata on GET /health for Worker and Node verification', async () => {
    const app = createApp();
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(['node', 'cloudflare-workers']).toContain(res.body.runtime);
  });

  it('validates beta tester applications and exposes founder beta status', async () => {
    const app = createApp();
    const statusRes = await request(app).get('/api/v1/beta/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.founder_cap).toBe(14);

    const invalidRes = await request(app).post('/api/v1/beta/apply').send({
      email: 'not-an-email',
      gamertag: 'a',
    });
    expect(invalidRes.status).toBe(400);
  });

  it('exposes live Steam OpenID 2.0 OAuth provider and redirects cleanly', async () => {
    const app = createApp();
    const providersRes = await request(app).get('/api/v1/oauth/providers');
    expect(providersRes.status).toBe(200);
    const steam = providersRes.body.providers.find(
      (p: { id: string }) => p.id === 'steam',
    );
    expect(steam?.oauth_ready).toBe(true);

    const startRes = await request(app).get('/api/v1/oauth/steam/start');
    expect(startRes.status).toBe(302);
    expect(startRes.headers.location).toContain('https://steamcommunity.com/openid/login');

    const ids = providersRes.body.providers.map((p: { id: string }) => p.id);
    expect(ids).toEqual(
      expect.arrayContaining(['steam', 'discord', 'twitch', 'battlenet', 'x', 'youtube', 'riot', 'epic']),
    );

    for (const provider of ['discord', 'twitch', 'battlenet', 'x', 'youtube', 'riot', 'epic']) {
      const res = await request(app).get(`/api/v1/oauth/${provider}/start`);
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain(`provider=${provider}`);
    }
  });
});
