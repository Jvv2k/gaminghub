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

  it('classifies Battle Royale tournaments (Fortnite) with lobby game counter and Top 5 standings instead of A vs B', async () => {
    const listRes = await request(app).get('/api/v1/esports/matches?day=yesterday&game_slug=fortnite');
    expect(listRes.status).toBe(200);
    expect(listRes.body.matches.length).toBeGreaterThanOrEqual(1);
    const fnMatch = listRes.body.matches[0];
    expect(fnMatch.match_format_kind).toBe('battle_royale');
    expect(fnMatch.battle_royale_lobby).not.toBeNull();
    expect(fnMatch.battle_royale_lobby.total_games_count).toBe(6);
    expect(fnMatch.battle_royale_lobby.top_standings.length).toBeGreaterThanOrEqual(5);

    const detailRes = await request(app).get('/api/v1/esports/matches/cat-match-fn-y1/detail');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.detail.match_format_kind).toBe('battle_royale');
    expect(detailRes.body.detail.battle_royale_lobby.top_standings[0].rank).toBe(1);

    const tourneyRes = await request(app).get('/api/v1/esports/tournaments/tourney-fncs-global/detail');
    expect(tourneyRes.status).toBe(200);
    expect(tourneyRes.body.tournament.tournament_format_kind).toBe('battle_royale');
    const brT = tourneyRes.body.tournament.battle_royale_tournament;
    expect(brT).not.toBeNull();
    expect(brT.squad_mode).toBe('Dúos');
    expect(brT.player_standings.length).toBeGreaterThanOrEqual(5);
    expect(brT.participating_teams.length).toBeGreaterThanOrEqual(5);
    expect(brT.games_breakdown.length).toBe(6);
    expect(brT.where_to_watch.length).toBeGreaterThanOrEqual(1);
  });
});
