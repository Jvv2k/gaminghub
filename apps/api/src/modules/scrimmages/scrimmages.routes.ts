import { Router } from 'express';
import {
  calculateKillDeathAssistRatio,
  calculateWinRatePercentage,
  CreateScrimmageMatchSchema,
} from '@gaminghub/shared';
import { createUserScopedSupabaseClient } from '../../config/supabase.js';
import { requireAuth } from '../../middleware/auth.js';

export const scrimmagesRouter = Router();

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
