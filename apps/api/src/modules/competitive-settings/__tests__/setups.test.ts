import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../../../app.js';

describe('Setups API (ProSettings catalog, Community, Search, Pro Claims)', () => {
  const app = createApp();

  it('returns verified Pro setups with full video, sensitivity, and mouse/keyboard peripherals', async () => {
    const res = await request(app).get('/api/v1/settings/presets/public?scope=pro');
    expect(res.status).toBe(200);
    expect(res.body.free_limit).toBe(10);
    expect(res.body.presets.length).toBeGreaterThanOrEqual(8);
    const zekken = res.body.presets.find(
      (p: { esports_player?: { in_game_handle?: string } }) =>
        p.esports_player?.in_game_handle === 'zekken',
    );
    expect(zekken).toBeDefined();
    expect(zekken.esports_player.nationality_country_code).toBe('US');
    expect(zekken.peripherals_configuration.mouse).toBeTruthy();
    expect(zekken.peripherals_configuration.keyboard).toBeTruthy();
    expect(zekken.video_settings_configuration.display_mode).toBe('Fullscreen');
  });

  it('returns community setups when scope=community', async () => {
    const res = await request(app).get('/api/v1/settings/presets/public?scope=community');
    expect(res.status).toBe(200);
    expect(res.body.presets.length).toBeGreaterThanOrEqual(3);
    expect(res.body.presets.every((p: { esports_player: unknown }) => p.esports_player === null)).toBe(
      true,
    );
  });

  it('filters setups by peripheral keyword (e.g. Wooting)', async () => {
    const res = await request(app).get('/api/v1/settings/presets/public?scope=pro&search=wooting');
    expect(res.status).toBe(200);
    expect(res.body.presets.length).toBeGreaterThanOrEqual(3);
  });

  it('includes flagship Fortnite and Rainbow Six Siege Pro setups', async () => {
    const fnRes = await request(app).get(
      '/api/v1/settings/presets/public?scope=pro&game_slug=fortnite',
    );
    expect(fnRes.status).toBe(200);
    expect(fnRes.body.presets.length).toBeGreaterThanOrEqual(3);
    expect(
      fnRes.body.presets.some(
        (p: { esports_player?: { in_game_handle?: string } }) =>
          p.esports_player?.in_game_handle === 'Peterbot',
      ),
    ).toBe(true);

    const r6Res = await request(app).get(
      '/api/v1/settings/presets/public?scope=pro&game_slug=rainbow-six-siege',
    );
    expect(r6Res.status).toBe(200);
    expect(r6Res.body.presets.length).toBeGreaterThanOrEqual(3);
    expect(
      r6Res.body.presets.some(
        (p: { esports_player?: { in_game_handle?: string } }) =>
          p.esports_player?.in_game_handle === 'Shaiiko',
      ),
    ).toBe(true);
  });

  it('accepts a valid Pro Player profile claim submission', async () => {
    const res = await request(app).post('/api/v1/settings/pro-claims').send({
      player_handle: 'zekken',
      team_name: 'Sentinels',
      social_or_contact: '@zekkenVAL',
    });
    expect(res.status).toBe(201);
    expect(res.body.claim.status).toBe('pending_verification');
  });
});
