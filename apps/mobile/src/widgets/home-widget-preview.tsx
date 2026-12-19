import type { WidgetMatchSnapshot } from '@gaminghub/shared';
import { StyleSheet, Text, View } from 'react-native';

import { TeamCrest } from '@/components/athetiks/team-crest';
import { LiveDot } from '@/components/athetiks/ui-primitives';
import { DisplayFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

function formatMatchTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Pronto';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function HomeWidgetPreview({ snapshot }: { snapshot: WidgetMatchSnapshot | undefined }) {
  const theme = useTheme();
  const featured = snapshot?.featured_match;
  const isLive = featured?.match_status === 'live';

  return (
    <View style={[styles.widgetShell, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.headerRow}>
        <Text style={[styles.widgetLabel, { color: theme.textMuted }]}>Widget de inicio</Text>
        {featured ? (
          <View style={styles.statusRow}>
            {isLive ? <LiveDot /> : null}
            <Text style={[styles.statusText, { color: isLive ? theme.live : theme.textSecondary }]}>
              {isLive ? 'LIVE' : formatMatchTime(featured.scheduled_start_timestamp)}
            </Text>
          </View>
        ) : null}
      </View>

      {featured ? (
        <>
          <Text style={[styles.metaText, { color: theme.textSecondary }]} numberOfLines={1}>
            {featured.game_name} · {featured.tournament_name}
          </Text>
          <View style={styles.matchRow}>
            <View style={styles.teamCluster}>
              <TeamCrest tag={featured.home_team_tag} size={30} />
              <Text style={[styles.teamTag, { color: theme.text }]}>{featured.home_team_tag}</Text>
            </View>
            <Text style={[styles.scoreText, { color: theme.text }]}>
              {featured.home_roster_score}
              <Text style={{ color: theme.textMuted }}> — </Text>
              {featured.away_roster_score}
            </Text>
            <View style={[styles.teamCluster, styles.teamClusterRight]}>
              <Text style={[styles.teamTag, styles.rightText, { color: theme.text }]}>
                {featured.away_team_tag}
              </Text>
              <TeamCrest tag={featured.away_team_tag} size={30} />
            </View>
          </View>
          <Text style={[styles.footerText, { color: theme.textMuted }]}>
            BO{featured.best_of_maps_count} · {snapshot.upcoming_count} próximos partidos seguidos
          </Text>
        </>
      ) : (
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
          Sigue una organización o jugador en Equipos para fijar su próximo partido en tu widget.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  widgetShell: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  widgetLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  metaText: { fontSize: 12, fontWeight: '500' },
  matchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  teamCluster: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  teamClusterRight: { justifyContent: 'flex-end' },
  teamTag: { fontFamily: DisplayFont.bold, fontSize: 17, letterSpacing: -0.3 },
  rightText: { textAlign: 'right' },
  scoreText: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 8,
  },
  footerText: { fontSize: 11, fontWeight: '500' },
  emptyText: { fontSize: 13, lineHeight: 19 },
});
