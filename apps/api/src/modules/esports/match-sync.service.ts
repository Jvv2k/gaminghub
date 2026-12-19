import { env } from '../../config/env.js';
import { createAdminSupabaseClient } from '../../config/supabase.js';
import { LiquipediaMatchProvider } from './liquipedia.provider.js';
import {
  PandaScoreMatchProvider,
  type MatchDataProvider,
  type NormalizedExternalMatch,
  type NormalizedExternalTeam,
} from './match-provider.adapter.js';

export interface ProviderSyncStat {
  provider_name: string;
  configured: boolean;
  fetched_count: number;
  fetched_teams_count: number;
  error_message: string | null;
}

export interface HybridSyncReport {
  synced_at: string;
  persisted_matches_count: number;
  persisted_teams_count: number;
  persistence_mode: 'supabase_admin' | 'dry_run_no_service_role_key';
  providers: ProviderSyncStat[];
}

export class HybridMatchSyncService {
  private lastReport: HybridSyncReport | null = null;

  constructor(private readonly providers: MatchDataProvider[]) {}

  public static createFromEnv(): HybridMatchSyncService {
    return new HybridMatchSyncService([
      new PandaScoreMatchProvider(env.PANDASCORE_API_KEY),
      new LiquipediaMatchProvider(
        env.LIQUIPEDIA_API_KEY,
        env.LIQUIPEDIA_USER_AGENT,
        env.ESPORTS_SYNC_INTERVAL_MINUTES * 60 * 1000,
      ),
    ]);
  }

  public getStatus() {
    return {
      strategy: 'hybrid_multi_provider',
      sync_interval_minutes: env.ESPORTS_SYNC_INTERVAL_MINUTES,
      providers: this.providers.map((provider) => ({
        provider_name: provider.providerName,
        configured: provider.isConfigured(),
        supported_games_count: provider.supportedGameSlugs.length,
        supported_game_slugs: provider.supportedGameSlugs,
        attribution: provider.attributionNotice,
      })),
      attribution_summary: 'Esports schedule & tournament data powered by PandaScore & Liquipedia (CC-BY-SA 3.0).',
      last_sync: this.lastReport,
    };
  }

  public async syncAll(): Promise<HybridSyncReport> {
    const providerStats: ProviderSyncStat[] = [];
    const collectedMatches: NormalizedExternalMatch[] = [];
    const collectedTeams: NormalizedExternalTeam[] = [];

    await Promise.all(
      this.providers.map(async (provider) => {
        if (!provider.isConfigured()) {
          providerStats.push({
            provider_name: provider.providerName,
            configured: false,
            fetched_count: 0,
            fetched_teams_count: 0,
            error_message: null,
          });
          return;
        }

        try {
          const [matches, teams] = await Promise.all([
            provider.fetchUpcomingAndLiveMatches(),
            provider.fetchTeams ? provider.fetchTeams().catch(() => []) : Promise.resolve([]),
          ]);
          collectedMatches.push(...matches);
          collectedTeams.push(...teams);
          providerStats.push({
            provider_name: provider.providerName,
            configured: true,
            fetched_count: matches.length,
            fetched_teams_count: teams.length,
            error_message: null,
          });
        } catch (error) {
          providerStats.push({
            provider_name: provider.providerName,
            configured: true,
            fetched_count: 0,
            fetched_teams_count: 0,
            error_message: error instanceof Error ? error.message : 'Unknown provider error',
          });
        }
      }),
    );

    const adminSupabase = createAdminSupabaseClient();
    if (!adminSupabase || (collectedMatches.length === 0 && collectedTeams.length === 0)) {
      this.lastReport = {
        synced_at: new Date().toISOString(),
        persisted_matches_count: 0,
        persisted_teams_count: 0,
        persistence_mode: adminSupabase ? 'supabase_admin' : 'dry_run_no_service_role_key',
        providers: providerStats,
      };
      return this.lastReport;
    }

    const { data: gamesRows } = await adminSupabase.from('games').select('id, slug');
    const gameIdBySlug = new Map<string, string>();
    for (const row of gamesRows ?? []) {
      gameIdBySlug.set(row.slug, row.id);
    }

    let persistedTeamsCount = 0;
    for (const team of collectedTeams) {
      const { data: savedOrg, error: orgError } = await adminSupabase
        .from('esports_organizations')
        .upsert(
          {
            external_provider_reference: team.external_provider_reference,
            full_name: team.full_name,
            short_tag: team.short_tag,
            country_code: team.country_code,
            logo_image_address: team.logo_image_address,
            verification_status: 'verified',
          },
          { onConflict: 'external_provider_reference' },
        )
        .select('id')
        .single();

      if (!orgError && savedOrg) {
        persistedTeamsCount += 1;
        const gameId = team.game_slug ? gameIdBySlug.get(team.game_slug) : undefined;
        if (gameId) {
          await adminSupabase.from('esports_rosters').upsert(
            {
              organization_id: savedOrg.id,
              game_id: gameId,
              roster_name: `${team.full_name} ${team.game_slug}`,
            },
            { onConflict: 'organization_id,game_id,roster_name' },
          );
        }
      }
    }

    let persistedCount = 0;

    for (const match of collectedMatches) {
      const gameId = gameIdBySlug.get(match.game_slug);
      if (!gameId) continue;

      const homeOrgRef = `ext-org-${match.home_team_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const awayOrgRef = `ext-org-${match.away_team_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      if (homeOrgRef === awayOrgRef) continue;

      const { data: homeOrg } = await adminSupabase
        .from('esports_organizations')
        .upsert(
          {
            external_provider_reference: homeOrgRef,
            full_name: match.home_team_name,
            short_tag: match.home_team_tag,
          },
          { onConflict: 'external_provider_reference' },
        )
        .select('id')
        .single();

      const { data: awayOrg } = await adminSupabase
        .from('esports_organizations')
        .upsert(
          {
            external_provider_reference: awayOrgRef,
            full_name: match.away_team_name,
            short_tag: match.away_team_tag,
          },
          { onConflict: 'external_provider_reference' },
        )
        .select('id')
        .single();

      if (!homeOrg || !awayOrg) continue;

      const { data: homeRoster } = await adminSupabase
        .from('esports_rosters')
        .upsert(
          {
            organization_id: homeOrg.id,
            game_id: gameId,
            roster_name: `${match.home_team_name} ${match.game_slug}`,
          },
          { onConflict: 'organization_id,game_id,roster_name' },
        )
        .select('id')
        .single();

      const { data: awayRoster } = await adminSupabase
        .from('esports_rosters')
        .upsert(
          {
            organization_id: awayOrg.id,
            game_id: gameId,
            roster_name: `${match.away_team_name} ${match.game_slug}`,
          },
          { onConflict: 'organization_id,game_id,roster_name' },
        )
        .select('id')
        .single();

      if (!homeRoster || !awayRoster || homeRoster.id === awayRoster.id) continue;

      const tourneyRef = `ext-tourney-${match.game_slug}-${match.tournament_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}`;
      const { data: tourney } = await adminSupabase
        .from('esports_tournaments')
        .upsert(
          {
            external_provider_reference: tourneyRef,
            game_id: gameId,
            tournament_name: match.tournament_name,
          },
          { onConflict: 'external_provider_reference' },
        )
        .select('id')
        .single();

      const { error: matchError } = await adminSupabase.from('esports_matches').upsert(
        {
          external_provider_reference: match.external_provider_reference,
          game_id: gameId,
          tournament_id: tourney?.id ?? null,
          home_roster_id: homeRoster.id,
          away_roster_id: awayRoster.id,
          best_of_maps_count: match.best_of_maps_count,
          match_status: match.match_status,
          home_roster_score: match.home_roster_score,
          away_roster_score: match.away_roster_score,
          scheduled_start_timestamp: match.scheduled_start_timestamp,
          stream_web_address: match.stream_web_address,
          last_synced_timestamp: new Date().toISOString(),
        },
        { onConflict: 'external_provider_reference' },
      );

      if (!matchError) {
        persistedCount += 1;
      }
    }

    this.lastReport = {
      synced_at: new Date().toISOString(),
      persisted_matches_count: persistedCount,
      persisted_teams_count: persistedTeamsCount,
      persistence_mode: 'supabase_admin',
      providers: providerStats,
    };

    return this.lastReport;
  }
}
