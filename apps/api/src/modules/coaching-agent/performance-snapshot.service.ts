import {
  calculateKillDeathAssistRatio,
  calculateWinRatePercentage,
} from '@gaminghub/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PerformanceSnapshot } from './provider.interface.js';

export interface RawScrimmageSnapshotRow {
  map_name: string;
  match_outcome: 'victory' | 'defeat' | 'draw';
  tactical_notes: string | null;
  player_performances: Array<{
    user_id: string | null;
    played_role: string;
    eliminations_count: number;
    deaths_count: number;
    assists_count: number;
    average_damage_per_round: number | null;
    headshot_percentage: number | null;
  }>;
}

export function computePerformanceSnapshotFromMatches(
  matches: RawScrimmageSnapshotRow[],
  userId: string,
): PerformanceSnapshot {
  if (matches.length === 0) {
    return {
      recent_matches_count: 0,
      win_rate_percentage: null,
      average_kill_death_assist_ratio: null,
      average_damage_per_round: null,
      average_headshot_percentage: null,
      weakest_map_name: null,
      most_played_role: null,
      recent_tactical_notes: [],
    };
  }

  let victories = 0;
  let totalKills = 0;
  let totalDeaths = 0;
  let totalAssists = 0;
  let perfCount = 0;
  let adrSum = 0;
  let adrCount = 0;
  let hsSum = 0;
  let hsCount = 0;

  const mapRecord = new Map<string, { played: number; won: number }>();
  const roleCounter = new Map<string, number>();
  const tacticalNotes: string[] = [];

  for (const match of matches) {
    if (match.match_outcome === 'victory') victories += 1;

    const currentMap = mapRecord.get(match.map_name) ?? { played: 0, won: 0 };
    currentMap.played += 1;
    if (match.match_outcome === 'victory') currentMap.won += 1;
    mapRecord.set(match.map_name, currentMap);

    if (match.tactical_notes && match.tactical_notes.trim().length > 0 && tacticalNotes.length < 3) {
      tacticalNotes.push(match.tactical_notes.trim());
    }

    const performances = Array.isArray(match.player_performances)
      ? match.player_performances
      : [];
    const userPerf = performances.find((p) => p.user_id === userId) ?? performances[0];

    if (userPerf) {
      perfCount += 1;
      totalKills += userPerf.eliminations_count;
      totalDeaths += userPerf.deaths_count;
      totalAssists += userPerf.assists_count;

      if (userPerf.average_damage_per_round != null) {
        adrSum += Number(userPerf.average_damage_per_round);
        adrCount += 1;
      }
      if (userPerf.headshot_percentage != null) {
        hsSum += Number(userPerf.headshot_percentage);
        hsCount += 1;
      }

      roleCounter.set(userPerf.played_role, (roleCounter.get(userPerf.played_role) ?? 0) + 1);
    }
  }

  let weakestMapName: string | null = null;
  let lowestWinRate = 101;
  for (const [mapName, counts] of mapRecord.entries()) {
    const mapWinRate = calculateWinRatePercentage(counts.won, counts.played);
    if (mapWinRate < lowestWinRate) {
      lowestWinRate = mapWinRate;
      weakestMapName = mapName;
    }
  }

  let mostPlayedRole: string | null = null;
  let highestRoleCount = 0;
  for (const [role, count] of roleCounter.entries()) {
    if (count > highestRoleCount) {
      highestRoleCount = count;
      mostPlayedRole = role;
    }
  }

  return {
    recent_matches_count: matches.length,
    win_rate_percentage: calculateWinRatePercentage(victories, matches.length),
    average_kill_death_assist_ratio:
      perfCount > 0 ? calculateKillDeathAssistRatio(totalKills, totalDeaths, totalAssists) : null,
    average_damage_per_round: adrCount > 0 ? Number((adrSum / adrCount).toFixed(1)) : null,
    average_headshot_percentage: hsCount > 0 ? Number((hsSum / hsCount).toFixed(1)) : null,
    weakest_map_name: weakestMapName,
    most_played_role: mostPlayedRole,
    recent_tactical_notes: tacticalNotes,
  };
}

export async function fetchUserPerformanceSnapshot(
  supabase: SupabaseClient,
  userId: string,
  gameId: string,
): Promise<PerformanceSnapshot> {
  const { data, error } = await supabase
    .from('scrimmage_matches')
    .select(
      `
      map_name,
      match_outcome,
      tactical_notes,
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
    .eq('game_id', gameId)
    .order('played_at', { ascending: false })
    .limit(10);

  if (error) {
    throw new Error(`Failed to fetch scrimmage snapshot: ${error.message}`);
  }

  const rows = (data ?? []) as unknown as RawScrimmageSnapshotRow[];
  return computePerformanceSnapshotFromMatches(rows, userId);
}
