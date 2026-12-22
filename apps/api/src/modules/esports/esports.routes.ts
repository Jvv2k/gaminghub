import { Router } from 'express';
import {
  FOLLOW_ENTITY_TYPES,
  RegisterEsportsOrganizationSchema,
  RegisterPushTokenSchema,
  UpsertUserFollowSchema,
} from '@gaminghub/shared';
import { z } from 'zod';
import { env } from '../../config/env.js';
import {
  createAdminSupabaseClient,
  createPublicSupabaseClient,
  createUserScopedSupabaseClient,
} from '../../config/supabase.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error-handler.js';
import {
  GLOBAL_ESPORTS_ORGS,
  GLOBAL_PRO_PLAYERS,
} from './global-catalog.data.js';
import {
  attachBattleRoyaleLobbyToMatches,
  buildRichMatchDetail,
  buildSupplementalMatchesByDay,
  buildTodayFlagshipMatches,
  buildTournamentDetail,
} from './match-detail.service.js';
import { PandaScoreMatchProvider } from './match-provider.adapter.js';
import { HybridMatchSyncService } from './match-sync.service.js';
import {
  esportsMediaResolver,
  isAllowedMediaUrl,
  toProxiedMediaPath,
} from './media-resolver.service.js';
import {
  buildWidgetMatchSnapshot,
  type WidgetCandidateMatch,
} from './push-alert.service.js';

export const esportsRouter = Router();

export const hybridMatchSyncService = HybridMatchSyncService.createFromEnv();

const livePandaScoreProvider = new PandaScoreMatchProvider();
let pandaScoreCache: { fetchedAt: number; rows: Array<Record<string, any>> } | null = null;
const PANDASCORE_CACHE_TTL_MS = 60 * 1000;

async function fetchLivePandaScoreMatchRows(): Promise<Array<Record<string, any>>> {
  if (env.NODE_ENV === 'test' || !livePandaScoreProvider.isConfigured()) {
    return [];
  }

  const now = Date.now();
  if (pandaScoreCache && now - pandaScoreCache.fetchedAt < PANDASCORE_CACHE_TTL_MS) {
    return pandaScoreCache.rows;
  }

  try {
    const normalized = await livePandaScoreProvider.fetchUpcomingAndLiveMatches(6500, true);
    const rows = normalized.map((m) => {
      const tourneyId = `ps-tourney-${m.game_slug}-${m.tournament_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 48)}`;
      const homeOrgId = `ps-org-${m.home_team_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const awayOrgId = `ps-org-${m.away_team_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

      return {
        id: m.external_provider_reference,
        game_id: `game-${m.game_slug}`,
        home_roster_id: `${homeOrgId}-roster`,
        away_roster_id: `${awayOrgId}-roster`,
        best_of_maps_count: m.best_of_maps_count,
        match_status: m.match_status,
        home_roster_score: m.home_roster_score,
        away_roster_score: m.away_roster_score,
        scheduled_start_timestamp: m.scheduled_start_timestamp,
        stream_web_address: m.stream_web_address,
        data_source: 'pandascore',
        game: {
          id: `game-${m.game_slug}`,
          slug: m.game_slug,
          full_name: m.game_name ?? m.game_slug,
        },
        tournament: {
          id: tourneyId,
          tournament_name: m.tournament_name,
          tier_level: 'Pro',
        },
        home_roster: {
          id: `${homeOrgId}-roster`,
          organization_id: homeOrgId,
          roster_name: `${m.home_team_name} ${m.game_name ?? m.game_slug}`,
          organization: {
            id: homeOrgId,
            full_name: m.home_team_name,
            short_tag: m.home_team_tag,
            region_name: 'Global',
            logo_image_address: m.home_team_logo_url ?? null,
          },
        },
        away_roster: {
          id: `${awayOrgId}-roster`,
          organization_id: awayOrgId,
          roster_name: `${m.away_team_name} ${m.game_name ?? m.game_slug}`,
          organization: {
            id: awayOrgId,
            full_name: m.away_team_name,
            short_tag: m.away_team_tag,
            region_name: 'Global',
            logo_image_address: m.away_team_logo_url ?? null,
          },
        },
      };
    });

    pandaScoreCache = { fetchedAt: now, rows };
    return rows;
  } catch {
    return pandaScoreCache?.rows ?? [];
  }
}

function filterRealMatchesByDay(
  rows: Array<Record<string, any>>,
  dayFilter: string | undefined,
): Array<Record<string, any>> {
  const nowMs = Date.now();
  const startOfTodayUtc = new Date();
  startOfTodayUtc.setUTCHours(0, 0, 0, 0);
  const todayStartMs = startOfTodayUtc.getTime();
  const tomorrowStartMs = todayStartMs + 24 * 60 * 60 * 1000;

  if (dayFilter === 'yesterday') {
    return rows.filter((m) => {
      const ts = Date.parse(String(m.scheduled_start_timestamp ?? ''));
      return m.match_status === 'completed' || (Number.isFinite(ts) && ts < todayStartMs);
    });
  }

  if (dayFilter === 'tomorrow') {
    return rows.filter((m) => {
      const ts = Date.parse(String(m.scheduled_start_timestamp ?? ''));
      return m.match_status === 'scheduled' && Number.isFinite(ts) && ts >= tomorrowStartMs - 6 * 60 * 60 * 1000;
    });
  }

  // Default (today): all LIVE matches + upcoming within 36h + finished in last 10h
  return rows.filter((m) => {
    if (m.match_status === 'live') return true;
    const ts = Date.parse(String(m.scheduled_start_timestamp ?? ''));
    if (!Number.isFinite(ts)) return false;
    if (m.match_status === 'scheduled') {
      return ts >= nowMs - 2 * 60 * 60 * 1000 && ts <= nowMs + 36 * 60 * 60 * 1000;
    }
    return nowMs - ts <= 12 * 60 * 60 * 1000;
  });
}

const MATCH_SELECT = `
  id,
  game_id,
  home_roster_id,
  away_roster_id,
  best_of_maps_count,
  match_status,
  home_roster_score,
  away_roster_score,
  scheduled_start_timestamp,
  stream_web_address,
  game:games (id, slug, full_name),
  tournament:esports_tournaments (id, tournament_name, tier_level),
  home_roster:esports_rosters!esports_matches_home_roster_id_fkey (
    id,
    organization_id,
    roster_name,
    organization:esports_organizations (id, full_name, short_tag, region_name, logo_image_address)
  ),
  away_roster:esports_rosters!esports_matches_away_roster_id_fkey (
    id,
    organization_id,
    roster_name,
    organization:esports_organizations (id, full_name, short_tag, region_name, logo_image_address)
  )
`;

async function resolveFollowedRosterIds(
  accessToken: string,
  userId: string,
  widgetOnly = false,
): Promise<Set<string>> {
  const supabase = createUserScopedSupabaseClient(accessToken);

  let followQuery = supabase
    .from('user_follows')
    .select('target_entity_type, target_entity_id, show_in_home_widget')
    .eq('user_id', userId);

  if (widgetOnly) {
    followQuery = followQuery.eq('show_in_home_widget', true);
  }

  const { data: follows, error } = await followQuery;
  if (error) {
    throw new Error(error.message);
  }

  const rosterIds = new Set<string>();
  const orgIds: string[] = [];
  const playerIds: string[] = [];

  for (const row of follows ?? []) {
    if (row.target_entity_type === 'roster') rosterIds.add(row.target_entity_id);
    if (row.target_entity_type === 'organization') orgIds.push(row.target_entity_id);
    if (row.target_entity_type === 'player') playerIds.push(row.target_entity_id);
  }

  if (orgIds.length > 0) {
    const { data: orgRosters } = await supabase
      .from('esports_rosters')
      .select('id')
      .in('organization_id', orgIds);
    for (const r of orgRosters ?? []) rosterIds.add(r.id);
  }

  if (playerIds.length > 0) {
    const { data: players } = await supabase
      .from('esports_players')
      .select('current_roster_id')
      .in('id', playerIds);
    for (const p of players ?? []) {
      if (p.current_roster_id) rosterIds.add(p.current_roster_id);
    }
  }

  return rosterIds;
}

esportsRouter.get('/media', async (req, res, next) => {
  try {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl || !isAllowedMediaUrl(rawUrl)) {
      throw new HttpError(400, 'Invalid or disallowed media URL.');
    }

    const asset = await esportsMediaResolver.fetchProxiedImage(rawUrl);
    if (!asset) {
      throw new HttpError(404, 'Esports media asset unavailable.');
    }

    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(asset.buffer);
  } catch (err) {
    next(err);
  }
});

esportsRouter.get('/provider/status', (_req, res) => {
  res.json(hybridMatchSyncService.getStatus());
});

esportsRouter.post('/sync', async (req, res, next) => {
  try {
    if (env.NODE_ENV === 'production') {
      const providedSecret = req.headers['x-sync-secret'];
      if (!env.SYNC_ADMIN_SECRET || providedSecret !== env.SYNC_ADMIN_SECRET) {
        throw new HttpError(403, 'Missing or invalid x-sync-secret header.');
      }
    }

    const report = await hybridMatchSyncService.syncAll();
    res.json({ report });
  } catch (err) {
    next(err);
  }
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CATALOG_TOURNAMENTS: Record<
  string,
  {
    id: string;
    tournament_name: string;
    tier_level: string;
    prize_pool_united_states_dollars: number;
    game: { id: string; slug: string; full_name: string };
  }
> = {
  'tourney-vct-americas': {
    id: 'tourney-vct-americas',
    tournament_name: 'VCT Americas Kickoff',
    tier_level: 'S-Tier',
    prize_pool_united_states_dollars: 250000,
    game: { id: 'game-valorant', slug: 'valorant', full_name: 'Valorant' },
  },
  'tourney-esl-pro': {
    id: 'tourney-esl-pro',
    tournament_name: 'ESL Pro League Season Finals',
    tier_level: 'S-Tier',
    prize_pool_united_states_dollars: 750000,
    game: { id: 'game-cs2', slug: 'counter-strike-2', full_name: 'Counter-Strike 2' },
  },
  'tourney-ili-lol': {
    id: 'tourney-ili-lol',
    tournament_name: 'International League Invitational',
    tier_level: 'S-Tier',
    prize_pool_united_states_dollars: 500000,
    game: { id: 'game-lol', slug: 'league-of-legends', full_name: 'League of Legends' },
  },
  'tourney-rlcs-major': {
    id: 'tourney-rlcs-major',
    tournament_name: 'RLCS Major Championship',
    tier_level: 'S-Tier',
    prize_pool_united_states_dollars: 255000,
    game: { id: 'game-rl', slug: 'rocket-league', full_name: 'Rocket League' },
  },
  'tourney-six-invitational': {
    id: 'tourney-six-invitational',
    tournament_name: 'Six Invitational 2026',
    tier_level: 'S-Tier',
    prize_pool_united_states_dollars: 3000000,
    game: { id: 'game-r6', slug: 'rainbow-six-siege', full_name: 'Rainbow Six Siege' },
  },
  'tourney-fncs-global': {
    id: 'tourney-fncs-global',
    tournament_name: 'FNCS Global Championship',
    tier_level: 'S-Tier',
    prize_pool_united_states_dollars: 2000000,
    game: { id: 'game-fortnite', slug: 'fortnite', full_name: 'Fortnite' },
  },
};

function rebaseStaleMatchSchedules<T extends Record<string, any>>(matches: T[]): T[] {
  const nowMs = Date.now();
  const STALE_THRESHOLD_MS = 18 * 60 * 60 * 1000;
  const hasRealLiveProvider = Boolean(env.PANDASCORE_API_KEY || env.LIQUIPEDIA_API_KEY);
  let scheduledIndex = 0;

  return matches.map((match) => {
    const rawTs = match.scheduled_start_timestamp;
    const parsedMs = rawTs ? Date.parse(String(rawTs)) : Number.NaN;
    const isStale = !Number.isFinite(parsedMs) || nowMs - parsedMs > STALE_THRESHOLD_MS;
    const bestOf = Number(match.best_of_maps_count) || 3;
    const maxLiveDurationMs = Math.max(2, bestOf) * 55 * 60 * 1000;

    // 1. Real non-stale match whose live window already elapsed -> auto-complete so it NEVER stays stuck LIVE
    if (!isStale && match.match_status === 'live' && nowMs - parsedMs > maxLiveDurationMs) {
      return { ...match, match_status: 'completed' };
    }

    // 2. Stale seed match (older than 18h): NEVER pretend it's LIVE unless a real provider synced it!
    if (isStale) {
      if (match.match_status === 'live' && !hasRealLiveProvider) {
        const finishedTs = new Date(nowMs - (3 + scheduledIndex) * 60 * 60 * 1000).toISOString();
        scheduledIndex += 1;
        return {
          ...match,
          match_status: 'completed',
          scheduled_start_timestamp: finishedTs,
        };
      }

      if (match.match_status === 'scheduled' || match.match_status === 'live') {
        const shifted = new Date(nowMs + (90 + scheduledIndex * 110) * 60 * 1000).toISOString();
        scheduledIndex += 1;
        return {
          ...match,
          match_status: 'scheduled',
          scheduled_start_timestamp: shifted,
        };
      }
    }

    return match;
  });
}

function enrichMatchRowsWithLogos<T extends Record<string, any>>(
  matches: T[],
  logoMap: Map<string, string | null>,
): T[] {
  return matches.map((m) => ({
    ...m,
    home_roster: m.home_roster
      ? {
          ...m.home_roster,
          organization: m.home_roster.organization
            ? {
                ...m.home_roster.organization,
                logo_image_address:
                  toProxiedMediaPath(m.home_roster.organization.logo_image_address) ??
                  logoMap.get(String(m.home_roster.organization.short_tag).toUpperCase()) ??
                  null,
              }
            : null,
        }
      : null,
    away_roster: m.away_roster
      ? {
          ...m.away_roster,
          organization: m.away_roster.organization
            ? {
                ...m.away_roster.organization,
                logo_image_address:
                  toProxiedMediaPath(m.away_roster.organization.logo_image_address) ??
                  logoMap.get(String(m.away_roster.organization.short_tag).toUpperCase()) ??
                  null,
              }
            : null,
        }
      : null,
  }));
}

esportsRouter.get('/matches', optionalAuth, async (req, res, next) => {
  try {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;
    const gameIdFilter = typeof req.query.game_id === 'string' ? req.query.game_id : undefined;
    const gameSlugFilter =
      typeof req.query.game_slug === 'string' ? req.query.game_slug : undefined;
    const dayFilter = typeof req.query.day === 'string' ? req.query.day : undefined;
    const followingOnly = req.query.following_only === 'true';

    // 1. REAL-TIME PANDASCORE FEED (when PANDASCORE_API_KEY is configured in production!)
    if (!followingOnly && env.NODE_ENV !== 'test' && livePandaScoreProvider.isConfigured()) {
      let resolvedSlug = gameSlugFilter;
      if (!resolvedSlug && gameIdFilter && UUID_REGEX.test(gameIdFilter)) {
        try {
          const supabase = createPublicSupabaseClient();
          const { data: gRow } = await supabase
            .from('games')
            .select('slug')
            .eq('id', gameIdFilter)
            .maybeSingle();
          if (gRow?.slug) resolvedSlug = gRow.slug;
        } catch {
          // Keep fallback
        }
      }

      const allReal = await fetchLivePandaScoreMatchRows();
      if (allReal.length > 0 && resolvedSlug !== 'fortnite') {
        let realMatches = filterRealMatchesByDay(allReal, dayFilter);
        if (statusFilter) {
          realMatches = realMatches.filter((m) => m.match_status === statusFilter);
        }
        if (resolvedSlug) {
          realMatches = realMatches.filter((m) => m.game?.slug === resolvedSlug);
        } else if (gameIdFilter) {
          realMatches = realMatches.filter(
            (m) => m.game?.id === gameIdFilter || m.game?.slug === gameIdFilter,
          );
        }

        // Sort: LIVE first, then soonest scheduled, then most recently completed
        const statusOrder: Record<string, number> = { live: 0, scheduled: 1, completed: 2 };
        realMatches.sort((a, b) => {
          const sa = statusOrder[a.match_status] ?? 2;
          const sb = statusOrder[b.match_status] ?? 2;
          if (sa !== sb) return sa - sb;
          return Date.parse(a.scheduled_start_timestamp) - Date.parse(b.scheduled_start_timestamp);
        });

        res.json({ matches: attachBattleRoyaleLobbyToMatches(realMatches) });
        return;
      }
    }

    if (dayFilter === 'yesterday' || dayFilter === 'tomorrow') {
      let supplemental = buildSupplementalMatchesByDay(dayFilter) as Array<Record<string, any>>;

      if (statusFilter) {
        supplemental = supplemental.filter((m) => m.match_status === statusFilter);
      }
      if (gameSlugFilter) {
        supplemental = supplemental.filter((m) => m.game?.slug === gameSlugFilter);
      } else if (gameIdFilter) {
        let resolvedSlug = gameIdFilter;
        if (UUID_REGEX.test(gameIdFilter) && env.NODE_ENV !== 'test') {
          try {
            const supabase = createPublicSupabaseClient();
            const { data: gRow } = await supabase
              .from('games')
              .select('slug')
              .eq('id', gameIdFilter)
              .maybeSingle();
            if (gRow?.slug) resolvedSlug = gRow.slug;
          } catch {
            // Keep gameIdFilter fallback
          }
        }
        supplemental = supplemental.filter(
          (m) => m.game?.id === gameIdFilter || m.game?.slug === resolvedSlug,
        );
      }

      if (env.NODE_ENV !== 'test' && supplemental.length > 0) {
        const orgBatch: Array<{
          short_tag: string;
          full_name: string;
          logo_image_address?: string | null;
        }> = [];
        for (const m of supplemental) {
          if (m.home_roster?.organization) orgBatch.push(m.home_roster.organization);
          if (m.away_roster?.organization) orgBatch.push(m.away_roster.organization);
        }
        const logoMap = esportsMediaResolver.getCachedOrganizationsAndWarm(orgBatch);
        supplemental = enrichMatchRowsWithLogos(supplemental, logoMap);
      }

      res.json({ matches: attachBattleRoyaleLobbyToMatches(supplemental) });
      return;
    }

    const supabase = createPublicSupabaseClient();

    let query = supabase
      .from('esports_matches')
      .select(MATCH_SELECT)
      .order('scheduled_start_timestamp', { ascending: true })
      .limit(50);

    if (statusFilter) {
      query = query.eq('match_status', statusFilter);
    }
    if (gameIdFilter) {
      query = query.eq('game_id', gameIdFilter);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    let matches: Array<Record<string, any>> = rebaseStaleMatchSchedules(
      (data ?? []) as Array<Record<string, any>>,
    );

    // Merge flagship Fortnite & Rainbow Six Siege today matches if not already present in DB
    let resolvedFilterSlug = gameSlugFilter;
    if (!resolvedFilterSlug && gameIdFilter && UUID_REGEX.test(gameIdFilter)) {
      const { data: gRow } = await supabase
        .from('games')
        .select('slug')
        .eq('id', gameIdFilter)
        .maybeSingle();
      if (gRow?.slug) resolvedFilterSlug = gRow.slug;
    }

    const existingSlugs = new Set(matches.map((m) => m.game?.slug).filter(Boolean));
    let flagshipToday = (buildTodayFlagshipMatches() as Array<Record<string, any>>).filter(
      (fm) => !existingSlugs.has(fm.game?.slug),
    );
    if (statusFilter) {
      flagshipToday = flagshipToday.filter((fm) => fm.match_status === statusFilter);
    }
    if (resolvedFilterSlug) {
      flagshipToday = flagshipToday.filter((fm) => fm.game?.slug === resolvedFilterSlug);
    } else if (gameIdFilter) {
      flagshipToday = flagshipToday.filter(
        (fm) => fm.game?.id === gameIdFilter || fm.game?.slug === gameIdFilter,
      );
    }
    if (!followingOnly && flagshipToday.length > 0) {
      matches = [...matches, ...flagshipToday];
    }

    if (gameSlugFilter) {
      matches = matches.filter((m) => m.game?.slug === gameSlugFilter);
    }

    if (followingOnly) {
      if (!req.authUser || !req.accessToken) {
        res.json({ matches: [] });
        return;
      }

      const followedRosters = await resolveFollowedRosterIds(req.accessToken, req.authUser.id);
      matches = matches.filter(
        (m) => followedRosters.has(m.home_roster_id) || followedRosters.has(m.away_roster_id),
      );
    }

    if (env.NODE_ENV !== 'test' && matches.length > 0) {
      const orgBatch: Array<{
        short_tag: string;
        full_name: string;
        logo_image_address?: string | null;
      }> = [];
      for (const m of matches) {
        const homeOrg = m.home_roster?.organization;
        const awayOrg = m.away_roster?.organization;
        if (homeOrg?.short_tag && homeOrg?.full_name) orgBatch.push(homeOrg);
        if (awayOrg?.short_tag && awayOrg?.full_name) orgBatch.push(awayOrg);
      }
      const logoMap = esportsMediaResolver.getCachedOrganizationsAndWarm(orgBatch);
      matches = enrichMatchRowsWithLogos(matches, logoMap);
    }

    res.json({ matches: attachBattleRoyaleLobbyToMatches(matches) });
  } catch (err) {
    next(err);
  }
});

esportsRouter.get('/matches/:matchId/detail', async (req, res, next) => {
  try {
    const matchId = String(req.params.matchId);

    if (matchId.startsWith('pandascore-')) {
      const realMatches = await fetchLivePandaScoreMatchRows();
      const realFound = realMatches.find((m) => m.id === matchId);
      if (realFound) {
        const detail = buildRichMatchDetail(realFound as any, env.NODE_ENV === 'test');
        res.json({ detail });
        return;
      }
    }

    const allSupplemental = [
      ...buildTodayFlagshipMatches(),
      ...buildSupplementalMatchesByDay('yesterday'),
      ...buildSupplementalMatchesByDay('tomorrow'),
    ];
    const supplementalFound = allSupplemental.find((m) => m.id === matchId);

    if (supplementalFound) {
      const detail = buildRichMatchDetail(supplementalFound, env.NODE_ENV === 'test');
      res.json({ detail });
      return;
    }

    if (!UUID_REGEX.test(matchId)) {
      throw new HttpError(404, 'Match not found.');
    }

    const supabase = createPublicSupabaseClient();
    const { data, error } = await supabase
      .from('esports_matches')
      .select(MATCH_SELECT)
      .eq('id', matchId)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }
    if (!data) {
      throw new HttpError(404, 'Match not found.');
    }

    const detail = buildRichMatchDetail(data as any, env.NODE_ENV === 'test');
    res.json({ detail });
  } catch (err) {
    next(err);
  }
});

esportsRouter.get('/tournaments/:tournamentId/detail', async (req, res, next) => {
  try {
    const tournamentId = String(req.params.tournamentId);
    const fallbackGameSlug =
      typeof req.query.game_slug === 'string' ? req.query.game_slug : undefined;
    const fallbackName = typeof req.query.name === 'string' ? req.query.name : undefined;

    let tournamentRecord: {
      id: string;
      tournament_name: string;
      tier_level?: string | null;
      prize_pool_united_states_dollars?: number | null;
      game: { id: string; slug: string; full_name: string } | null;
    } | null = CATALOG_TOURNAMENTS[tournamentId] ?? null;

    if (!tournamentRecord && UUID_REGEX.test(tournamentId)) {
      const supabase = createPublicSupabaseClient();
      const { data, error } = await supabase
        .from('esports_tournaments')
        .select(
          'id, tournament_name, tier_level, prize_pool_united_states_dollars, game:games (id, slug, full_name)',
        )
        .eq('id', tournamentId)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }
      if (data) {
        tournamentRecord = data as any;
      }
    }

    if (!tournamentRecord && (fallbackGameSlug || fallbackName)) {
      const slug = fallbackGameSlug || 'valorant';
      const niceGameName = slug
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      tournamentRecord = {
        id: tournamentId,
        tournament_name: fallbackName || `${niceGameName} Championship`,
        tier_level: 'S-Tier',
        prize_pool_united_states_dollars: 250000,
        game: { id: `game-${slug}`, slug, full_name: niceGameName },
      };
    }

    if (!tournamentRecord) {
      throw new HttpError(404, 'Tournament not found.');
    }

    const detail = buildTournamentDetail(tournamentRecord, env.NODE_ENV === 'test');

    // Collect tournament matches (DB + supplemental for same game/tournament)
    let dbMatches: Array<Record<string, any>> = [];
    if (env.NODE_ENV !== 'test') {
      try {
        const supabase = createPublicSupabaseClient();
        const { data } = await supabase
          .from('esports_matches')
          .select(MATCH_SELECT)
          .order('scheduled_start_timestamp', { ascending: true })
          .limit(40);
        dbMatches = (data ?? []) as Array<Record<string, any>>;
      } catch {
        dbMatches = [];
      }
    }

    const gameSlug = detail.game.slug;
    const combinedMatches: Array<Record<string, any>> = [
      ...dbMatches,
      ...buildTodayFlagshipMatches(),
      ...buildSupplementalMatchesByDay('yesterday'),
      ...buildSupplementalMatchesByDay('tomorrow'),
    ].filter(
      (m) =>
        m.tournament?.id === tournamentId ||
        (m.tournament?.tournament_name &&
          m.tournament.tournament_name.toLowerCase() ===
            detail.tournament_name.toLowerCase()) ||
        m.game?.slug === gameSlug,
    );

    // Deduplicate by id
    const uniqueMatchesMap = new Map<string, Record<string, any>>();
    for (const m of combinedMatches) {
      if (!uniqueMatchesMap.has(m.id)) uniqueMatchesMap.set(m.id, m);
    }
    let matches = Array.from(uniqueMatchesMap.values());

    if (env.NODE_ENV !== 'test' && matches.length > 0) {
      const orgBatch: Array<{
        short_tag: string;
        full_name: string;
        logo_image_address?: string | null;
      }> = [];
      for (const m of matches) {
        if (m.home_roster?.organization) orgBatch.push(m.home_roster.organization);
        if (m.away_roster?.organization) orgBatch.push(m.away_roster.organization);
      }
      const logoMap = esportsMediaResolver.getCachedOrganizationsAndWarm(orgBatch);
      matches = enrichMatchRowsWithLogos(matches, logoMap);
    }

    res.json({ tournament: detail, matches });
  } catch (err) {
    next(err);
  }
});

esportsRouter.get('/organizations', async (req, res, next) => {
  try {
    const supabase = createPublicSupabaseClient();
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    let query = supabase
      .from('esports_organizations')
      .select(
        `
        id,
        full_name,
        short_tag,
        region_name,
        country_code,
        logo_image_address,
        verification_status,
        official_web_address,
        rosters:esports_rosters (
          id,
          roster_name,
          world_ranking_position,
          game:games (id, slug, full_name)
        )
      `,
      )
      .order('full_name', { ascending: true })
      .limit(100);

    if (search.length > 0) {
      query = query.or(`full_name.ilike.%${search}%,short_tag.ilike.%${search}%`);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    const dbOrganizations = data ?? [];
    const seenTags = new Set(dbOrganizations.map((org) => org.short_tag.toUpperCase()));
    const searchLower = search.toLowerCase();

    const extraOrgs = GLOBAL_ESPORTS_ORGS.filter((org) => {
      if (seenTags.has(org.short_tag.toUpperCase())) return false;
      if (!searchLower) return true;
      return (
        org.full_name.toLowerCase().includes(searchLower) ||
        org.short_tag.toLowerCase().includes(searchLower) ||
        org.region_name.toLowerCase().includes(searchLower)
      );
    }).map((org) => ({
      id: org.id,
      full_name: org.full_name,
      short_tag: org.short_tag,
      region_name: org.region_name,
      country_code: org.country_code,
      logo_image_address: null as string | null,
      verification_status: 'verified' as const,
      official_web_address: null as string | null,
      rosters: org.game_slugs.map((slug) => ({
        id: `${org.id}-${slug}`,
        roster_name: `${org.full_name} ${slug}`,
        world_ranking_position: null,
        game: { id: `game-${slug}`, slug, full_name: slug },
      })),
    }));

    let organizations = [...dbOrganizations, ...extraOrgs].sort((a, b) =>
      a.full_name.localeCompare(b.full_name),
    );

    if (env.NODE_ENV !== 'test' && organizations.length > 0) {
      const logoMap = esportsMediaResolver.getCachedOrganizationsAndWarm(organizations);
      organizations = organizations.map((org) => ({
        ...org,
        logo_image_address:
          toProxiedMediaPath(org.logo_image_address) ??
          logoMap.get(org.short_tag.toUpperCase()) ??
          null,
      }));
    }

    res.json({ organizations });
  } catch (err) {
    next(err);
  }
});

/**
 * Allows authenticated users to register a missing esports organization / squad
 * (community_registered), creates its active roster for the chosen game, and optionally auto-follows it.
 */
esportsRouter.post('/organizations/register', requireAuth, async (req, res, next) => {
  try {
    const parsedInput = RegisterEsportsOrganizationSchema.parse(req.body);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data: gameRow, error: gameError } = await supabase
      .from('games')
      .select('id, slug, full_name')
      .eq('id', parsedInput.game_id)
      .single();

    if (gameError || !gameRow) {
      throw new HttpError(404, 'Selected game was not found.');
    }

    const { data: createdOrg, error: orgError } = await supabase
      .from('esports_organizations')
      .insert({
        full_name: parsedInput.full_name,
        short_tag: parsedInput.short_tag,
        region_name: parsedInput.region_name,
        country_code: parsedInput.country_code ?? null,
        official_web_address: parsedInput.official_web_address ?? null,
        verification_status: 'community_registered',
        submitted_by_user_id: req.authUser!.id,
      })
      .select(
        'id, full_name, short_tag, region_name, country_code, verification_status, official_web_address',
      )
      .single();

    if (orgError || !createdOrg) {
      throw new Error(orgError?.message ?? 'Failed to register esports organization.');
    }

    const { data: createdRoster, error: rosterError } = await supabase
      .from('esports_rosters')
      .insert({
        organization_id: createdOrg.id,
        game_id: gameRow.id,
        roster_name: `${createdOrg.full_name} ${gameRow.full_name}`,
        competitive_tier: 'Community',
      })
      .select('id, roster_name')
      .single();

    if (rosterError) {
      throw new Error(rosterError.message);
    }

    let autoFollowed = false;
    if (parsedInput.auto_follow) {
      await supabase.from('user_follows').upsert(
        {
          user_id: req.authUser!.id,
          target_entity_type: 'organization',
          target_entity_id: createdOrg.id,
          notify_before_match_minutes: 15,
          notify_on_match_start: true,
          notify_on_match_result: true,
          show_in_home_widget: true,
        },
        { onConflict: 'user_id,target_entity_type,target_entity_id' },
      );
      autoFollowed = true;
    }

    res.status(201).json({
      organization: {
        ...createdOrg,
        rosters: createdRoster ? [{ ...createdRoster, game: gameRow }] : [],
      },
      auto_followed: autoFollowed,
    });
  } catch (err) {
    next(err);
  }
});

esportsRouter.get('/players', async (_req, res, next) => {
  try {
    const supabase = createPublicSupabaseClient();
    const { data, error } = await supabase
      .from('esports_players')
      .select(
        `
        id,
        in_game_handle,
        full_legal_name,
        nationality_country_code,
        primary_role,
        photo_image_address,
        current_roster:esports_rosters (
          id,
          roster_name,
          game:games (id, slug, full_name),
          organization:esports_organizations (id, full_name, short_tag, logo_image_address)
        )
      `,
      )
      .order('in_game_handle', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    const dbPlayers = data ?? [];
    const seenHandles = new Set(
      (dbPlayers as Array<Record<string, any>>).map((p) =>
        String(p.in_game_handle).trim().toLowerCase(),
      ),
    );

    const extraPlayers = GLOBAL_PRO_PLAYERS.filter(
      (p) => !seenHandles.has(p.in_game_handle.trim().toLowerCase()),
    ).map((p) => ({
      id: p.id,
      in_game_handle: p.in_game_handle,
      full_legal_name: p.full_legal_name,
      nationality_country_code: p.nationality_country_code,
      primary_role: p.primary_role,
      photo_image_address: null as string | null,
      current_roster: {
        id: `${p.id}-roster`,
        roster_name: `${p.org_name} ${p.game_name}`,
        game: { id: `game-${p.game_slug}`, slug: p.game_slug, full_name: p.game_name },
        organization: {
          id: `org-${p.org_tag.toLowerCase()}`,
          full_name: p.org_name,
          short_tag: p.org_tag,
          logo_image_address: null as string | null,
        },
      },
    }));

    let players = [...(dbPlayers as Array<Record<string, any>>), ...extraPlayers].sort((a, b) =>
      String(a.in_game_handle).localeCompare(String(b.in_game_handle)),
    );

    if (env.NODE_ENV !== 'test' && players.length > 0) {
      const playerInputs = players.map((p) => ({
        in_game_handle: p.in_game_handle,
        photo_image_address: p.photo_image_address,
        game_slug: p.current_roster?.game?.slug ?? null,
      }));
      const orgInputs = players.map((p) => p.current_roster?.organization).filter(Boolean);
      const photoMap = esportsMediaResolver.getCachedPlayersAndWarm(playerInputs);
      const logoMap = esportsMediaResolver.getCachedOrganizationsAndWarm(orgInputs);

      players = players.map((p) => ({
        ...p,
        photo_image_address:
          toProxiedMediaPath(p.photo_image_address) ??
          photoMap.get(String(p.in_game_handle).trim().toLowerCase()) ??
          null,
        current_roster: p.current_roster
          ? {
              ...p.current_roster,
              organization: p.current_roster.organization
                ? {
                    ...p.current_roster.organization,
                    logo_image_address:
                      toProxiedMediaPath(p.current_roster.organization.logo_image_address) ??
                      logoMap.get(String(p.current_roster.organization.short_tag).toUpperCase()) ??
                      null,
                  }
                : null,
            }
          : null,
      }));
    }

    res.json({ players });
  } catch (err) {
    next(err);
  }
});

esportsRouter.get('/follows', requireAuth, async (req, res, next) => {
  try {
    const supabase = createUserScopedSupabaseClient(req.accessToken!);
    const { data, error } = await supabase
      .from('user_follows')
      .select(
        'id, target_entity_type, target_entity_id, notify_before_match_minutes, notify_on_match_start, notify_on_match_result, show_in_home_widget, created_at',
      )
      .eq('user_id', req.authUser!.id)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    res.json({ follows: data ?? [] });
  } catch (err) {
    next(err);
  }
});

esportsRouter.post('/follows', requireAuth, async (req, res, next) => {
  try {
    const parsedInput = UpsertUserFollowSchema.parse(req.body);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data, error } = await supabase
      .from('user_follows')
      .upsert(
        {
          user_id: req.authUser!.id,
          ...parsedInput,
        },
        { onConflict: 'user_id,target_entity_type,target_entity_id' },
      )
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    res.status(201).json({ follow: data });
  } catch (err) {
    next(err);
  }
});

esportsRouter.delete(
  '/follows/:targetEntityType/:targetEntityId',
  requireAuth,
  async (req, res, next) => {
    try {
      const targetEntityType = String(req.params.targetEntityType);
      const targetEntityId = String(req.params.targetEntityId);

      if (!FOLLOW_ENTITY_TYPES.includes(targetEntityType as (typeof FOLLOW_ENTITY_TYPES)[number])) {
        throw new HttpError(400, 'Invalid target_entity_type.');
      }

      const supabase = createUserScopedSupabaseClient(req.accessToken!);
      const { error } = await supabase
        .from('user_follows')
        .delete()
        .eq('user_id', req.authUser!.id)
        .eq('target_entity_type', targetEntityType)
        .eq('target_entity_id', targetEntityId);

      if (error) {
        throw new Error(error.message);
      }

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

esportsRouter.post('/push-token', requireAuth, async (req, res, next) => {
  try {
    const { expo_push_notification_token } = RegisterPushTokenSchema.parse(req.body);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { error } = await supabase
      .from('user_profiles')
      .update({ expo_push_notification_token })
      .eq('id', req.authUser!.id);

    if (error) {
      throw new Error(error.message);
    }

    res.json({ registered: true });
  } catch (err) {
    next(err);
  }
});

/**
 * Compact JSON payload consumed by the mobile app to populate
 * iOS WidgetKit (App Groups) and Android Glance Home Screen Widgets.
 */
esportsRouter.get('/widget-snapshot', requireAuth, async (req, res, next) => {
  try {
    const followedRosters = await resolveFollowedRosterIds(
      req.accessToken!,
      req.authUser!.id,
      true,
    );

    if (followedRosters.size === 0) {
      res.json({ snapshot: buildWidgetMatchSnapshot([]) });
      return;
    }

    const supabase = createPublicSupabaseClient();
    const { data, error } = await supabase
      .from('esports_matches')
      .select(MATCH_SELECT)
      .in('match_status', ['live', 'scheduled'])
      .order('scheduled_start_timestamp', { ascending: true })
      .limit(40);

    if (error) {
      throw new Error(error.message);
    }

    const matchingRows = (data ?? []).filter(
      (m) => followedRosters.has(m.home_roster_id) || followedRosters.has(m.away_roster_id),
    ) as unknown as WidgetCandidateMatch[];

    res.json({
      snapshot: buildWidgetMatchSnapshot(matchingRows),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Live search across Supabase catalog + Liquipedia/Wikipedia OpenSearch
 * so users can find and select any team or player (e.g. OWWC Mexico, LATAM tier-2 squads).
 */
esportsRouter.get('/search', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const type = typeof req.query.type === 'string' ? req.query.type : 'all';

    if (q.length < 2) {
      res.json({ teams: [], players: [], external_results: [] });
      return;
    }

    const qLower = q.toLowerCase();
    const supabase = createPublicSupabaseClient();

    const [orgQuery, playerQuery] = await Promise.all([
      type === 'player'
        ? Promise.resolve({ data: [] as Array<Record<string, any>> })
        : supabase
            .from('esports_organizations')
            .select('id, full_name, short_tag, region_name, country_code, logo_image_address, official_web_address')
            .or(`full_name.ilike.%${q}%,short_tag.ilike.%${q}%`)
            .limit(15),
      type === 'team'
        ? Promise.resolve({ data: [] as Array<Record<string, any>> })
        : supabase
            .from('esports_players')
            .select('id, in_game_handle, full_legal_name, nationality_country_code, primary_role, photo_image_address')
            .or(`in_game_handle.ilike.%${q}%,full_legal_name.ilike.%${q}%`)
            .limit(15),
    ]);

    const dbTeams = (orgQuery.data ?? []).map((o) => ({
      id: o.id,
      full_name: o.full_name,
      short_tag: o.short_tag,
      region_name: o.region_name,
      country_code: o.country_code,
      logo_image_address: toProxiedMediaPath(o.logo_image_address),
      official_web_address: o.official_web_address,
      source: 'catalog' as const,
    }));

    const dbPlayers = (playerQuery.data ?? []).map((p) => ({
      id: p.id,
      in_game_handle: p.in_game_handle,
      full_legal_name: p.full_legal_name,
      nationality_country_code: p.nationality_country_code,
      primary_role: p.primary_role,
      photo_image_address: toProxiedMediaPath(p.photo_image_address),
      source: 'catalog' as const,
    }));

    const externalResults: Array<{
      id: string;
      name: string;
      short_tag: string;
      description: string;
      liquipedia_url: string;
      source: 'liquipedia_search';
    }> = [];

    if (env.NODE_ENV !== 'test') {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const wikiSearchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(`${q} esports`)}&limit=5&format=json`;
        const resp = await fetch(wikiSearchUrl, {
          headers: { 'User-Agent': env.LIQUIPEDIA_USER_AGENT },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (resp.ok) {
          const parsed = (await resp.json()) as [string, string[], string[], string[]];
          const titles = parsed[1] ?? [];
          const descs = parsed[2] ?? [];
          for (let i = 0; i < titles.length; i += 1) {
            const title = titles[i];
            if (!title) continue;
            const cleanTag = title
              .replace(/[^A-Za-z0-9 ]/g, '')
              .split(/\s+/)
              .map((w) => w[0] ?? '')
              .join('')
              .slice(0, 4)
              .toUpperCase();
            externalResults.push({
              id: `ext-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              name: title,
              short_tag: cleanTag || q.slice(0, 4).toUpperCase(),
              description: descs[i] || 'Equipo / jugador encontrado vía búsqueda abierta',
              liquipedia_url: `https://liquipedia.net/index.php?search=${encodeURIComponent(title)}`,
              source: 'liquipedia_search',
            });
          }
        }
      } catch {
        // Non-fatal fallback
      }
    }

    // Always offer a direct Liquipedia lookup option if query isn't matched exactly
    const hasExactTeam = dbTeams.some((t) => t.full_name.toLowerCase().includes(qLower));
    if (!hasExactTeam) {
      const slug = q.replace(/\s+/g, '_');
      externalResults.unshift({
        id: `custom-${qLower.replace(/[^a-z0-9]+/g, '-')}`,
        name: q,
        short_tag: q
          .replace(/[^A-Za-z0-9 ]/g, '')
          .split(/\s+/)
          .map((w) => w[0] ?? '')
          .join('')
          .slice(0, 4)
          .toUpperCase() || 'PRO',
        description: 'Buscar y vincular desde Liquipedia',
        liquipedia_url: `https://liquipedia.net/index.php?search=${encodeURIComponent(slug)}`,
        source: 'liquipedia_search',
      });
    }

    res.json({
      teams: dbTeams,
      players: dbPlayers,
      external_results: externalResults.slice(0, 6),
    });
  } catch (err) {
    next(err);
  }
});

const StartProClaimSchema = z.object({
  requester_gamertag: z.string().trim().min(2).max(60),
  target_player_handle: z.string().trim().min(2).max(60),
  target_team_name: z.string().trim().max(80).optional().default(''),
  proof_platform: z.enum(['x', 'twitch', 'liquipedia', 'discord', 'instagram']).default('x'),
  proof_url: z.string().trim().url().max(300),
});

const ALLOWED_PROOF_HOSTS = new Set([
  'x.com',
  'www.x.com',
  'twitter.com',
  'www.twitter.com',
  'twitch.tv',
  'www.twitch.tv',
  'liquipedia.net',
  'instagram.com',
  'www.instagram.com',
  'youtube.com',
  'www.youtube.com',
  'discord.gg',
]);

function isSafeProofUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PROOF_HOSTS.has(host) || host.endsWith('.liquipedia.net');
  } catch {
    return false;
  }
}

function generateVerificationCode(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `GH-${digits}`;
}

/**
 * Step 1 of anti-impersonation Pro Player verification:
 * generates a unique GH-XXXXXX challenge code and stores a pending request.
 */
esportsRouter.post('/pro-claims/start', optionalAuth, async (req, res, next) => {
  try {
    const parsed = StartProClaimSchema.parse(req.body);
    if (!isSafeProofUrl(parsed.proof_url)) {
      throw new HttpError(
        400,
        'La URL de verificación debe ser HTTPS de X, Twitch, Liquipedia, Instagram o YouTube.',
      );
    }

    const code = generateVerificationCode();
    let claimId = `claim-${Date.now()}`;

    try {
      const supabase = createPublicSupabaseClient();
      const { data, error } = await supabase
        .from('pro_claim_requests')
        .insert({
          requester_user_id: req.authUser?.id ?? null,
          requester_gamertag: parsed.requester_gamertag,
          target_player_handle: parsed.target_player_handle,
          target_team_name: parsed.target_team_name || null,
          verification_code: code,
          proof_platform: parsed.proof_platform,
          proof_url: parsed.proof_url,
          status: 'pending',
        })
        .select('id')
        .maybeSingle();

      if (!error && data?.id) {
        claimId = data.id;
      }
    } catch {
      // Allow local/test fallback without DB
    }

    res.status(201).json({
      claim: {
        id: claimId,
        target_player_handle: parsed.target_player_handle,
        verification_code: code,
        proof_url: parsed.proof_url,
        status: 'pending',
        instructions: `Coloca temporalmente el código ${code} en la bio de tu perfil oficial y presiona "Verificar bio ahora", o espera aprobación manual del equipo GamingHub.`,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Step 2: Automated bio-code verification on Cloudflare Edge.
 * Only marks verified when the exact GH-XXXXXX code appears in the official public profile.
 */
esportsRouter.post('/pro-claims/:id/verify-bio', optionalAuth, async (req, res, next) => {
  try {
    const BodySchema = z.object({
      proof_url: z.string().trim().url(),
      verification_code: z.string().trim().regex(/^GH-\d{6}$/),
    });
    const parsed = BodySchema.parse(req.body);

    if (!isSafeProofUrl(parsed.proof_url)) {
      throw new HttpError(400, 'URL de perfil no permitida para verificación.');
    }

    let matched = false;
    if (env.NODE_ENV !== 'test') {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const response = await fetch(parsed.proof_url, {
          headers: { 'User-Agent': env.LIQUIPEDIA_USER_AGENT },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (response.ok) {
          const text = await response.text();
          matched = text.includes(parsed.verification_code);
        }
      } catch {
        matched = false;
      }
    }

    if (matched) {
      const admin = createAdminSupabaseClient();
      if (admin) {
        await admin
          .from('pro_claim_requests')
          .update({
            status: 'verified',
            auto_verified: true,
            reviewed_at: new Date().toISOString(),
            reviewer_note: 'Auto-verificado por código en bio pública.',
          })
          .eq('id', req.params.id);
      }
    }

    res.json({
      verified: matched,
      status: matched ? 'verified' : 'pending',
      message: matched
        ? '¡Identidad confirmada! El código coincide en tu perfil oficial.'
        : 'Todavía no detectamos el código en tu bio pública. Tu solicitud quedó en revisión manual segura por el equipo de GamingHub.',
    });
  } catch (err) {
    next(err);
  }
});
