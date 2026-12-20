import type { WidgetMatchSnapshot } from '@gaminghub/shared';
import { StyleSheet, Text, View } from 'react-native';

import { TeamCrest } from '@/components/athetiks/team-crest';
import { HairlineDivider, LiveDot } from '@/components/athetiks/ui-primitives';
import { DisplayFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type WidgetSizeMode = '2x2' | '4x2';
export type WidgetFormatMode = 'head_to_head' | 'battle_royale';

function formatMatchTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Pronto';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

export const DEMO_H2H_WIDGET_SNAPSHOT: WidgetMatchSnapshot = {
  generated_at: new Date().toISOString(),
  has_followed_match: true,
  featured_match: {
    match_id: 'demo-vct-live',
    match_format_kind: 'head_to_head',
    game_slug: 'valorant',
    game_name: 'Valorant',
    tournament_name: 'VCT Americas',
    match_status: 'live',
    home_team_tag: 'SEN',
    home_team_name: 'Sentinels',
    away_team_tag: 'G2',
    away_team_name: 'G2 Esports',
    home_roster_score: 1,
    away_roster_score: 1,
    best_of_maps_count: 3,
    scheduled_start_timestamp: new Date().toISOString(),
    battle_royale_lobby: null,
  },
  upcoming_matches: [
    {
      match_id: 'demo-kru-lev',
      home_team_tag: 'KRU',
      home_team_name: 'KRÜ Esports',
      away_team_tag: 'LEV',
      away_team_name: 'Leviatán',
      scheduled_start_timestamp: new Date(Date.now() + 2 * 3600_000).toISOString(),
    },
    {
      match_id: 'demo-navi-vit',
      home_team_tag: 'NAVI',
      home_team_name: 'NAVI',
      away_team_tag: 'VIT',
      away_team_name: 'Team Vitality',
      scheduled_start_timestamp: new Date(Date.now() + 4 * 3600_000).toISOString(),
    },
  ],
  upcoming_count: 2,
};

export const DEMO_BR_WIDGET_SNAPSHOT: WidgetMatchSnapshot = {
  generated_at: new Date().toISOString(),
  has_followed_match: true,
  featured_match: {
    match_id: 'demo-fncs-live',
    match_format_kind: 'battle_royale',
    game_slug: 'fortnite',
    game_name: 'Fortnite',
    tournament_name: 'FNCS Global Championship',
    match_status: 'live',
    home_team_tag: 'FLCN',
    away_team_tag: 'DIG',
    home_roster_score: 0,
    away_roster_score: 0,
    best_of_maps_count: 6,
    scheduled_start_timestamp: new Date().toISOString(),
    battle_royale_lobby: {
      format_label: '50 Dúos',
      current_game_number: 5,
      total_games_count: 6,
      top_3: [
        { rank: 1, players_label: 'Peterbot & Pollo', org_tag: 'FLCN', wins: 2, points: 312 },
        { rank: 2, players_label: 'Bugha & Avivv', org_tag: 'DIG', wins: 1, points: 289 },
        { rank: 3, players_label: 'Veno & Vico', org_tag: 'KC', wins: 1, points: 271 },
      ],
    },
  },
  upcoming_count: 1,
};

/**
 * OLED Athletic Broadcast Match Widget (2x2 or 4x2) — supports both A vs B and Battle Royale Top 3.
 * Pure near-black surface, hairline dividers, Barlow Condensed tabular scores, zero noisy box outlines.
 */
export function MatchWidgetCard({
  snapshot,
  size = '4x2',
  antiSpoiler = false,
}: {
  snapshot: WidgetMatchSnapshot;
  size?: WidgetSizeMode;
  antiSpoiler?: boolean;
}) {
  const theme = useTheme();
  const featured = snapshot.featured_match;

  if (!featured) {
    return (
      <View style={[styles.widget4x2, { backgroundColor: theme.backgroundCard }]}>
        <Text style={[styles.metaEyebrow, { color: theme.textMuted }]}>GAMINGHUB WIDGET</Text>
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
          Sigue un equipo o liga en Equipos para fijar su marcador en tu pantalla de inicio.
        </Text>
      </View>
    );
  }

  const isLive = featured.match_status === 'live';
  const br = featured.battle_royale_lobby;

  // 1) 2x2 COMPACT SQUARE WIDGET
  if (size === '2x2') {
    if (br) {
      const leader = br.top_3[0];
      return (
        <View style={[styles.widget2x2, { backgroundColor: theme.backgroundCard }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.metaEyebrow, { color: theme.textSecondary }]} numberOfLines={1}>
              FNCS · P{br.current_game_number}/{br.total_games_count}
            </Text>
            {isLive ? <LiveDot /> : null}
          </View>

          <View style={styles.br2x2Center}>
            <View style={styles.br2x2RankLine}>
              <Text style={[styles.br2x2Rank, { color: theme.accent }]}>#1</Text>
              {leader ? <TeamCrest tag={leader.org_tag} size={20} /> : null}
            </View>
            <Text style={[styles.br2x2Name, { color: theme.text }]} numberOfLines={2}>
              {antiSpoiler ? 'Líder oculto' : (leader?.players_label ?? 'Lobby en vivo')}
            </Text>
          </View>

          <View style={[styles.widget2x2Footer, { borderTopColor: theme.separator }]}>
            <Text style={[styles.br2x2Pts, { color: theme.text }]}>
              {antiSpoiler ? '—' : `${leader?.points ?? 0} PTS`}
            </Text>
            <Text style={[styles.metaSub, { color: theme.textMuted }]}>
              {antiSpoiler ? 'Anti-Spoiler' : `${leader?.wins ?? 0} VR`}
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View style={[styles.widget2x2, { backgroundColor: theme.backgroundCard }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.metaEyebrow, { color: theme.textSecondary }]} numberOfLines={1}>
            {featured.tournament_name}
          </Text>
          {isLive ? <LiveDot /> : null}
        </View>

        <View style={styles.h2h2x2Rows}>
          <View style={styles.h2h2x2Line}>
            <View style={styles.teamInline}>
              <TeamCrest tag={featured.home_team_tag} size={22} />
              <Text style={[styles.h2h2x2Tag, { color: theme.text }]}>{featured.home_team_tag}</Text>
            </View>
            <Text style={[styles.h2h2x2Score, { color: theme.text }]}>
              {antiSpoiler ? '•' : featured.home_roster_score}
            </Text>
          </View>

          <View style={styles.h2h2x2Line}>
            <View style={styles.teamInline}>
              <TeamCrest tag={featured.away_team_tag} size={22} />
              <Text style={[styles.h2h2x2Tag, { color: theme.text }]}>{featured.away_team_tag}</Text>
            </View>
            <Text style={[styles.h2h2x2Score, { color: theme.textSecondary }]}>
              {antiSpoiler ? '•' : featured.away_roster_score}
            </Text>
          </View>
        </View>

        <View style={[styles.widget2x2Footer, { borderTopColor: theme.separator }]}>
          <Text style={[styles.liveSmallText, { color: isLive ? theme.live : theme.textSecondary }]}>
            {isLive ? 'EN VIVO · MAPA 3' : formatMatchTime(featured.scheduled_start_timestamp)}
          </Text>
        </View>
      </View>
    );
  }

  // 2) 4x2 WIDE WIDGET — BATTLE ROYALE TOP 3 LIVE
  if (br) {
    return (
      <View style={[styles.widget4x2, { backgroundColor: theme.backgroundCard }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.metaEyebrow, { color: theme.textSecondary }]} numberOfLines={1}>
            {featured.tournament_name}
          </Text>
          <View style={styles.statusCluster}>
            <Text style={[styles.gameCounterMeta, { color: theme.text }]}>
              Partida {br.current_game_number}/{br.total_games_count} · {br.format_label}
            </Text>
            {isLive ? (
              <View style={styles.liveInline}>
                <LiveDot />
                <Text style={[styles.liveSmallText, { color: theme.live }]}>EN VIVO</Text>
              </View>
            ) : null}
          </View>
        </View>

        <HairlineDivider />

        <View style={styles.brTop3List}>
          {br.top_3.map((entry) => (
            <View key={`w-br-${entry.rank}`} style={styles.brTop3Row}>
              <Text
                style={[
                  styles.brTop3Rank,
                  { color: entry.rank === 1 ? theme.accent : theme.textSecondary },
                ]}>
                {entry.rank}
              </Text>
              <TeamCrest tag={entry.org_tag} size={20} />
              <Text
                style={[
                  styles.brTop3Name,
                  { color: entry.rank === 1 ? theme.text : theme.textSecondary },
                ]}
                numberOfLines={1}>
                {antiSpoiler ? 'Clasificación oculta' : entry.players_label}
              </Text>
              {!antiSpoiler && entry.wins > 0 ? (
                <Text style={[styles.brTop3Wins, { color: theme.success }]}>{entry.wins}W</Text>
              ) : null}
              <Text
                style={[
                  styles.brTop3Pts,
                  { color: entry.rank === 1 ? theme.text : theme.textSecondary },
                ]}>
                {antiSpoiler ? '—' : entry.points}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  // 3) 4x2 WIDE WIDGET — A VS B FEATURED + UPCOMING ROWS
  const upcoming = snapshot.upcoming_matches ?? [];
  return (
    <View style={[styles.widget4x2, { backgroundColor: theme.backgroundCard }]}>
      <View style={styles.rowBetween}>
        <Text style={[styles.metaEyebrow, { color: theme.textSecondary }]} numberOfLines={1}>
          {featured.game_name} · {featured.tournament_name}
        </Text>
        <View style={styles.liveInline}>
          {isLive ? <LiveDot /> : null}
          <Text style={[styles.liveSmallText, { color: isLive ? theme.live : theme.textSecondary }]}>
            {isLive ? 'EN VIVO · MAPA 3' : formatMatchTime(featured.scheduled_start_timestamp)}
          </Text>
        </View>
      </View>

      <View style={styles.h2h4x2MatchRow}>
        <View style={styles.h2h4x2Team}>
          <TeamCrest tag={featured.home_team_tag} size={28} />
          <Text style={[styles.h2h4x2TeamName, { color: theme.text }]} numberOfLines={1}>
            {featured.home_team_name ?? featured.home_team_tag}
          </Text>
        </View>

        <Text style={[styles.h2h4x2Score, { color: theme.text }]}>
          {antiSpoiler ? '• — •' : `${featured.home_roster_score} — ${featured.away_roster_score}`}
        </Text>

        <View style={[styles.h2h4x2Team, { justifyContent: 'flex-end' }]}>
          <Text
            style={[styles.h2h4x2TeamName, { color: theme.text, textAlign: 'right' }]}
            numberOfLines={1}>
            {featured.away_team_name ?? featured.away_team_tag}
          </Text>
          <TeamCrest tag={featured.away_team_tag} size={28} />
        </View>
      </View>

      {upcoming.length > 0 ? (
        <View style={[styles.upcomingList, { borderTopColor: theme.separator }]}>
          {upcoming.slice(0, 2).map((u) => (
            <View key={u.match_id} style={styles.upcomingRow}>
              <Text style={[styles.upcomingTeams, { color: theme.textSecondary }]} numberOfLines={1}>
                {u.home_team_name} vs {u.away_team_name}
              </Text>
              <Text style={[styles.upcomingTime, { color: theme.text }]}>
                {formatMatchTime(u.scheduled_start_timestamp)}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[styles.metaSub, { color: theme.textMuted }]}>
          BO{featured.best_of_maps_count} · {snapshot.upcoming_count} próximos partidos
        </Text>
      )}
    </View>
  );
}

/**
 * Default HomeWidgetPreview used inside MatchesScreen favorites block.
 */
export function HomeWidgetPreview({ snapshot }: { snapshot: WidgetMatchSnapshot | undefined }) {
  if (!snapshot) return null;
  return <MatchWidgetCard snapshot={snapshot} size="4x2" />;
}

const styles = StyleSheet.create({
  widget2x2: {
    width: 170,
    height: 170,
    padding: 14,
    borderRadius: Radius.xl,
    justifyContent: 'space-between',
  },
  widget4x2: {
    width: '100%',
    padding: Spacing.three,
    borderRadius: Radius.xl,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  metaSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gameCounterMeta: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  liveInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  liveSmallText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  h2h2x2Rows: { gap: 10 },
  h2h2x2Line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  teamInline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  h2h2x2Tag: { fontSize: 14, fontWeight: '700' },
  h2h2x2Score: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
  widget2x2Footer: {
    borderTopWidth: 1,
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  br2x2Center: { gap: 4 },
  br2x2RankLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  br2x2Rank: { fontFamily: DisplayFont.bold, fontSize: 18 },
  br2x2Name: { fontSize: 14, fontWeight: '700', lineHeight: 18 },
  br2x2Pts: {
    fontFamily: DisplayFont.bold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },

  brTop3List: { gap: 7 },
  brTop3Row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brTop3Rank: {
    fontFamily: DisplayFont.bold,
    fontSize: 17,
    width: 16,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  brTop3Name: { flex: 1, fontSize: 13, fontWeight: '600' },
  brTop3Wins: { fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  brTop3Pts: {
    fontFamily: DisplayFont.bold,
    fontSize: 18,
    minWidth: 32,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },

  h2h4x2MatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 8,
  },
  h2h4x2Team: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  h2h4x2TeamName: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  h2h4x2Score: {
    fontFamily: DisplayFont.bold,
    fontSize: 26,
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 6,
  },
  upcomingList: {
    borderTopWidth: 1,
    paddingTop: 8,
    gap: 6,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  upcomingTeams: { fontSize: 12, fontWeight: '500', flex: 1 },
  upcomingTime: {
    fontFamily: DisplayFont.bold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  emptyText: { fontSize: 13, lineHeight: 19 },
});
