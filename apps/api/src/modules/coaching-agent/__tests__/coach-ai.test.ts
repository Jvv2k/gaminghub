import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../../../app.js';

describe('Coach IA API (Practice Codes, Quick Routines, Tactical Chat & Screenshot Analysis)', () => {
  const app = createApp();

  it('returns game-specific practice codes and quick prompts for Fortnite and R6 Siege', async () => {
    const fnRes = await request(app).get('/api/v1/coaching/practice-codes?game_slug=fortnite&locale=es');
    expect(fnRes.status).toBe(200);
    expect(fnRes.body.free_daily_chat_limit).toBe(5);
    expect(fnRes.body.codes[0].code).toContain('2424-4344-7824');
    expect(fnRes.body.quick_prompts.length).toBeGreaterThanOrEqual(3);

    const r6Res = await request(app).get(
      '/api/v1/coaching/practice-codes?game_slug=rainbow-six-siege&locale=es',
    );
    expect(r6Res.status).toBe(200);
    expect(r6Res.body.codes.length).toBeGreaterThanOrEqual(2);
  });

  it('generates Warmup Express 15m and Anti-Tilt 10m routines with practice codes', async () => {
    const warmup = await request(app).post('/api/v1/coaching/quick-routine').send({
      game_slug: 'fortnite',
      game_name: 'Fortnite',
      mode: 'warmup_15',
      target_role: 'Fragger',
      current_rank: 'Elite',
      target_rank: 'Unreal',
      locale: 'es',
    });
    expect(warmup.status).toBe(200);
    expect(warmup.body.routine.available_minutes).toBe(15);
    expect(warmup.body.routine.exercises.length).toBe(3);

    const antiTilt = await request(app).post('/api/v1/coaching/quick-routine').send({
      game_slug: 'valorant',
      game_name: 'Valorant',
      mode: 'anti_tilt_10',
      target_role: 'Duelist',
      locale: 'es',
    });
    expect(antiTilt.status).toBe(200);
    expect(antiTilt.body.routine.available_minutes).toBe(10);
  });

  it('answers tactical questions and analyzes attached scoreboard screenshots', async () => {
    const textChat = await request(app).post('/api/v1/coaching/chat').send({
      game_slug: 'rainbow-six-siege',
      game_name: 'Rainbow Six Siege',
      message: '¿Cómo mejorar mis quick-peeks en Clubhouse?',
      locale: 'es',
    });
    expect(textChat.status).toBe(200);
    expect(textChat.body.answer.action_bullets.length).toBe(3);

    const visionChat = await request(app).post('/api/v1/coaching/chat').send({
      game_slug: 'valorant',
      game_name: 'Valorant',
      message: 'Analiza mi scoreboard',
      image_base64: 'dGVzdC1zY3JlZW5zaG90',
      mime_type: 'image/png',
      locale: 'es',
    });
    expect(visionChat.status).toBe(200);
    expect(visionChat.body.answer.reply.length).toBeGreaterThan(20);
    expect(visionChat.body.answer.action_bullets.length).toBe(3);
  });
});
