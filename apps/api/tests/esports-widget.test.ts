import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { LiquipediaMatchProvider } from '../src/modules/esports/liquipedia.provider.js';
import {
  PandaScoreMatchProvider,
  SeededCatalogMatchProvider,
  type MatchDataProvider,
} from '../src/modules/esports/match-provider.adapter.js';
import { HybridMatchSyncService } from '../src/modules/esports/match-sync.service.js';
import {
  buildWidgetMatchSnapshot,
  isValidExpoPushToken,
} from '../src/modules/esports/push-alert.service.js';

describe('hybrid esports match providers, push tokens, and home widget snapshots', () => {
  const app = createApp();

  it('prioritizes LIVE followed match in Home Screen Widget snapshot', () => {
    const snapshot = buildWidgetMatchSnapshot([
      {
        id: 'match-upcoming',
        match_status: 'scheduled',
        home_roster_score: 0,
        away_roster_score: 0,
        best_of_maps_count: 3,
        scheduled_start_timestamp: '2026-12-13T20:00:00Z',
        game: { full_name: 'Counter-Strike 2' },
        tournament: { tournament_name: 'ESL Pro League' },
        home_roster: { organization: { short_tag: 'NAVI' } },
        away_roster: { organization: { short_tag: 'VIT' } },
      },
      {
        id: 'match-live',
        match_status: 'live',
        home_roster_score: 1,
        away_roster_score: 1,
        best_of_maps_count: 3,
        scheduled_start_timestamp: '2026-12-13T18:00:00Z',
        game: { full_name: 'Valorant' },
        tournament: { tournament_name: 'VCT Americas' },
        home_roster: { organization: { short_tag: 'SEN' } },
        away_roster: { organization: { short_tag: 'G2' } },
      },
    ]);

    expect(snapshot.has_followed_match).toBe(true);
    expect(snapshot.featured_match?.match_id).toBe('match-live');
    expect(snapshot.featured_match?.home_team_tag).toBe('SEN');
    expect(snapshot.upcoming_count).toBe(1);
    expect(snapshot.upcoming_matches?.length).toBe(1);
  });

  it('populates Battle Royale Top 3 and game counter in Home Screen Widget snapshot for Fortnite', () => {
    const snapshot = buildWidgetMatchSnapshot([
      {
        id: 'match-fn-live',
        match_status: 'live',
        home_roster_score: 0,
        away_roster_score: 0,
        best_of_maps_count: 6,
        scheduled_start_timestamp: '2026-12-13T18:00:00Z',
        game: { slug: 'fortnite', full_name: 'Fortnite' },
        tournament: { tournament_name: 'FNCS Global Championship' },
        home_roster: { organization: { short_tag: 'FLCN', full_name: 'Team Falcons' } },
        away_roster: { organization: { short_tag: 'DIG', full_name: 'Dignitas' } },
      },
    ]);

    expect(snapshot.featured_match?.match_format_kind).toBe('battle_royale');
    expect(snapshot.featured_match?.battle_royale_lobby?.current_game_number).toBe(5);
    expect(snapshot.featured_match?.battle_royale_lobby?.top_3).toHaveLength(3);
  });

  it('validates Expo push tokens accurately', () => {
    expect(isValidExpoPushToken('ExponentPushToken[abc123XYZ]')).toBe(true);
    expect(isValidExpoPushToken('ExpoPushToken[device-token]')).toBe(true);
    expect(isValidExpoPushToken('not-a-valid-token')).toBe(false);
  });

  it('reports hybrid multi-provider status (PandaScore + Liquipedia) and protects auth endpoints', async () => {
    const seeded = new SeededCatalogMatchProvider();
    const panda = new PandaScoreMatchProvider(undefined);
    const liquipedia = new LiquipediaMatchProvider(undefined, 'GamingHub/1.0');
    expect(seeded.isConfigured()).toBe(true);
    expect(panda.isConfigured()).toBe(false);
    expect(liquipedia.isConfigured()).toBe(false);
    expect(panda.supportedGameSlugs.length).toBeGreaterThanOrEqual(10);
    expect(liquipedia.supportedGameSlugs).toContain('fortnite');
    expect(liquipedia.supportedGameSlugs).toContain('gears-of-war-e-day');

    const statusRes = await request(app).get('/api/v1/esports/provider/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.strategy).toBe('hybrid_multi_provider');
    expect(statusRes.body.providers).toHaveLength(2);
    expect(statusRes.body.attribution_summary).toContain('Liquipedia');

    const followsRes = await request(app).get('/api/v1/esports/follows');
    expect(followsRes.status).toBe(401);

    const widgetRes = await request(app).get('/api/v1/esports/widget-snapshot');
    expect(widgetRes.status).toBe(401);

    const registerTeamRes = await request(app).post('/api/v1/esports/organizations/register').send({
      full_name: 'Six Karma',
      short_tag: '6K',
      game_id: '00000000-0000-0000-0000-000000000001',
    });
    expect(registerTeamRes.status).toBe(401);
  });

  it('isolates provider failures cleanly during hybrid sync', async () => {
    const failingProvider: MatchDataProvider = {
      providerName: 'liquipedia',
      supportedGameSlugs: ['fortnite'],
      attributionNotice: 'Liquipedia (CC-BY-SA 3.0)',
      isConfigured: () => true,
      fetchUpcomingAndLiveMatches: async () => {
        throw new Error('Simulated 429 rate limit');
      },
    };

    const healthyProvider: MatchDataProvider = {
      providerName: 'pandascore',
      supportedGameSlugs: ['valorant'],
      attributionNotice: 'PandaScore API',
      isConfigured: () => true,
      fetchUpcomingAndLiveMatches: async () => [
        {
          external_provider_reference: 'ps-test-1',
          game_slug: 'valorant',
          tournament_name: 'VCT Masters',
          home_team_name: 'Sentinels',
          home_team_tag: 'SEN',
          away_team_name: 'Fnatic',
          away_team_tag: 'FNC',
          best_of_maps_count: 3,
          match_status: 'live',
          home_roster_score: 1,
          away_roster_score: 0,
          scheduled_start_timestamp: new Date().toISOString(),
          stream_web_address: 'https://twitch.tv/valorant',
          data_source_attribution: 'PandaScore API',
        },
      ],
    };

    const syncService = new HybridMatchSyncService([healthyProvider, failingProvider]);
    const report = await syncService.syncAll();

    const pandaStat = report.providers.find((p) => p.provider_name === 'pandascore');
    const liquipediaStat = report.providers.find((p) => p.provider_name === 'liquipedia');

    expect(pandaStat?.fetched_count).toBe(1);
    expect(pandaStat?.error_message).toBeNull();
    expect(liquipediaStat?.fetched_count).toBe(0);
    expect(liquipediaStat?.error_message).toContain('429');
  });
});
