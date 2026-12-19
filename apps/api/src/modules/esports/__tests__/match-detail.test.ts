import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../../../app.js';

describe('Esports Match Detail & Tournament Standings endpoints', () => {
  const app = createApp();

  it('returns completed supplemental matches for day=yesterday', async () => {
    const res = await request(app).get('/api/v1/esports/matches?day=yesterday');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.matches)).toBe(true);
    expect(res.body.matches.length).toBeGreaterThanOrEqual(3);
    expect(res.body.matches.every((m: { match_status: string }) => m.match_status === 'completed')).toBe(
      true,
    );
  });

  it('returns scheduled supplemental matches for day=tomorrow', async () => {
    const res = await request(app).get('/api/v1/esports/matches?day=tomorrow');
    expect(res.status).toBe(200);
    expect(res.body.matches.length).toBeGreaterThanOrEqual(3);
    expect(res.body.matches.every((m: { match_status: string }) => m.match_status === 'scheduled')).toBe(
      true,
    );
  });

  it('returns rich Match Detail with lineups, mains, H2H, scoreboard, and MVP for a completed match', async () => {
    const res = await request(app).get('/api/v1/esports/matches/cat-match-val-y1/detail');
    expect(res.status).toBe(200);
    const detail = res.body.detail;
    expect(detail.id).toBe('cat-match-val-y1');
    expect(detail.match_status).toBe('completed');
    expect(detail.lineups.home.length).toBeGreaterThanOrEqual(3);
    expect(detail.lineups.home[0].mains.length).toBeGreaterThan(0);
    expect(detail.where_to_watch.length).toBeGreaterThan(0);
    expect(detail.live_or_final_stats).not.toBeNull();
    expect(detail.live_or_final_stats.maps.length).toBeGreaterThanOrEqual(2);
    expect(detail.live_or_final_stats.mvp).not.toBeNull();
  });

  it('returns pre-match detail without live scoreboard for a scheduled match', async () => {
    const res = await request(app).get('/api/v1/esports/matches/cat-match-val-t1/detail');
    expect(res.status).toBe(200);
    const detail = res.body.detail;
    expect(detail.match_status).toBe('scheduled');
    expect(detail.live_or_final_stats).toBeNull();
    expect(detail.head_to_head.last_meetings.length).toBeGreaterThan(0);
    expect(detail.recent_form.home.length).toBe(5);
  });

  it('returns tournament standings table and top players for a tournament detail request', async () => {
    const res = await request(app).get('/api/v1/esports/tournaments/tourney-vct-americas/detail');
    expect(res.status).toBe(200);
    expect(res.body.tournament.tournament_name).toBe('VCT Americas Kickoff');
    expect(res.body.tournament.standings.length).toBeGreaterThanOrEqual(6);
    expect(res.body.tournament.top_players.length).toBeGreaterThanOrEqual(4);
    expect(Array.isArray(res.body.matches)).toBe(true);
  });
});
