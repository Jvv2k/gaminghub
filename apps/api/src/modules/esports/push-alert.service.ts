import type { WidgetMatchSnapshot } from '@gaminghub/shared';
import { buildBattleRoyaleLobbyState } from './match-detail.service.js';

export interface WidgetCandidateMatch {
  id: string;
  match_status: 'scheduled' | 'live' | 'completed' | 'postponed' | 'cancelled';
  home_roster_score: number;
  away_roster_score: number;
  best_of_maps_count: number;
  scheduled_start_timestamp: string;
  game?: { slug?: string; full_name?: string } | null;
  tournament?: { tournament_name?: string } | null;
  home_roster?: { organization?: { short_tag?: string; full_name?: string } | null } | null;
  away_roster?: { organization?: { short_tag?: string; full_name?: string } | null } | null;
}

export function buildWidgetMatchSnapshot(
  matches: WidgetCandidateMatch[],
  nowIso = new Date().toISOString(),
): WidgetMatchSnapshot {
  const liveMatch = matches.find((m) => m.match_status === 'live');
  const upcomingMatches = matches
    .filter((m) => m.match_status === 'scheduled')
    .sort(
      (a, b) =>
        new Date(a.scheduled_start_timestamp).getTime() -
        new Date(b.scheduled_start_timestamp).getTime(),
    );

  const featured = liveMatch ?? upcomingMatches[0] ?? matches[0] ?? null;
  const brLobby = featured
    ? buildBattleRoyaleLobbyState(featured.game?.slug, featured.match_status)
    : null;

  return {
    generated_at: nowIso,
    has_followed_match: featured !== null,
    featured_match: featured
      ? {
          match_id: featured.id,
          match_format_kind: brLobby ? 'battle_royale' : 'head_to_head',
          game_slug: featured.game?.slug ?? undefined,
          game_name: featured.game?.full_name ?? 'Esports',
          tournament_name: featured.tournament?.tournament_name ?? 'Tournament',
          match_status: featured.match_status,
          home_team_tag: featured.home_roster?.organization?.short_tag ?? 'HOME',
          home_team_name:
            featured.home_roster?.organization?.full_name ??
            featured.home_roster?.organization?.short_tag ??
            'HOME',
          away_team_tag: featured.away_roster?.organization?.short_tag ?? 'AWAY',
          away_team_name:
            featured.away_roster?.organization?.full_name ??
            featured.away_roster?.organization?.short_tag ??
            'AWAY',
          home_roster_score: featured.home_roster_score,
          away_roster_score: featured.away_roster_score,
          best_of_maps_count: featured.best_of_maps_count,
          scheduled_start_timestamp: featured.scheduled_start_timestamp,
          battle_royale_lobby: brLobby
            ? {
                format_label: brLobby.format_label,
                current_game_number: brLobby.current_game_number,
                total_games_count: brLobby.total_games_count,
                top_3: brLobby.top_standings.slice(0, 3).map((s) => ({
                  rank: s.rank,
                  players_label: s.team_or_duo_name,
                  org_tag: s.org_tag,
                  wins: s.wins,
                  points: s.points,
                })),
              }
            : null,
        }
      : null,
    upcoming_matches: upcomingMatches.slice(0, 2).map((u) => ({
      match_id: u.id,
      home_team_tag: u.home_roster?.organization?.short_tag ?? 'HOME',
      home_team_name: u.home_roster?.organization?.full_name ?? 'Home',
      away_team_tag: u.away_roster?.organization?.short_tag ?? 'AWAY',
      away_team_name: u.away_roster?.organization?.full_name ?? 'Away',
      scheduled_start_timestamp: u.scheduled_start_timestamp,
    })),
    upcoming_count: upcomingMatches.length,
  };
}

export interface ExpoPushPayload {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export function isValidExpoPushToken(token: string): boolean {
  return /^ExponentPushToken\[.+\]$/.test(token) || /^ExpoPushToken\[.+\]$/.test(token);
}

export async function dispatchExpoPushNotifications(
  messages: ExpoPushPayload[],
): Promise<{ sentCount: number; skippedCount: number }> {
  const validMessages = messages.filter((msg) => isValidExpoPushToken(msg.to));
  const skippedCount = messages.length - validMessages.length;

  if (validMessages.length === 0) {
    return { sentCount: 0, skippedCount };
  }

  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(validMessages),
  });

  if (!response.ok) {
    throw new Error(`Expo Push API HTTP ${response.status}`);
  }

  return { sentCount: validMessages.length, skippedCount };
}
