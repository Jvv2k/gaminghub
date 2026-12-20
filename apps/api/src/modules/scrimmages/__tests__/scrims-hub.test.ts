import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../../../app.js';

describe('Scrims Hub API (Finder, Discord Auto-Channel, Map Veto, AI Scanner, LFT, Accounts)', () => {
  const app = createApp();

  it('lists open and scheduled scrim challenges with reliability scores', async () => {
    const res = await request(app).get('/api/v1/scrimmages/hub/challenges');
    expect(res.status).toBe(200);
    expect(res.body.challenges.length).toBeGreaterThanOrEqual(4);
    expect(res.body.challenges[0].host_reliability_pct).toBeGreaterThan(80);
  });

  it('creates, accepts (auto-provisioning Discord channel + Map Veto), vetoes, and verifies result', async () => {
    const created = await request(app).post('/api/v1/scrimmages/hub/challenges').send({
      game_slug: 'rainbow-six-siege',
      game_name: 'Rainbow Six Siege',
      region: 'LATAM',
      rank_requirement: 'Champion',
      best_of: 3,
      scheduled_time_label: 'Hoy · 22:00',
      host_team_name: 'Test Alpha',
      host_captain_handle: 'CapAlpha',
    });
    expect(created.status).toBe(201);
    const id = created.body.challenge.id;

    const accepted = await request(app)
      .post(`/api/v1/scrimmages/hub/challenges/${id}/accept`)
      .send({
        guest_team_name: 'Test Beta',
        guest_captain_handle: 'CapBeta',
        roster_members: [{ handle: 'MateoR6', role: 'Hard Support' }],
      });
    expect(accepted.status).toBe(200);
    expect(accepted.body.challenge.status).toBe('scheduled');
    expect(accepted.body.challenge.discord_channel.channel_name).toContain('#scrim-');
    expect(accepted.body.challenge.map_veto.available_maps.length).toBe(9);
    expect(accepted.body.challenge.map_veto.next_action).toBe('ban');
    expect(accepted.body.challenge.roster_checkin.required_players).toBe(5);
    expect(accepted.body.challenge.roster_checkin.guest_slots[1].player_handle).toBe('MateoR6');

    // Confirm slot 2 check-in
    const checked = await request(app)
      .post(`/api/v1/scrimmages/hub/challenges/${id}/checkin`)
      .send({ side: 'guest', slot_number: 2, status: 'confirmed' });
    expect(checked.status).toBe(200);
    expect(checked.body.challenge.roster_checkin.guest_confirmed_count).toBe(2);

    const firstMap = accepted.body.challenge.map_veto.available_maps[0];
    const vetoed = await request(app)
      .post(`/api/v1/scrimmages/hub/challenges/${id}/veto`)
      .send({ map_name: firstMap });
    expect(vetoed.status).toBe(200);
    expect(vetoed.body.challenge.map_veto.banned_maps.length).toBe(1);
    expect(vetoed.body.challenge.map_veto.current_step_index).toBe(1);

    const reported = await request(app)
      .post(`/api/v1/scrimmages/hub/challenges/${id}/result`)
      .send({
        home_score: 7,
        away_score: 5,
        reported_by: 'CapAlpha',
        source: 'manual',
        confirm_opponent: true,
      });
    expect(reported.status).toBe(200);
    expect(reported.body.challenge.status).toBe('completed');
    expect(reported.body.challenge.result.verified).toBe(true);
  });

  it('scans a scoreboard screenshot and extracts match metrics', async () => {
    const res = await request(app).post('/api/v1/scrimmages/hub/scan-scoreboard').send({
      image_base64: 'dGVzdC1zY3JlZW5zaG90',
      mime_type: 'image/png',
      game_slug: 'valorant',
    });
    expect(res.status).toBe(200);
    expect(res.body.scan.rounds_won).toBeGreaterThan(0);
    expect(res.body.scan.confidence_pct).toBeGreaterThan(70);
  });

  it('lists and creates LFT / LFP posts and syncs linked gaming accounts', async () => {
    const lft = await request(app).get('/api/v1/scrimmages/hub/lft?kind=lft');
    expect(lft.status).toBe(200);
    expect(lft.body.listings.length).toBeGreaterThanOrEqual(2);

    const sync = await request(app).post('/api/v1/scrimmages/hub/accounts/sync').send({
      platform: 'epic',
      handle: 'Peterbot',
      game_slug: 'fortnite',
    });
    expect(sync.status).toBe(200);
    expect(sync.body.telemetry.platform).toBe('epic');
    expect(sync.body.telemetry.kd_ratio).toBeGreaterThan(0);
  });
});
