import { Router } from 'express';
import {
  calculateKillDeathAssistRatio,
  calculateWinRatePercentage,
  CreateScrimmageMatchSchema,
} from '@gaminghub/shared';
import { z } from 'zod';
import { createUserScopedSupabaseClient } from '../../config/supabase.js';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error-handler.js';
import { scanScoreboardScreenshot } from './scoreboard-scanner.service.js';
import {
  GAMING_ACCOUNT_PROVIDERS,
  scrimsHubStore,
  type GamingPlatformId,
} from './scrims-hub.service.js';

export const scrimmagesRouter = Router();

const CreateChallengeSchema = z.object({
  game_slug: z.string().min(2).max(60),
  game_name: z.string().min(2).max(80),
  region: z.string().min(2).max(60),
  rank_requirement: z.string().min(2).max(60),
  best_of: z.union([z.literal(1), z.literal(3), z.literal(5)]).default(3),
  veto_mode: z.enum(['official', 'gaminghub_quick']).default('official'),
  scheduled_time_label: z.string().min(2).max(60),
  host_team_name: z.string().min(2).max(60),
  host_captain_handle: z.string().min(2).max(50),
  notes: z.string().max(300).optional(),
});

const AcceptChallengeSchema = z.object({
  guest_team_name: z.string().min(2).max(60),
  guest_captain_handle: z.string().min(2).max(50),
  roster_members: z
    .array(z.object({ handle: z.string().min(1).max(50), role: z.string().max(40).optional() }))
    .max(6)
    .optional(),
});

const VetoActionSchema = z.object({
  map_name: z.string().min(1).max(60),
  action: z.enum(['ban', 'pick']).optional(),
  team_name: z.string().max(60).optional(),
});

const RosterCheckInSchema = z.object({
  side: z.enum(['host', 'guest']),
  slot_number: z.coerce.number().int().min(1).max(6),
  status: z.enum(['confirmed', 'invited', 'declined', 'empty', 'external_guest']),
  player_handle: z.string().max(50).nullable().optional(),
});

const ReportResultSchema = z.object({
  home_score: z.coerce.number().int().min(0).max(99),
  away_score: z.coerce.number().int().min(0).max(99),
  map_name: z.string().max(60).optional(),
  reported_by: z.string().min(1).max(60),
  source: z.enum(['auto_api', 'ai_scan', 'manual']).default('manual'),
  confirm_opponent: z.boolean().optional(),
});

const ScanScoreboardSchema = z.object({
  image_base64: z.string().min(4),
  mime_type: z.string().default('image/jpeg'),
  game_slug: z.string().optional(),
});

const CreateLftSchema = z.object({
  kind: z.enum(['lft', 'lfp']),
  game_slug: z.string().min(2).max(60),
  game_name: z.string().min(2).max(80),
  title: z.string().min(4).max(120),
  author_handle: z.string().min(2).max(50),
  role_needed_or_played: z.string().min(2).max(60),
  rank_label: z.string().min(2).max(60),
  region: z.string().min(2).max(60),
  country_code: z.string().max(4).optional(),
  availability: z.string().min(2).max(80),
  linked_platforms: z
    .array(z.enum(['steam', 'riot', 'epic', 'battlenet', 'xbox', 'playstation', 'discord']))
    .optional(),
  discord_handle: z.string().min(2).max(60),
  bio: z.string().min(4).max(320),
});

const SyncAccountSchema = z.object({
  platform: z.enum(['steam', 'riot', 'epic', 'battlenet', 'xbox', 'playstation', 'discord']),
  handle: z.string().trim().min(2).max(80),
  game_slug: z.string().optional(),
});

// --- SCRIMS HUB: FINDER, SCHEDULED, DISCORD BOT, MAP VETO, RESULT, LFT, LINKED ACCOUNTS ---

scrimmagesRouter.get('/hub/challenges', (req, res) => {
  const gameSlug = typeof req.query.game_slug === 'string' ? req.query.game_slug : undefined;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  res.json({ challenges: scrimsHubStore.listChallenges({ gameSlug, status }) });
});

scrimmagesRouter.post('/hub/challenges', (req, res, next) => {
  try {
    const parsed = CreateChallengeSchema.parse(req.body);
    const challenge = scrimsHubStore.createChallenge(parsed);
    res.status(201).json({ challenge });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.post('/hub/challenges/:id/accept', async (req, res, next) => {
  try {
    const parsed = AcceptChallengeSchema.parse(req.body);
    const updated = await scrimsHubStore.acceptChallenge(String(req.params.id), parsed);
    if (!updated) throw new HttpError(404, 'Scrim challenge not found.');
    res.json({ challenge: updated });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.post('/hub/challenges/:id/veto', (req, res, next) => {
  try {
    const parsed = VetoActionSchema.parse(req.body);
    const updated = scrimsHubStore.applyVetoAction(String(req.params.id), parsed);
    if (!updated) throw new HttpError(404, 'Scrim challenge not found.');
    res.json({ challenge: updated });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.post('/hub/challenges/:id/checkin', (req, res, next) => {
  try {
    const parsed = RosterCheckInSchema.parse(req.body);
    const updated = scrimsHubStore.updateRosterSlot(String(req.params.id), parsed);
    if (!updated) throw new HttpError(404, 'Scrim challenge not found.');
    res.json({ challenge: updated });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.post('/hub/challenges/:id/result', (req, res, next) => {
  try {
    const parsed = ReportResultSchema.parse(req.body);
    const updated = scrimsHubStore.reportOrConfirmResult(String(req.params.id), parsed);
    if (!updated) throw new HttpError(404, 'Scrim challenge not found.');
    res.json({ challenge: updated });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.post('/hub/scan-scoreboard', async (req, res, next) => {
  try {
    const parsed = ScanScoreboardSchema.parse(req.body);
    const scan = await scanScoreboardScreenshot({
      imageBase64: parsed.image_base64,
      mimeType: parsed.mime_type,
      gameSlug: parsed.game_slug,
    });
    res.json({ scan });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.get('/hub/lft', (req, res) => {
  const gameSlug = typeof req.query.game_slug === 'string' ? req.query.game_slug : undefined;
  const kind = typeof req.query.kind === 'string' ? req.query.kind : undefined;
  res.json({ listings: scrimsHubStore.listLft({ gameSlug, kind }) });
});

scrimmagesRouter.post('/hub/lft', (req, res, next) => {
  try {
    const parsed = CreateLftSchema.parse(req.body);
    const listing = scrimsHubStore.createLft({
      ...parsed,
      linked_platforms: parsed.linked_platforms as GamingPlatformId[] | undefined,
    });
    res.status(201).json({ listing });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.get('/hub/accounts/providers', (_req, res) => {
  res.json({ providers: GAMING_ACCOUNT_PROVIDERS });
});

scrimmagesRouter.post('/hub/accounts/sync', async (req, res, next) => {
  try {
    const parsed = SyncAccountSchema.parse(req.body);
    const telemetry = await scrimsHubStore.syncGamingAccountStats(parsed);
    res.json({ telemetry });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const supabase = createUserScopedSupabaseClient(req.accessToken!);
    const gameId = typeof req.query.game_id === 'string' ? req.query.game_id : undefined;

    let query = supabase
      .from('scrimmage_matches')
      .select(
        `
        id,
        game_id,
        match_category,
        opponent_team_name,
        map_name,
        rounds_won_count,
        rounds_lost_count,
        match_outcome,
        duration_minutes,
        played_at,
        tactical_notes,
        game:games (id, slug, full_name),
        player_performances:scrimmage_player_performances (
          id,
          user_id,
          player_display_name,
          played_role,
          selected_character_name,
          eliminations_count,
          deaths_count,
          assists_count,
          average_damage_per_round,
          headshot_percentage,
          self_rating_score
        )
      `,
      )
      .order('played_at', { ascending: false })
      .limit(50);

    if (gameId) {
      query = query.eq('game_id', gameId);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    res.json({ scrimmages: data ?? [] });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.get('/stats/summary', requireAuth, async (req, res, next) => {
  try {
    const supabase = createUserScopedSupabaseClient(req.accessToken!);
    const gameId = typeof req.query.game_id === 'string' ? req.query.game_id : undefined;

    let query = supabase
      .from('scrimmage_matches')
      .select(
        `
        id,
        map_name,
        match_outcome,
        rounds_won_count,
        rounds_lost_count,
        player_performances:scrimmage_player_performances (
          user_id,
          played_role,
          eliminations_count,
          deaths_count,
          assists_count,
          average_damage_per_round,
          headshot_percentage
        )
      `,
      )
      .order('played_at', { ascending: false })
      .limit(100);

    if (gameId) {
      query = query.eq('game_id', gameId);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    const matches = data ?? [];
    const totalMatches = matches.length;
    const victoriesCount = matches.filter((m) => m.match_outcome === 'victory').length;
    const defeatsCount = matches.filter((m) => m.match_outcome === 'defeat').length;
    const drawsCount = matches.filter((m) => m.match_outcome === 'draw').length;

    const mapStats = new Map<string, { matches: number; wins: number }>();
    const roleStats = new Map<
      string,
      { matches: number; wins: number; kills: number; deaths: number; assists: number }
    >();

    let totalKills = 0;
    let totalDeaths = 0;
    let totalAssists = 0;
    let adrSum = 0;
    let adrCount = 0;
    let headshotSum = 0;
    let headshotCount = 0;

    for (const match of matches) {
      const currentMap = mapStats.get(match.map_name) ?? { matches: 0, wins: 0 };
      currentMap.matches += 1;
      if (match.match_outcome === 'victory') currentMap.wins += 1;
      mapStats.set(match.map_name, currentMap);

      const performances = Array.isArray(match.player_performances)
        ? match.player_performances
        : [];
      const myPerformance =
        performances.find((p) => p.user_id === req.authUser!.id) ?? performances[0];

      if (myPerformance) {
        totalKills += myPerformance.eliminations_count;
        totalDeaths += myPerformance.deaths_count;
        totalAssists += myPerformance.assists_count;
        if (myPerformance.average_damage_per_round != null) {
          adrSum += Number(myPerformance.average_damage_per_round);
          adrCount += 1;
        }
        if (myPerformance.headshot_percentage != null) {
          headshotSum += Number(myPerformance.headshot_percentage);
          headshotCount += 1;
        }

        const currentRole = roleStats.get(myPerformance.played_role) ?? {
          matches: 0,
          wins: 0,
          kills: 0,
          deaths: 0,
          assists: 0,
        };
        currentRole.matches += 1;
        if (match.match_outcome === 'victory') currentRole.wins += 1;
        currentRole.kills += myPerformance.eliminations_count;
        currentRole.deaths += myPerformance.deaths_count;
        currentRole.assists += myPerformance.assists_count;
        roleStats.set(myPerformance.played_role, currentRole);
      }
    }

    res.json({
      summary: {
        total_matches_count: totalMatches,
        victories_count: victoriesCount,
        defeats_count: defeatsCount,
        draws_count: drawsCount,
        win_rate_percentage: calculateWinRatePercentage(victoriesCount, totalMatches),
        average_kill_death_assist_ratio:
          totalMatches > 0
            ? calculateKillDeathAssistRatio(totalKills, totalDeaths, totalAssists)
            : 0,
        average_damage_per_round: adrCount > 0 ? Number((adrSum / adrCount).toFixed(1)) : null,
        average_headshot_percentage:
          headshotCount > 0 ? Number((headshotSum / headshotCount).toFixed(1)) : null,
        by_map: Array.from(mapStats.entries()).map(([map_name, values]) => ({
          map_name,
          matches_count: values.matches,
          victories_count: values.wins,
          win_rate_percentage: calculateWinRatePercentage(values.wins, values.matches),
        })),
        by_role: Array.from(roleStats.entries()).map(([played_role, values]) => ({
          played_role,
          matches_count: values.matches,
          win_rate_percentage: calculateWinRatePercentage(values.wins, values.matches),
          kill_death_assist_ratio: calculateKillDeathAssistRatio(
            values.kills,
            values.deaths,
            values.assists,
          ),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const parsedInput = CreateScrimmageMatchSchema.parse(req.body);
    const { player_performances, ...matchFields } = parsedInput;
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data: createdMatch, error: matchError } = await supabase
      .from('scrimmage_matches')
      .insert({
        ...matchFields,
        recorded_by_user_id: req.authUser!.id,
      })
      .select()
      .single();

    if (matchError || !createdMatch) {
      throw new Error(matchError?.message ?? 'Failed to create scrimmage match.');
    }

    const performancesPayload = player_performances.map((performance) => ({
      ...performance,
      scrimmage_match_id: createdMatch.id,
      user_id: performance.user_id ?? req.authUser!.id,
    }));

    const { data: createdPerformances, error: perfError } = await supabase
      .from('scrimmage_player_performances')
      .insert(performancesPayload)
      .select();

    if (perfError) {
      throw new Error(perfError.message);
    }

    res.status(201).json({
      scrimmage: {
        ...createdMatch,
        player_performances: createdPerformances ?? [],
      },
    });
  } catch (err) {
    next(err);
  }
});

scrimmagesRouter.delete('/:matchId', requireAuth, async (req, res, next) => {
  try {
    const matchId = String(req.params.matchId);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { error } = await supabase
      .from('scrimmage_matches')
      .delete()
      .eq('id', matchId)
      .eq('recorded_by_user_id', req.authUser!.id);

    if (error) {
      throw new Error(error.message);
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
