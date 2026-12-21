import { useQuery } from '@tanstack/react-query';
import { openExternalStreamOrApp } from '@/services/stream-links';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/athetiks/app-icon';
import { PlayerAvatar, TeamCrest } from '@/components/athetiks/team-crest';
import {
  AthetiksCard,
  GameBadge,
  HairlineDivider,
  LiveDot,
  StatStrip,
  UnderlineTabs,
} from '@/components/athetiks/ui-primitives';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/providers/i18n-provider';
import {
  gamingHubApi,
  type BattleRoyaleTournamentPayload,
  type EsportsMatchSummary,
  type TournamentDetailPayload,
} from '@/services/api';

import type { TournamentOpenRequest } from './match-detail-modal';

type TournamentTab = 'standings' | 'leaders' | 'matches';
type BrTournamentTab = 'standings' | 'teams' | 'games';

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}

export function TournamentDetailModal({
  request,
  visible,
  onClose,
  onSelectMatch,
}: {
  request: TournamentOpenRequest | null;
  visible: boolean;
  onClose: () => void;
  onSelectMatch: (matchId: string) => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TournamentTab>('standings');
  const [brTab, setBrTab] = useState<BrTournamentTab>('standings');

  useEffect(() => {
    if (visible) {
      setActiveTab('standings');
      setBrTab('standings');
    }
  }, [request?.id, visible]);

  const query = useQuery({
    queryKey: ['tournament-detail', request?.id, request?.gameSlug, request?.name],
    queryFn: () =>
      gamingHubApi.getTournamentDetail(request!.id, {
        gameSlug: request!.gameSlug,
        name: request!.name,
      }),
    enabled: visible && Boolean(request?.id),
    staleTime: 30_000,
  });

  const tournament = query.data?.tournament;
  const matches = query.data?.matches ?? [];
  const gameAccent = getGameAccentColor(tournament?.game.slug ?? request?.gameSlug);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        {/* Top Bar */}
        <View style={[styles.topBar, { borderBottomColor: theme.separator }]}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={[
              styles.iconBtn,
              { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
            ]}>
            <AppIcon
              name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
              size={18}
              color={theme.text}
            />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            {tournament ? (
              <GameBadge name={tournament.game.full_name} slug={tournament.game.slug} />
            ) : null}
          </View>
          <View style={styles.tierBadgeWrap}>
            {tournament ? (
              <View
                style={[
                  styles.tierPill,
                  { backgroundColor: theme.proSoft, borderColor: theme.proBorder },
                ]}>
                <Text style={[styles.tierPillText, { color: theme.pro }]}>
                  {tournament.tier_level}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {query.isLoading || !tournament ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={theme.accent} size="large" />
          </View>
        ) : tournament.battle_royale_tournament ? (
          <BattleRoyaleTournamentView
            tournament={tournament}
            br={tournament.battle_royale_tournament}
            activeTab={brTab}
            onChangeTab={setBrTab}
          />
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {/* Hero Banner */}
            <AthetiksCard style={styles.heroCard}>
              <View style={[styles.heroAccentLine, { backgroundColor: gameAccent }]} />
              <Text style={[styles.heroTitle, { color: theme.text }]}>
                {tournament.tournament_name}
              </Text>
              <View style={styles.heroMetaRow}>
                <View
                  style={[
                    styles.metaChip,
                    { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                  ]}>
                  <Text style={[styles.metaChipText, { color: theme.textSecondary }]}>
                    {tournament.season_label}
                  </Text>
                </View>
                <View
                  style={[
                    styles.metaChip,
                    { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                  ]}>
                  <Text style={[styles.metaChipText, { color: theme.textSecondary }]}>
                    {tournament.region}
                  </Text>
                </View>
                <View
                  style={[
                    styles.metaChip,
                    { backgroundColor: theme.successSoft, borderColor: 'transparent' },
                  ]}>
                  <Text style={[styles.metaChipText, { color: theme.success }]}>
                    {t('tournament.prizePool')}: {formatUsd(tournament.prize_pool_usd)}
                  </Text>
                </View>
              </View>
            </AthetiksCard>

            {/* Sub-tabs */}
            <View
              style={[
                styles.segmentBar,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
              {(
                [
                  { key: 'standings', label: t('tournament.standings') },
                  { key: 'leaders', label: t('tournament.topPlayers') },
                  { key: 'matches', label: `${t('tournament.matches')} (${matches.length})` },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    style={[
                      styles.segmentItem,
                      active && {
                        backgroundColor: theme.backgroundSelected,
                        borderColor: theme.accentBorder,
                        borderWidth: 1,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.segmentLabel,
                        { color: active ? theme.text : theme.textMuted },
                      ]}
                      numberOfLines={1}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {activeTab === 'standings' ? (
              <StandingsTableCard tournament={tournament} />
            ) : null}

            {activeTab === 'leaders' ? (
              <TopPlayersSection tournament={tournament} gameAccent={gameAccent} />
            ) : null}

            {activeTab === 'matches' ? (
              <TournamentMatchesSection
                matches={matches}
                onSelectMatch={(matchId) => {
                  onClose();
                  onSelectMatch(matchId);
                }}
              />
            ) : null}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

function StandingsTableCard({ tournament }: { tournament: TournamentDetailPayload }) {
  const theme = useTheme();
  const { t } = useI18n();

  return (
    <AthetiksCard style={styles.tableCard}>
      {/* Header Row */}
      <View style={styles.tableHeaderRow}>
        <Text style={[styles.th, styles.colRank, { color: theme.textMuted }]}>#</Text>
        <Text style={[styles.th, styles.colTeam, { color: theme.textMuted }]}>
          {t('tournament.colTeam')}
        </Text>
        <Text style={[styles.th, styles.colStat, { color: theme.textMuted }]}>
          {t('tournament.colPlayed')}
        </Text>
        <Text style={[styles.th, styles.colWL, { color: theme.textMuted }]}>
          {t('tournament.colWL')}
        </Text>
        <Text style={[styles.th, styles.colStat, { color: theme.textMuted }]}>
          {t('tournament.colDiff')}
        </Text>
        <Text style={[styles.th, styles.colPts, { color: theme.textMuted }]}>
          {t('tournament.colPts')}
        </Text>
      </View>

      <HairlineDivider />

      {tournament.standings.map((row, idx) => {
        const zoneColor =
          row.zone === 'playoffs'
            ? theme.success
            : row.zone === 'playin'
              ? theme.pro
              : theme.textMuted;

        return (
          <View
            key={row.short_tag}
            style={[
              styles.tableRow,
              idx < tournament.standings.length - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: theme.separator,
              },
            ]}>
            <View style={[styles.zoneStrip, { backgroundColor: zoneColor }]} />
            <Text style={[styles.rankNum, styles.colRank, { color: theme.textSecondary }]}>
              {row.rank}
            </Text>
            <View style={[styles.teamCell, styles.colTeam]}>
              <TeamCrest tag={row.short_tag} logoUrl={row.logo_image_address} size={28} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[styles.teamName, { color: theme.text }]} numberOfLines={1}>
                  {row.org_name}
                </Text>
                <View style={styles.formDotsRow}>
                  {row.form.map((f, i) => (
                    <View
                      key={`${row.short_tag}-f-${i}`}
                      style={[
                        styles.formDot,
                        { backgroundColor: f === 'W' ? theme.success : theme.live },
                      ]}
                    />
                  ))}
                </View>
              </View>
            </View>
            <Text style={[styles.td, styles.colStat, { color: theme.textSecondary }]}>
              {row.played}
            </Text>
            <Text style={[styles.td, styles.colWL, { color: theme.text }]}>
              {row.wins}-{row.losses}
            </Text>
            <Text
              style={[
                styles.td,
                styles.colStat,
                {
                  color: row.map_diff.startsWith('+')
                    ? theme.success
                    : row.map_diff.startsWith('-')
                      ? theme.live
                      : theme.textSecondary,
                },
              ]}>
              {row.map_diff}
            </Text>
            <Text style={[styles.tdPts, styles.colPts, { color: theme.accentBright }]}>
              {row.points}
            </Text>
          </View>
        );
      })}

      {/* Zone Legend */}
      <View style={[styles.legendRow, { borderTopColor: theme.separator }]}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.success }]} />
          <Text style={[styles.legendText, { color: theme.textMuted }]}>
            {t('tournament.playoffs')}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.pro }]} />
          <Text style={[styles.legendText, { color: theme.textMuted }]}>
            {t('tournament.playin')}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.textMuted }]} />
          <Text style={[styles.legendText, { color: theme.textMuted }]}>
            {t('tournament.eliminated')}
          </Text>
        </View>
      </View>
    </AthetiksCard>
  );
}

function TopPlayersSection({
  tournament,
  gameAccent,
}: {
  tournament: TournamentDetailPayload;
  gameAccent: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.leadersStack}>
      {tournament.top_players.map((leader) => {
        const isFirst = leader.rank === 1;
        return (
          <AthetiksCard key={leader.handle} highlighted={isFirst} style={styles.leaderCard}>
            <View
              style={[
                styles.leaderRankBadge,
                {
                  backgroundColor: isFirst ? theme.proSoft : theme.backgroundElevated,
                  borderColor: isFirst ? theme.proBorder : theme.border,
                },
              ]}>
              <Text
                style={[
                  styles.leaderRankText,
                  { color: isFirst ? theme.pro : theme.textSecondary },
                ]}>
                #{leader.rank}
              </Text>
            </View>

            <PlayerAvatar
              handle={leader.handle}
              photoUrl={leader.photo_image_address}
              size={44}
              accentColor={gameAccent}
            />

            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.leaderNameRow}>
                <Text style={[styles.leaderHandle, { color: theme.text }]}>{leader.handle}</Text>
                <View
                  style={[
                    styles.tagChip,
                    { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                  ]}>
                  <Text style={[styles.tagChipText, { color: theme.textSecondary }]}>
                    {leader.team_tag}
                  </Text>
                </View>
              </View>
              <Text style={[styles.leaderSub, { color: theme.textMuted }]}>
                {leader.role} · {leader.primary_stat_label} {leader.primary_stat_value} · KDA{' '}
                {leader.kda}
              </Text>
            </View>

            <View style={styles.leaderRatingCol}>
              <Text
                style={[
                  styles.leaderRatingVal,
                  { color: isFirst ? theme.pro : theme.accentBright },
                ]}>
                {leader.rating.toFixed(2)}
              </Text>
              <Text style={[styles.leaderRatingLabel, { color: theme.textMuted }]}>RTG</Text>
            </View>
          </AthetiksCard>
        );
      })}
    </View>
  );
}

function TournamentMatchesSection({
  matches,
  onSelectMatch,
}: {
  matches: EsportsMatchSummary[];
  onSelectMatch: (matchId: string) => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();

  if (matches.length === 0) {
    return (
      <AthetiksCard style={styles.emptyCard}>
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
          {t('tournament.noMatches')}
        </Text>
      </AthetiksCard>
    );
  }

  return (
    <View style={styles.leadersStack}>
      {matches.map((match) => {
        const home = match.home_roster?.organization;
        const away = match.away_roster?.organization;
        const isLive = match.match_status === 'live';
        const isCompleted = match.match_status === 'completed';

        return (
          <Pressable key={match.id} onPress={() => onSelectMatch(match.id)}>
            <AthetiksCard highlighted={isLive} style={styles.matchRowCard}>
              <View style={styles.matchRowTop}>
                <Text style={[styles.matchMeta, { color: theme.textMuted }]}>
                  BO{match.best_of_maps_count}
                </Text>
                {isLive ? (
                  <View style={[styles.livePill, { backgroundColor: theme.liveSoft }]}>
                    <LiveDot />
                    <Text style={[styles.livePillText, { color: theme.live }]}>
                      {t('common.live')}
                    </Text>
                  </View>
                ) : isCompleted ? (
                  <Text style={[styles.finalLabel, { color: theme.success }]}>
                    {t('common.finished')}
                  </Text>
                ) : (
                  <Text style={[styles.timeLabel, { color: theme.accentBright }]}>
                    {new Date(match.scheduled_start_timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                )}
              </View>

              <View style={styles.matchTeamsRow}>
                <View style={styles.matchSide}>
                  <TeamCrest
                    tag={home?.short_tag ?? 'TBD'}
                    logoUrl={home?.logo_image_address}
                    size={28}
                  />
                  <Text style={[styles.matchTeamName, { color: theme.text }]} numberOfLines={1}>
                    {home?.full_name ?? 'TBD'}
                  </Text>
                </View>

                <Text style={[styles.matchScore, { color: theme.text }]}>
                  {match.match_status === 'scheduled'
                    ? 'VS'
                    : `${match.home_roster_score} : ${match.away_roster_score}`}
                </Text>

                <View style={[styles.matchSide, { justifyContent: 'flex-end' }]}>
                  <Text
                    style={[styles.matchTeamName, { color: theme.text, textAlign: 'right' }]}
                    numberOfLines={1}>
                    {away?.full_name ?? 'TBD'}
                  </Text>
                  <TeamCrest
                    tag={away?.short_tag ?? 'TBD'}
                    logoUrl={away?.logo_image_address}
                    size={28}
                  />
                </View>
              </View>
            </AthetiksCard>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Dedicated Battle Royale Tournament Detail View (OLED Athletic Broadcast):
 * - Header: Title + Format (Solo/Dúos/Tríos/Escuadras) + Prize + Scoring + Dónde Ver
 * - StatStrip: Formato | Lobby | Partida | Premio
 * - 3 Clean Underline Tabs:
 *   1. Posiciones (jugadores/dúos/tríos/escuadras: #, Jugadores, VR, Elims, Avg, PTS)
 *   2. Equipos (SOLO los equipos participantes y sus jugadores — sin G-P ni récords)
 *   3. Partidas (Partida 1..N con ganador, elims, mapa, top fragger y estado en vivo)
 */
function BattleRoyaleTournamentView({
  tournament,
  br,
  activeTab,
  onChangeTab,
}: {
  tournament: TournamentDetailPayload;
  br: BattleRoyaleTournamentPayload;
  activeTab: BrTournamentTab;
  onChangeTab: (tab: BrTournamentTab) => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();

  return (
    <ScrollView contentContainerStyle={brStyles.scrollContent}>
      {/* Tournament Header (Pure OLED, Zero Bordered Pill Soup) */}
      <View style={brStyles.heroBlock}>
        <Text style={[brStyles.heroTitle, { color: theme.text }]}>
          {tournament.tournament_name}
        </Text>
        <Text style={[brStyles.heroSub, { color: theme.textSecondary }]}>
          {tournament.season_label} · {tournament.region} · {br.scoring_summary}
        </Text>

        {/* Where to Watch Quick Row */}
        {br.where_to_watch.length > 0 ? (
          <View style={brStyles.watchRow}>
            {br.where_to_watch.map((link) => (
              <Pressable
                key={link.url}
                onPress={() => openExternalStreamOrApp(link.url)}
                style={[brStyles.watchBtn, { backgroundColor: theme.backgroundCard }]}>
                <AppIcon
                  name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                  size={13}
                  color={theme.accent}
                />
                <Text style={[brStyles.watchBtnText, { color: theme.text }]} numberOfLines={1}>
                  {link.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {/* Horizontal 4-Stat Broadcast Strip */}
      <StatStrip
        items={[
          { label: 'Formato', value: br.squad_mode, tone: 'accent' },
          { label: 'Lobby', value: br.lobby_size_label.split(' ')[0] ?? '50', tone: 'neutral' },
          {
            label: 'Partida',
            value: `${br.current_game_number}/${br.total_games_count}`,
            tone: 'live',
          },
          {
            label: 'Premio',
            value:
              tournament.prize_pool_usd >= 1_000_000
                ? `$${(tournament.prize_pool_usd / 1_000_000).toFixed(1)}M`
                : `$${Math.round(tournament.prize_pool_usd / 1000)}K`,
            tone: 'success',
          },
        ]}
      />

      {/* 3 Clean Underline Tabs: Posiciones | Equipos | Partidas */}
      <View style={{ paddingHorizontal: Spacing.three }}>
        <UnderlineTabs
          items={[
            { key: 'standings', label: 'Posiciones' },
            { key: 'teams', label: `Equipos (${br.participating_teams.length})` },
            { key: 'games', label: `Partidas (${br.total_games_count})` },
          ]}
          activeKey={activeTab}
          onChange={onChangeTab}
        />
      </View>

      {/* TAB 1: PLAYER / SQUAD STANDINGS (VR, ELIMS, AVG, PTS — NO W/L) */}
      {activeTab === 'standings' ? (
        <View>
          <View style={[brStyles.tableHeader, { borderBottomColor: theme.separator }]}>
            <Text style={[brStyles.th, { width: 26, color: theme.textMuted }]}>#</Text>
            <Text style={[brStyles.th, { flex: 1, color: theme.textMuted }]}>
              {br.squad_mode.toUpperCase()}
            </Text>
            <Text style={[brStyles.th, brStyles.colMini, { color: theme.textMuted }]}>VR</Text>
            <Text style={[brStyles.th, brStyles.colMini, { color: theme.textMuted }]}>ELIMS</Text>
            <Text style={[brStyles.th, brStyles.colAvg, { color: theme.textMuted }]}>AVG</Text>
            <Text style={[brStyles.th, brStyles.colPts, { color: theme.textMuted }]}>PTS</Text>
          </View>

          {br.player_standings.map((row) => (
            <View
              key={`br-st-${row.rank}`}
              style={[
                brStyles.tableRow,
                {
                  borderBottomColor: theme.separator,
                  backgroundColor: row.rank === 1 ? theme.backgroundElement : theme.background,
                },
              ]}>
              <Text
                style={[
                  brStyles.rankNum,
                  { color: row.rank === 1 ? theme.accent : theme.textSecondary },
                ]}>
                {row.rank}
              </Text>
              <View style={brStyles.playerCell}>
                <TeamCrest tag={row.org_tag} logoUrl={row.logo_image_address} size={24} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={[brStyles.playersName, { color: theme.text }]} numberOfLines={1}>
                    {row.players_label}
                  </Text>
                  <Text style={[brStyles.playersSub, { color: theme.textMuted }]} numberOfLines={1}>
                    {row.org_name} · {row.games_played}P
                  </Text>
                </View>
              </View>
              <Text
                style={[
                  brStyles.tdMini,
                  { color: row.wins > 0 ? theme.success : theme.textMuted },
                ]}>
                {row.wins}
              </Text>
              <Text style={[brStyles.tdMini, { color: theme.textSecondary }]}>{row.elims}</Text>
              <Text style={[brStyles.tdAvg, { color: theme.textMuted }]}>{row.avg_placement}</Text>
              <Text
                style={[
                  brStyles.tdPts,
                  { color: row.rank === 1 ? theme.text : theme.textSecondary },
                ]}>
                {row.points}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* TAB 2: PARTICIPATING TEAMS ONLY (NO WIN-LOSS RECORDS!) */}
      {activeTab === 'teams' ? (
        <View>
          <View style={[brStyles.tableHeader, { borderBottomColor: theme.separator }]}>
            <Text style={[brStyles.th, { flex: 1, color: theme.textMuted }]}>
              EQUIPOS PARTICIPANTES ({br.participating_teams.length})
            </Text>
            <Text style={[brStyles.th, { color: theme.textMuted }]}>REGIÓN</Text>
          </View>
          {br.participating_teams.map((team) => (
            <View
              key={`br-team-${team.short_tag}`}
              style={[brStyles.teamRow, { borderBottomColor: theme.separator }]}>
              <TeamCrest tag={team.short_tag} logoUrl={team.logo_image_address} size={34} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[brStyles.teamOrgName, { color: theme.text }]}>{team.org_name}</Text>
                <Text style={[brStyles.teamRosterLine, { color: theme.textSecondary }]}>
                  {team.players.join(' · ')}
                </Text>
              </View>
              <Text style={[brStyles.teamRegion, { color: theme.textMuted }]}>{team.region}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* TAB 3: GAME-BY-GAME BREAKDOWN (Partida 1..6 + Winner + Elims + Live State) */}
      {activeTab === 'games' ? (
        <View>
          {br.games_breakdown.map((g) => {
            const isLive = g.status === 'live';
            const isDone = g.status === 'completed';
            return (
              <View
                key={`br-game-${g.game_number}`}
                style={[
                  brStyles.gameRow,
                  {
                    borderBottomColor: theme.separator,
                    backgroundColor: isLive ? theme.backgroundElement : theme.background,
                  },
                ]}>
                <View style={brStyles.gameTopLine}>
                  <View style={brStyles.gameTitleWrap}>
                    <Text style={[brStyles.gameNumTitle, { color: theme.text }]}>
                      PARTIDA {g.game_number}
                    </Text>
                    <Text style={[brStyles.gameMapMeta, { color: theme.textMuted }]}>
                      · {g.map_name}
                    </Text>
                  </View>

                  {isLive ? (
                    <View style={brStyles.liveInline}>
                      <LiveDot />
                      <Text style={[brStyles.liveInlineText, { color: theme.live }]}>
                        {t('common.live')}
                      </Text>
                    </View>
                  ) : isDone ? (
                    <Text style={[brStyles.doneInlineText, { color: theme.textMuted }]}>
                      {t('common.finished')}
                    </Text>
                  ) : (
                    <Text style={[brStyles.doneInlineText, { color: theme.accentBright }]}>
                      PRÓXIMA
                    </Text>
                  )}
                </View>

                {isDone && g.winner_label ? (
                  <View style={brStyles.gameDetailsCol}>
                    <View style={brStyles.gameWinnerLine}>
                      {g.winner_org_tag ? <TeamCrest tag={g.winner_org_tag} size={20} /> : null}
                      <Text style={[brStyles.gameWinnerText, { color: theme.text }]}>
                        VR: {g.winner_label}
                      </Text>
                      {g.winner_elims != null ? (
                        <Text style={[brStyles.gameElimsBadge, { color: theme.success }]}>
                          {g.winner_elims} Elims
                        </Text>
                      ) : null}
                    </View>
                    {g.top_fragger ? (
                      <Text style={[brStyles.gameSubNote, { color: theme.textSecondary }]}>
                        Top Eliminaciones: {g.top_fragger}
                      </Text>
                    ) : null}
                  </View>
                ) : (
                  <View style={brStyles.gameDetailsCol}>
                    {g.live_note ? (
                      <Text style={[brStyles.gameSubNote, { color: theme.text }]}>
                        {g.live_note}
                      </Text>
                    ) : null}
                    {g.top_fragger ? (
                      <Text style={[brStyles.gameSubNote, { color: theme.textSecondary }]}>
                        Líder de eliminaciones: {g.top_fragger}
                      </Text>
                    ) : null}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      ) : null}
    </ScrollView>
  );
}

const brStyles = StyleSheet.create({
  scrollContent: { paddingBottom: 48 },
  heroBlock: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    gap: 6,
  },
  heroTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 32,
    lineHeight: 34,
    textTransform: 'uppercase',
    letterSpacing: -0.2,
  },
  heroSub: { fontSize: 12, lineHeight: 17 },
  watchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  watchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  watchBtnText: { fontSize: 12, fontWeight: '700' },

  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 6,
  },
  th: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  colMini: { width: 34, textAlign: 'right' },
  colAvg: { width: 36, textAlign: 'right' },
  colPts: { width: 40, textAlign: 'right' },

  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 11,
    borderBottomWidth: 1,
    gap: 6,
  },
  rankNum: {
    width: 26,
    fontFamily: DisplayFont.bold,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  playerCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  playersName: { fontSize: 13, fontWeight: '600' },
  playersSub: { fontSize: 11 },
  tdMini: {
    width: 34,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  tdAvg: {
    width: 36,
    textAlign: 'right',
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  tdPts: {
    width: 40,
    textAlign: 'right',
    fontFamily: DisplayFont.bold,
    fontSize: 19,
    fontVariant: ['tabular-nums'],
  },

  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: 12,
  },
  teamOrgName: { fontSize: 15, fontWeight: '600' },
  teamRosterLine: { fontSize: 12 },
  teamRegion: { fontSize: 11, fontWeight: '600' },

  gameRow: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 8,
  },
  gameTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gameTitleWrap: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  gameNumTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 18,
    letterSpacing: 0.3,
  },
  gameMapMeta: { fontSize: 12, fontWeight: '500' },
  liveInline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveInlineText: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  doneInlineText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  gameDetailsCol: { gap: 4 },
  gameWinnerLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gameWinnerText: { fontSize: 14, fontWeight: '600', flex: 1 },
  gameElimsBadge: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  gameSubNote: { fontSize: 12 },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierBadgeWrap: { minWidth: 56, alignItems: 'flex-end' },
  tierPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  tierPillText: { fontSize: 11, fontWeight: '800' },
  loadingState: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 48 },

  heroCard: { padding: Spacing.three, gap: 10, overflow: 'hidden' },
  heroAccentLine: { width: 42, height: 3, borderRadius: 2 },
  heroTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  heroMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  metaChipText: { fontSize: 11, fontWeight: '700' },

  segmentBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  segmentLabel: { fontSize: 12, fontWeight: '700' },

  tableCard: { padding: Spacing.three, gap: 6 },
  tableHeaderRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  th: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    position: 'relative',
  },
  zoneStrip: {
    width: 3,
    height: 26,
    borderRadius: 2,
    marginRight: 6,
  },
  colRank: { width: 20, textAlign: 'center' },
  colTeam: { flex: 1, paddingRight: 6 },
  colStat: { width: 32, textAlign: 'right' },
  colWL: { width: 38, textAlign: 'right' },
  colPts: { width: 34, textAlign: 'right' },
  rankNum: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  teamCell: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  teamName: { fontSize: 13, fontWeight: '700' },
  formDotsRow: { flexDirection: 'row', gap: 4 },
  formDot: { width: 6, height: 6, borderRadius: 3 },
  td: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  tdPts: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },

  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 11, fontWeight: '600' },

  leadersStack: { gap: Spacing.two },
  leaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: Spacing.three,
  },
  leaderRankBadge: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaderRankText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  leaderNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  leaderHandle: { fontSize: 15, fontWeight: '800' },
  tagChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  tagChipText: { fontSize: 10, fontWeight: '800' },
  leaderSub: { fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums'] },
  leaderRatingCol: { alignItems: 'flex-end' },
  leaderRatingVal: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  leaderRatingLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },

  emptyCard: { padding: Spacing.four, alignItems: 'center' },
  emptyText: { fontSize: 13, fontWeight: '600' },

  matchRowCard: { padding: Spacing.three, gap: 10 },
  matchRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  matchMeta: { fontSize: 11, fontWeight: '700' },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  livePillText: { fontSize: 10, fontWeight: '800' },
  finalLabel: { fontSize: 11, fontWeight: '800' },
  timeLabel: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  matchTeamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  matchSide: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  matchTeamName: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  matchScore: {
    fontFamily: DisplayFont.bold,
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    minWidth: 42,
    textAlign: 'center',
  },
});
