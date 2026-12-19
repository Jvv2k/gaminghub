import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { CoachingAgentService } from '../src/modules/coaching-agent/coaching.service.js';
import type { LanguageModelProvider } from '../src/modules/coaching-agent/provider.interface.js';

describe('GamingHub API', () => {
  const app = createApp();

  it('responds with healthy status on GET /health', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.service).toBe('gaminghub-api');
    expect(response.body.status).toBe('ok');
  });

  it('generates a structured routine using deterministic fallback when no LLM API key is set', async () => {
    const response = await request(app).post('/api/v1/coaching/routines/preview').send({
      game_slug: 'rocket-league',
      target_role: 'Striker',
      available_minutes: 45,
      focus_areas: ['first_touch', 'boost_management'],
    });

    expect(response.status).toBe(200);
    expect(response.body.routine.generation_source).toBe('deterministic_fallback');
    expect(response.body.routine.exercises.length).toBeGreaterThanOrEqual(3);
    expect(response.body.routine.plan_title).toContain('Rocket League');
  });

  it('returns 400 validation error for invalid routine request payload', async () => {
    const response = await request(app).post('/api/v1/coaching/routines/preview').send({
      game_slug: 'valorant',
      target_role: '',
      available_minutes: 5,
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Validation failed');
  });

  it('rejects unauthenticated access to protected profile, scrimmage, and coaching endpoints', async () => {
    const profileResponse = await request(app).get('/api/v1/profile/me');
    expect(profileResponse.status).toBe(401);

    const statsResponse = await request(app).get('/api/v1/scrimmages/stats/summary');
    expect(statsResponse.status).toBe(401);

    const routinesResponse = await request(app).get('/api/v1/coaching/routines');
    expect(routinesResponse.status).toBe(401);

    const telemetryResponse = await request(app).get('/api/v1/coaching/telemetry');
    expect(telemetryResponse.status).toBe(401);
  });

  it('falls back gracefully when external LLM returns malformed output', async () => {
    const brokenProvider: LanguageModelProvider = {
      providerName: 'gemini',
      modelIdentifier: 'gemini-mock',
      isConfigured: () => true,
      generateStructuredRoutine: async () => ({
        rawOutput: { invalid: true },
        modelIdentifier: 'gemini-mock',
      }),
    };

    const service = new CoachingAgentService(brokenProvider, 2000);
    const result = await service.generateRoutine({
      request: {
        game_slug: 'gears-of-war-e-day',
        target_role: 'Slayer',
        available_minutes: 30,
        focus_areas: ['wall_bouncing'],
      },
      performanceSnapshot: {
        recent_matches_count: 4,
        win_rate_percentage: 50,
        average_kill_death_assist_ratio: 1.4,
        average_damage_per_round: null,
        average_headshot_percentage: null,
        weakest_map_name: 'Gridlock',
        most_played_role: 'Slayer',
        recent_tactical_notes: [],
      },
    });

    expect(result.generation_source).toBe('deterministic_fallback');
    expect(result.execution_outcome).toBe('validation_failed');
    expect(result.plan.plan_title).toContain('Gears of War: E-Day');
  });
});
