import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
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
} from '@/components/athetiks/ui-primitives';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/providers/i18n-provider';
import {
  gamingHubApi,
  type MatchDetailPayload,
  type RosterLineupPlayer,
  type ScoreboardPlayerRow,
} from '@/services/api';

type DetailTab = 'stats' | 'lineups' | 'preview';

export interface TournamentOpenRequest {
  id: string;
  name: string;
  gameSlug: string;
}

function formatCountdownBadge(iso: string, startsInLabel: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return startsInLabel;
  if (diffMs <= 0) {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${startsInLabel} ${days}d ${remHours}h`;
  }
  return hours > 0
    ? `${startsInLabel} ${hours}h ${minutes}m`
    : `${startsInLabel} ${Math.max(1, minutes)}m`;
}

function formatStartTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MatchDetailModal({
  matchId,
  visible,
  isFavorite,
  onToggleFavorite,
  onClose,
  onOpenTournament,
}: {
  matchId: string | null;
  visible: boolean;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onClose: () => void;
  onOpenTournament: (req: TournamentOpenRequest) => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();

  const detailQuery = useQuery({
    queryKey: ['match-detail', matchId],
    queryFn: () => gamingHubApi.getMatchDetail(matchId!),
    enabled: visible && Boolean(matchId),
    staleTime: 15_000,
  });

  const detail = detailQuery.data?.detail;
  const hasLiveOrFinal = Boolean(detail?.live_or_final_stats);

  const [activeTab, setActiveTab] = useState<DetailTab>('preview');
  const [votedSide, setVotedSide] = useState<'home' | 'away' | null>(null);
  const [reminded, setReminded] = useState(false);

  useEffect(() => {
    setVotedSide(null);
    setReminded(false);
  }, [matchId]);

  useEffect(() => {
    if (!detail) return;
    if (detail.match_status === 'live' || detail.match_status === 'completed') {
      setActiveTab('stats');
    } else {
      setActiveTab('preview');
    }
  }, [detail?.id, detail?.match_status]);

  function handleVote(side: 'home' | 'away') {
    setVotedSide(side);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }

  function handleReminder() {
    setReminded((prev) => !prev);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  const gameAccent = getGameAccentColor(detail?.game.slug);

  const tabs: Array<{ key: DetailTab; label: string }> = hasLiveOrFinal
    ? [
        {
          key: 'stats',
          label:
            detail?.match_status === 'live'
              ? t('matchDetail.tabLive')
              : t('matchDetail.tabFinal'),
        },
        { key: 'lineups', label: t('matchDetail.tabLineups') },
        { key: 'preview', label: t('matchDetail.tabPreview') },
      ]
    : [
        { key: 'preview', label: t('matchDetail.tabPreview') },
        { key: 'lineups', label: t('matchDetail.tabLineups') },
      ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        {/* Top Broadcast Bar */}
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

          {detail ? (
            <Pressable
              onPress={() => {
                onClose();
                onOpenTournament({
                  id: detail.tournament.id,
                  name: detail.tournament.tournament_name,
                  gameSlug: detail.game.slug,
                });
              }}
              style={[
                styles.leaguePill,
                { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
              ]}>
              <View style={[styles.leagueDot, { backgroundColor: gameAccent }]} />
              <Text style={[styles.leaguePillText, { color: theme.text }]} numberOfLines={1}>
                {detail.tournament.tournament_name}
              </Text>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={12}
                color={theme.textMuted}
              />
            </Pressable>
          ) : (
            <View style={{ flex: 1 }} />
          )}

          <Pressable
            onPress={() => {
              onToggleFavorite();
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            }}
            hitSlop={10}
            style={[
              styles.iconBtn,
              {
                backgroundColor: isFavorite ? theme.accentSoft : theme.backgroundElevated,
                borderColor: isFavorite ? theme.accentBorder : theme.border,
              },
            ]}>
            <AppIcon
              name={{
                ios: isFavorite ? 'star.fill' : 'star',
                android: isFavorite ? 'star' : 'star_border',
                web: isFavorite ? 'star' : 'star_border',
              }}
              size={17}
              color={isFavorite ? theme.accentBright : theme.textSecondary}
            />
          </Pressable>
        </View>

        {detailQuery.isLoading || !detail ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color={theme.accent} size="large" />
          </View>
        ) : detail.battle_royale_lobby ? (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {/* Battle Royale Lobby Hero (Game Progress & Format — NO A vs B!) */}
            <AthetiksCard style={styles.heroCard}>
              <View style={styles.heroMetaRow}>
                <GameBadge name={detail.game.full_name} slug={detail.game.slug} />
                <View style={styles.heroStatusRow}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSecondary }}>
                    {detail.battle_royale_lobby.format_label}
                  </Text>
                  {detail.match_status === 'live' ? (
                    <View style={[styles.statusBadge, { backgroundColor: theme.liveSoft }]}>
                      <LiveDot />
                      <Text style={[styles.statusBadgeText, { color: theme.live }]}>
                        {t('common.live')}
                      </Text>
                    </View>
                  ) : detail.match_status === 'completed' ? (
                    <View style={[styles.statusBadge, { backgroundColor: theme.successSoft }]}>
                      <Text style={[styles.statusBadgeText, { color: theme.success }]}>
                        {t('common.finished')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              <View style={{ alignItems: 'center', gap: 4, paddingVertical: 8 }}>
                <Text
                  style={{
                    fontFamily: DisplayFont.bold,
                    fontSize: 34,
                    color: theme.text,
                    textTransform: 'uppercase',
                    fontVariant: ['tabular-nums'],
                  }}>
                  {detail.match_status === 'scheduled'
                    ? `${detail.battle_royale_lobby.total_games_count} PARTIDAS`
                    : `PARTIDA ${detail.battle_royale_lobby.current_game_number} DE ${detail.battle_royale_lobby.total_games_count}`}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textSecondary }}>
                  {detail.battle_royale_lobby.map_or_stage_label}
                </Text>
              </View>
            </AthetiksCard>

            {/* Full Lobby Leaderboard */}
            <AthetiksCard style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: theme.separator,
                }}>
                <Text style={{ width: 28, fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                  #
                </Text>
                <Text style={{ flex: 1, fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                  DÚO / ESCUADRA
                </Text>
                <Text
                  style={{
                    width: 40,
                    textAlign: 'right',
                    fontSize: 11,
                    fontWeight: '700',
                    color: theme.textMuted,
                  }}>
                  VR
                </Text>
                <Text
                  style={{
                    width: 48,
                    textAlign: 'right',
                    fontSize: 11,
                    fontWeight: '700',
                    color: theme.textMuted,
                  }}>
                  ELIMS
                </Text>
                <Text
                  style={{
                    width: 48,
                    textAlign: 'right',
                    fontSize: 11,
                    fontWeight: '700',
                    color: theme.textMuted,
                  }}>
                  PTS
                </Text>
              </View>

              {detail.battle_royale_lobby.top_standings.map((row, idx) => (
                <View
                  key={`br-detail-${row.rank}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: theme.separator,
                    backgroundColor: row.rank === 1 ? theme.backgroundElevated : 'transparent',
                  }}>
                  <Text
                    style={{
                      width: 28,
                      fontFamily: DisplayFont.bold,
                      fontSize: 18,
                      color: row.rank === 1 ? theme.accent : theme.textSecondary,
                      fontVariant: ['tabular-nums'],
                    }}>
                    {row.rank}
                  </Text>
                  <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TeamCrest tag={row.org_tag} size={24} />
                    <Text
                      style={{ fontSize: 14, fontWeight: '600', color: theme.text, flexShrink: 1 }}
                      numberOfLines={1}>
                      {row.team_or_duo_name}
                    </Text>
                  </View>
                  <Text
                    style={{
                      width: 40,
                      textAlign: 'right',
                      fontSize: 13,
                      fontWeight: '600',
                      color: row.wins > 0 ? theme.success : theme.textMuted,
                      fontVariant: ['tabular-nums'],
                    }}>
                    {detail.match_status === 'scheduled' ? '—' : row.wins}
                  </Text>
                  <Text
                    style={{
                      width: 48,
                      textAlign: 'right',
                      fontSize: 13,
                      fontWeight: '600',
                      color: theme.textSecondary,
                      fontVariant: ['tabular-nums'],
                    }}>
                    {detail.match_status === 'scheduled' ? '—' : row.elims}
                  </Text>
                  <Text
                    style={{
                      width: 48,
                      textAlign: 'right',
                      fontFamily: DisplayFont.bold,
                      fontSize: 20,
                      color: row.rank === 1 ? theme.text : theme.textSecondary,
                      fontVariant: ['tabular-nums'],
                    }}>
                    {detail.match_status === 'scheduled' ? '—' : row.points}
                  </Text>
                </View>
              ))}
            </AthetiksCard>

            {/* Where to Watch */}
            {detail.where_to_watch.length > 0 ? (
              <AthetiksCard style={{ gap: 10 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textSecondary, textTransform: 'uppercase' }}>
                  {t('matchDetail.whereToWatch')}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {detail.where_to_watch.map((link) => (
                    <Pressable
                      key={link.url}
                      onPress={() => openExternalStreamOrApp(link.url)}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        borderRadius: Radius.sm,
                        backgroundColor: theme.backgroundElevated,
                      }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                        {link.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </AthetiksCard>
            ) : null}
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {/* Hero Scoreboard */}
            <AthetiksCard
              highlighted={detail.match_status === 'live'}
              style={styles.heroCard}>
              <View style={styles.heroMetaRow}>
                <GameBadge name={detail.game.full_name} slug={detail.game.slug} />
                <View style={styles.heroStatusRow}>
                  <View
                    style={[
                      styles.boPill,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.boPillText, { color: theme.textSecondary }]}>
                      BO{detail.best_of_maps_count}
                    </Text>
                  </View>

                  {detail.match_status === 'live' ? (
                    <View style={[styles.statusBadge, { backgroundColor: theme.liveSoft }]}>
                      <LiveDot />
                      <Text style={[styles.statusBadgeText, { color: theme.live }]}>
                        {t('common.live')}
                      </Text>
                    </View>
                  ) : detail.match_status === 'completed' ? (
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: theme.successSoft },
                      ]}>
                      <Text style={[styles.statusBadgeText, { color: theme.success }]}>
                        {t('common.finished')}
                      </Text>
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: theme.accentSoft },
                      ]}>
                      <Text style={[styles.statusBadgeText, { color: theme.accentBright }]}>
                        {formatCountdownBadge(
                          detail.scheduled_start_timestamp,
                          t('matchDetail.startsIn'),
                        )}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Teams + Score */}
              <View style={styles.heroMatchupRow}>
                <View style={styles.heroTeamCol}>
                  <TeamCrest
                    tag={detail.home_team.short_tag}
                    logoUrl={detail.home_team.logo_image_address}
                    size={56}
                  />
                  <Text style={[styles.heroTeamName, { color: theme.text }]} numberOfLines={2}>
                    {detail.home_team.full_name}
                  </Text>
                  {detail.match_status === 'completed' &&
                  detail.home_roster_score > detail.away_roster_score ? (
                    <View style={[styles.winnerPill, { backgroundColor: theme.successSoft }]}>
                      <Text style={[styles.winnerPillText, { color: theme.success }]}>
                        {t('matchDetail.winner')}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.heroCenterCol}>
                  {detail.match_status === 'scheduled' ? (
                    <>
                      <Text style={[styles.heroVsText, { color: theme.textMuted }]}>VS</Text>
                      <Text style={[styles.heroTimeText, { color: theme.accentBright }]}>
                        {formatStartTime(detail.scheduled_start_timestamp)}
                      </Text>
                    </>
                  ) : (
                    <View style={styles.heroScorePair}>
                      <Text
                        style={[
                          styles.heroScoreDigit,
                          {
                            color:
                              detail.home_roster_score >= detail.away_roster_score
                                ? theme.text
                                : theme.textMuted,
                          },
                        ]}>
                        {detail.home_roster_score}
                      </Text>
                      <Text style={[styles.heroScoreColon, { color: theme.textMuted }]}>:</Text>
                      <Text
                        style={[
                          styles.heroScoreDigit,
                          {
                            color:
                              detail.away_roster_score >= detail.home_roster_score
                                ? theme.text
                                : theme.textMuted,
                          },
                        ]}>
                        {detail.away_roster_score}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.heroTeamCol}>
                  <TeamCrest
                    tag={detail.away_team.short_tag}
                    logoUrl={detail.away_team.logo_image_address}
                    size={56}
                  />
                  <Text style={[styles.heroTeamName, { color: theme.text }]} numberOfLines={2}>
                    {detail.away_team.full_name}
                  </Text>
                  {detail.match_status === 'completed' &&
                  detail.away_roster_score > detail.home_roster_score ? (
                    <View style={[styles.winnerPill, { backgroundColor: theme.successSoft }]}>
                      <Text style={[styles.winnerPillText, { color: theme.success }]}>
                        {t('matchDetail.winner')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* MVP Strip on Completed Matches */}
              {detail.live_or_final_stats?.mvp ? (
                <View
                  style={[
                    styles.mvpStrip,
                    { backgroundColor: theme.proSoft, borderColor: theme.proBorder },
                  ]}>
                  <PlayerAvatar
                    handle={detail.live_or_final_stats.mvp.handle}
                    photoUrl={detail.live_or_final_stats.mvp.photo_image_address}
                    size={40}
                    accentColor={theme.pro}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.mvpEyebrow, { color: theme.pro }]}>
                      ★ {t('matchDetail.mvpTitle')}
                    </Text>
                    <Text style={[styles.mvpName, { color: theme.text }]}>
                      {detail.live_or_final_stats.mvp.handle}{' '}
                      <Text style={{ color: theme.textSecondary }}>
                        ({detail.live_or_final_stats.mvp.team_tag})
                      </Text>
                    </Text>
                    <Text style={[styles.mvpSummary, { color: theme.textSecondary }]}>
                      {detail.live_or_final_stats.mvp.summary}
                    </Text>
                  </View>
                  <View style={[styles.ratingPill, { backgroundColor: theme.backgroundCard }]}>
                    <Text style={[styles.ratingPillText, { color: theme.pro }]}>
                      {detail.live_or_final_stats.mvp.rating.toFixed(2)}
                    </Text>
                  </View>
                </View>
              ) : null}
            </AthetiksCard>

            {/* Inner Segmented Tabs */}
            <View
              style={[
                styles.segmentBar,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
              {tabs.map((tab) => {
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
                      ]}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* TAB 1: LIVE / FINAL STATS */}
            {activeTab === 'stats' && detail.live_or_final_stats ? (
              <LiveOrFinalStatsSection detail={detail} />
            ) : null}

            {/* TAB 2: LINEUPS & MAINS */}
            {activeTab === 'lineups' ? (
              <LineupsSection detail={detail} gameAccent={gameAccent} />
            ) : null}

            {/* TAB 3: PREVIEW, PREDICTION, WHERE TO WATCH, FORM, H2H, TEAM STATS */}
            {activeTab === 'preview' ? (
              <PreviewAndH2HSection
                detail={detail}
                votedSide={votedSide}
                onVote={handleVote}
                reminded={reminded}
                onToggleReminder={handleReminder}
              />
            ) : null}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

function LiveOrFinalStatsSection({ detail }: { detail: MatchDetailPayload }) {
  const theme = useTheme();
  const { t } = useI18n();
  const stats = detail.live_or_final_stats!;
  const [c1, c2, c3] = stats.stat_columns;

  return (
    <View style={styles.sectionStack}>
      {/* Series Maps */}
      <AthetiksCard style={styles.blockCard}>
        <Text style={[styles.blockTitle, { color: theme.text }]}>
          {t('matchDetail.seriesMaps')}
        </Text>
        <View style={styles.mapsList}>
          {stats.maps.map((map) => {
            const isLiveMap = map.status === 'live';
            return (
              <View
                key={map.map_number}
                style={[
                  styles.mapRow,
                  {
                    backgroundColor: theme.backgroundElevated,
                    borderColor: isLiveMap ? theme.live : theme.border,
                  },
                ]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.mapNameRow}>
                    <Text style={[styles.mapTitle, { color: theme.text }]}>
                      M{map.map_number} · {map.map_name}
                    </Text>
                    {isLiveMap ? <LiveDot /> : null}
                  </View>
                  <Text style={[styles.mapMeta, { color: theme.textMuted }]}>
                    {t('matchDetail.pickedBy')}: {map.picked_by}
                  </Text>
                </View>
                <View style={styles.mapScoreBox}>
                  <Text
                    style={[
                      styles.mapScoreText,
                      {
                        color:
                          map.status === 'upcoming'
                            ? theme.textMuted
                            : map.home_score >= map.away_score
                              ? theme.text
                              : theme.textSecondary,
                      },
                    ]}>
                    {map.status === 'upcoming' ? '–' : map.home_score}
                  </Text>
                  <Text style={[styles.mapScoreColon, { color: theme.textMuted }]}>:</Text>
                  <Text
                    style={[
                      styles.mapScoreText,
                      {
                        color:
                          map.status === 'upcoming'
                            ? theme.textMuted
                            : map.away_score >= map.home_score
                              ? theme.text
                              : theme.textSecondary,
                      },
                    ]}>
                    {map.status === 'upcoming' ? '–' : map.away_score}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </AthetiksCard>

      {/* Team Scoreboards */}
      <TeamScoreboardCard
        title={
          detail.match_status === 'live'
            ? t('matchDetail.scoreboard')
            : t('matchDetail.scoreboardFinal')
        }
        teamName={detail.home_team.full_name}
        teamTag={detail.home_team.short_tag}
        logoUrl={detail.home_team.logo_image_address}
        columns={[c1, c2, c3]}
        rows={stats.scoreboard.home}
      />

      <TeamScoreboardCard
        teamName={detail.away_team.full_name}
        teamTag={detail.away_team.short_tag}
        logoUrl={detail.away_team.logo_image_address}
        columns={[c1, c2, c3]}
        rows={stats.scoreboard.away}
      />
    </View>
  );
}

function TeamScoreboardCard({
  title,
  teamName,
  teamTag,
  logoUrl,
  columns,
  rows,
}: {
  title?: string;
  teamName: string;
  teamTag: string;
  logoUrl: string | null;
  columns: [string, string, string];
  rows: ScoreboardPlayerRow[];
}) {
  const theme = useTheme();
  return (
    <AthetiksCard style={styles.blockCard}>
      {title ? (
        <Text style={[styles.blockTitle, { color: theme.text, marginBottom: 4 }]}>{title}</Text>
      ) : null}
      <View style={styles.scoreboardHeader}>
        <View style={styles.scoreboardTeam}>
          <TeamCrest tag={teamTag} logoUrl={logoUrl} size={26} />
          <Text style={[styles.scoreboardTeamName, { color: theme.text }]} numberOfLines={1}>
            {teamName}
          </Text>
        </View>
        <View style={styles.scoreboardCols}>
          <Text style={[styles.colHeader, styles.colWide, { color: theme.textMuted }]}>
            {columns[0]}
          </Text>
          <Text style={[styles.colHeader, styles.colNarrow, { color: theme.textMuted }]}>
            {columns[1]}
          </Text>
          <Text style={[styles.colHeader, styles.colNarrow, { color: theme.textMuted }]}>
            {columns[2]}
          </Text>
        </View>
      </View>

      <HairlineDivider />

      {rows.map((row, idx) => (
        <View
          key={`${teamTag}-${row.handle}-${idx}`}
          style={[
            styles.scoreRow,
            idx < rows.length - 1 && {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: theme.separator,
            },
          ]}>
          <View style={styles.scorePlayerCell}>
            <PlayerAvatar handle={row.handle} photoUrl={row.photo_image_address} size={30} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.scoreHandle, { color: theme.text }]} numberOfLines={1}>
                {row.handle}
              </Text>
              <Text style={[styles.scorePick, { color: theme.textMuted }]} numberOfLines={1}>
                {row.played_pick}
              </Text>
            </View>
          </View>
          <View style={styles.scoreboardCols}>
            <Text style={[styles.colVal, styles.colWide, { color: theme.text }]}>{row.col1}</Text>
            <Text style={[styles.colVal, styles.colNarrow, { color: theme.textSecondary }]}>
              {row.col2}
            </Text>
            <Text style={[styles.colVal, styles.colNarrow, { color: theme.accentBright }]}>
              {row.col3}
            </Text>
          </View>
        </View>
      ))}
    </AthetiksCard>
  );
}

function LineupsSection({
  detail,
  gameAccent,
}: {
  detail: MatchDetailPayload;
  gameAccent: string;
}) {
  return (
    <View style={styles.sectionStack}>
      <RosterLineupCard
        teamName={detail.home_team.full_name}
        teamTag={detail.home_team.short_tag}
        logoUrl={detail.home_team.logo_image_address}
        players={detail.lineups.home}
        accentColor={gameAccent}
      />
      <RosterLineupCard
        teamName={detail.away_team.full_name}
        teamTag={detail.away_team.short_tag}
        logoUrl={detail.away_team.logo_image_address}
        players={detail.lineups.away}
        accentColor={gameAccent}
      />
    </View>
  );
}

function RosterLineupCard({
  teamName,
  teamTag,
  logoUrl,
  players,
  accentColor,
}: {
  teamName: string;
  teamTag: string;
  logoUrl: string | null;
  players: RosterLineupPlayer[];
  accentColor: string;
}) {
  const theme = useTheme();
  const { t } = useI18n();

  return (
    <AthetiksCard style={styles.blockCard}>
      <View style={styles.lineupHeader}>
        <TeamCrest tag={teamTag} logoUrl={logoUrl} size={30} />
        <Text style={[styles.blockTitle, { color: theme.text }]}>{teamName}</Text>
      </View>

      <View style={styles.lineupList}>
        {players.map((player, idx) => (
          <View
            key={`${teamTag}-${player.handle}-${idx}`}
            style={[
              styles.lineupRow,
              idx < players.length - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: theme.separator,
              },
            ]}>
            <PlayerAvatar
              handle={player.handle}
              photoUrl={player.photo_image_address}
              size={42}
              accentColor={accentColor}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.lineupNameRow}>
                <Text style={[styles.lineupHandle, { color: theme.text }]}>{player.handle}</Text>
                <Text style={[styles.lineupRole, { color: theme.textMuted }]}>
                  {player.role} · {player.country_code}
                </Text>
              </View>
              <View style={styles.mainsRow}>
                <Text style={[styles.mainsLabel, { color: theme.textMuted }]}>
                  {t('matchDetail.mains')}:
                </Text>
                {player.mains.map((mainName) => (
                  <View
                    key={mainName}
                    style={[
                      styles.mainChip,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.mainChipText, { color: theme.textSecondary }]}>
                      {mainName}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
            <View
              style={[
                styles.ratingPill,
                { backgroundColor: theme.backgroundElevated, borderColor: theme.border, borderWidth: 1 },
              ]}>
              <Text style={[styles.ratingPillText, { color: theme.accentBright }]}>
                {player.season_rating.toFixed(2)}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </AthetiksCard>
  );
}

function PreviewAndH2HSection({
  detail,
  votedSide,
  onVote,
  reminded,
  onToggleReminder,
}: {
  detail: MatchDetailPayload;
  votedSide: 'home' | 'away' | null;
  onVote: (side: 'home' | 'away') => void;
  reminded: boolean;
  onToggleReminder: () => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();

  const baseHome = detail.community_prediction.home_pct;
  const homePct =
    votedSide === 'home' ? Math.min(95, baseHome + 2) : votedSide === 'away' ? Math.max(5, baseHome - 2) : baseHome;
  const awayPct = 100 - homePct;
  const totalVotes = detail.community_prediction.total_votes + (votedSide ? 1 : 0);

  return (
    <View style={styles.sectionStack}>
      {/* Where to Watch + Reminder */}
      <AthetiksCard style={styles.blockCard}>
        <View style={styles.watchHeaderRow}>
          <Text style={[styles.blockTitle, { color: theme.text }]}>
            {t('matchDetail.whereToWatch')}
          </Text>
          {detail.match_status === 'scheduled' ? (
            <Pressable
              onPress={onToggleReminder}
              style={[
                styles.reminderChip,
                {
                  backgroundColor: reminded ? theme.accentSoft : theme.backgroundElevated,
                  borderColor: reminded ? theme.accentBorder : theme.border,
                },
              ]}>
              <AppIcon
                name={{
                  ios: reminded ? 'bell.fill' : 'bell',
                  android: reminded ? 'notifications_active' : 'notifications_none',
                  web: reminded ? 'notifications_active' : 'notifications_none',
                }}
                size={13}
                color={reminded ? theme.accentBright : theme.textSecondary}
              />
              <Text
                style={[
                  styles.reminderChipText,
                  { color: reminded ? theme.accentBright : theme.textSecondary },
                ]}>
                {reminded ? t('matchDetail.reminded') : t('matchDetail.remindMe')}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.watchList}>
          {detail.where_to_watch.map((link) => {
            const isTwitch = link.platform === 'Twitch';
            return (
              <Pressable
                key={link.url}
                onPress={() => openExternalStreamOrApp(link.url)}
                style={[
                  styles.watchRow,
                  { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                ]}>
                <View
                  style={[
                    styles.platformDot,
                    { backgroundColor: isTwitch ? '#9146FF' : '#EF4444' },
                  ]}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.watchLabel, { color: theme.text }]}>{link.label}</Text>
                  <Text style={[styles.watchSub, { color: theme.textMuted }]}>
                    {link.platform}
                  </Text>
                </View>
                <AppIcon
                  name={{ ios: 'arrow.up.right', android: 'open_in_new', web: 'open_in_new' }}
                  size={14}
                  color={theme.accentBright}
                />
              </Pressable>
            );
          })}
        </View>
      </AthetiksCard>

      {/* Community Prediction Poll */}
      <AthetiksCard style={styles.blockCard}>
        <View style={styles.watchHeaderRow}>
          <Text style={[styles.blockTitle, { color: theme.text }]}>
            {t('matchDetail.predictionTitle')}
          </Text>
          <Text style={[styles.votesMeta, { color: theme.textMuted }]}>
            {totalVotes.toLocaleString()} {t('matchDetail.votes')}
          </Text>
        </View>

        <View style={styles.voteButtonRow}>
          <Pressable
            onPress={() => onVote('home')}
            style={[
              styles.voteBtn,
              {
                backgroundColor:
                  votedSide === 'home' ? theme.accentSoft : theme.backgroundElevated,
                borderColor: votedSide === 'home' ? theme.accent : theme.border,
              },
            ]}>
            <TeamCrest
              tag={detail.home_team.short_tag}
              logoUrl={detail.home_team.logo_image_address}
              size={24}
            />
            <Text style={[styles.voteBtnTag, { color: theme.text }]}>
              {detail.home_team.short_tag}
            </Text>
            <Text style={[styles.voteBtnPct, { color: theme.accentBright }]}>{homePct}%</Text>
          </Pressable>

          <Pressable
            onPress={() => onVote('away')}
            style={[
              styles.voteBtn,
              {
                backgroundColor:
                  votedSide === 'away' ? theme.accentSoft : theme.backgroundElevated,
                borderColor: votedSide === 'away' ? theme.accent : theme.border,
              },
            ]}>
            <TeamCrest
              tag={detail.away_team.short_tag}
              logoUrl={detail.away_team.logo_image_address}
              size={24}
            />
            <Text style={[styles.voteBtnTag, { color: theme.text }]}>
              {detail.away_team.short_tag}
            </Text>
            <Text style={[styles.voteBtnPct, { color: theme.textSecondary }]}>{awayPct}%</Text>
          </Pressable>
        </View>

        <View style={[styles.splitBarTrack, { backgroundColor: theme.backgroundElevated }]}>
          <View
            style={[
              styles.splitBarFill,
              { width: `${homePct}%`, backgroundColor: theme.accent },
            ]}
          />
        </View>
      </AthetiksCard>

      {/* Recent Form & Last Matches */}
      <AthetiksCard style={styles.blockCard}>
        <Text style={[styles.blockTitle, { color: theme.text }]}>
          {t('matchDetail.recentForm')}
        </Text>

        <View style={styles.formTeamBlock}>
          <View style={styles.formHeaderRow}>
            <View style={styles.scoreboardTeam}>
              <TeamCrest
                tag={detail.home_team.short_tag}
                logoUrl={detail.home_team.logo_image_address}
                size={24}
              />
              <Text style={[styles.formTeamTag, { color: theme.text }]}>
                {detail.home_team.full_name}
              </Text>
            </View>
            <View style={styles.wlRow}>
              {detail.recent_form.home.map((r, i) => (
                <View
                  key={`hf-${i}`}
                  style={[
                    styles.wlBadge,
                    { backgroundColor: r === 'W' ? theme.successSoft : theme.liveSoft },
                  ]}>
                  <Text
                    style={[
                      styles.wlText,
                      { color: r === 'W' ? theme.success : theme.live },
                    ]}>
                    {r}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.recentMatchChips}>
            {detail.recent_form.home_matches.map((rm, idx) => (
              <View
                key={`hm-${idx}`}
                style={[
                  styles.recentChip,
                  { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                ]}>
                <Text style={[styles.recentChipText, { color: theme.textSecondary }]}>
                  vs {rm.opponent_tag}
                </Text>
                <Text
                  style={[
                    styles.recentChipScore,
                    { color: rm.outcome === 'W' ? theme.success : theme.live },
                  ]}>
                  {rm.score}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <HairlineDivider />

        <View style={styles.formTeamBlock}>
          <View style={styles.formHeaderRow}>
            <View style={styles.scoreboardTeam}>
              <TeamCrest
                tag={detail.away_team.short_tag}
                logoUrl={detail.away_team.logo_image_address}
                size={24}
              />
              <Text style={[styles.formTeamTag, { color: theme.text }]}>
                {detail.away_team.full_name}
              </Text>
            </View>
            <View style={styles.wlRow}>
              {detail.recent_form.away.map((r, i) => (
                <View
                  key={`af-${i}`}
                  style={[
                    styles.wlBadge,
                    { backgroundColor: r === 'W' ? theme.successSoft : theme.liveSoft },
                  ]}>
                  <Text
                    style={[
                      styles.wlText,
                      { color: r === 'W' ? theme.success : theme.live },
                    ]}>
                    {r}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.recentMatchChips}>
            {detail.recent_form.away_matches.map((rm, idx) => (
              <View
                key={`am-${idx}`}
                style={[
                  styles.recentChip,
                  { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                ]}>
                <Text style={[styles.recentChipText, { color: theme.textSecondary }]}>
                  vs {rm.opponent_tag}
                </Text>
                <Text
                  style={[
                    styles.recentChipScore,
                    { color: rm.outcome === 'W' ? theme.success : theme.live },
                  ]}>
                  {rm.score}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </AthetiksCard>

      {/* Comparative Team Stats */}
      <AthetiksCard style={styles.blockCard}>
        <Text style={[styles.blockTitle, { color: theme.text }]}>
          {t('matchDetail.teamStats')}
        </Text>
        <StatCompareRow
          label={t('matchDetail.winRate')}
          left={`${detail.team_stats.home.win_rate_pct}%`}
          right={`${detail.team_stats.away.win_rate_pct}%`}
        />
        <StatCompareRow
          label={t('matchDetail.worldRank')}
          left={`#${detail.team_stats.home.world_rank}`}
          right={`#${detail.team_stats.away.world_rank}`}
        />
        <StatCompareRow
          label={t('matchDetail.bestMap')}
          left={detail.team_stats.home.best_map}
          right={detail.team_stats.away.best_map}
        />
        <StatCompareRow
          label={t('matchDetail.avgDiff')}
          left={detail.team_stats.home.avg_diff}
          right={detail.team_stats.away.avg_diff}
        />
      </AthetiksCard>

      {/* Head-to-Head */}
      <AthetiksCard style={styles.blockCard}>
        <View style={styles.watchHeaderRow}>
          <Text style={[styles.blockTitle, { color: theme.text }]}>
            {t('matchDetail.h2hTitle')}
          </Text>
          <Text style={[styles.h2hSummary, { color: theme.accentBright }]}>
            {detail.home_team.short_tag} {detail.head_to_head.home_wins} –{' '}
            {detail.head_to_head.away_wins} {detail.away_team.short_tag}
          </Text>
        </View>
        <View style={styles.h2hList}>
          {detail.head_to_head.last_meetings.map((meeting, idx) => (
            <View
              key={`h2h-${idx}`}
              style={[
                styles.h2hRow,
                { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
              ]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.h2hEvent, { color: theme.text }]} numberOfLines={1}>
                  {meeting.event}
                </Text>
                <Text style={[styles.h2hDate, { color: theme.textMuted }]}>{meeting.date}</Text>
              </View>
              <Text style={[styles.h2hScore, { color: theme.text }]}>{meeting.score}</Text>
              <View style={[styles.h2hWinnerBadge, { backgroundColor: theme.accentSoft }]}>
                <Text style={[styles.h2hWinnerText, { color: theme.accentBright }]}>
                  {meeting.winner_tag}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </AthetiksCard>
    </View>
  );
}

function StatCompareRow({
  label,
  left,
  right,
}: {
  label: string;
  left: string;
  right: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.compareRow, { borderBottomColor: theme.separator }]}>
      <Text style={[styles.compareVal, { color: theme.text }]}>{left}</Text>
      <Text style={[styles.compareLabel, { color: theme.textMuted }]}>{label}</Text>
      <Text style={[styles.compareVal, { color: theme.text, textAlign: 'right' }]}>{right}</Text>
    </View>
  );
}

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
  leaguePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  leagueDot: { width: 7, height: 7, borderRadius: 4 },
  leaguePillText: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  loadingState: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 48 },

  heroCard: { padding: Spacing.three, gap: Spacing.three },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  boPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  boPillText: { fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },

  heroMatchupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: 4,
  },
  heroTeamCol: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  heroTeamName: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },
  winnerPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  winnerPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  heroCenterCol: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 78,
    gap: 2,
  },
  heroVsText: { fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  heroTimeText: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  heroScorePair: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroScoreDigit: {
    fontFamily: DisplayFont.bold,
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  heroScoreColon: { fontSize: 24, fontWeight: '700' },

  mvpStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  mvpEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  mvpName: { fontSize: 14, fontWeight: '700' },
  mvpSummary: { fontSize: 12 },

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
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  segmentLabel: { fontSize: 13, fontWeight: '700' },

  sectionStack: { gap: Spacing.three },
  blockCard: { padding: Spacing.three, gap: Spacing.two },
  blockTitle: { fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },

  mapsList: { gap: 8 },
  mapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 10,
  },
  mapNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mapTitle: { fontSize: 13, fontWeight: '700' },
  mapMeta: { fontSize: 11 },
  mapScoreBox: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mapScoreText: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  mapScoreColon: { fontSize: 13, fontWeight: '700' },

  scoreboardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  scoreboardTeam: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  scoreboardTeamName: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  scoreboardCols: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  colHeader: { fontSize: 10, fontWeight: '800', textAlign: 'right', letterSpacing: 0.4 },
  colVal: { fontSize: 12, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },
  colWide: { width: 56 },
  colNarrow: { width: 42 },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 8,
  },
  scorePlayerCell: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  scoreHandle: { fontSize: 13, fontWeight: '700' },
  scorePick: { fontSize: 11 },

  lineupHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lineupList: { gap: 2 },
  lineupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  lineupNameRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' },
  lineupHandle: { fontSize: 14, fontWeight: '800' },
  lineupRole: { fontSize: 11, fontWeight: '600' },
  mainsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  mainsLabel: { fontSize: 11, fontWeight: '700' },
  mainChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  mainChipText: { fontSize: 11, fontWeight: '600' },
  ratingPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  ratingPillText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },

  watchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  reminderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  reminderChipText: { fontSize: 11, fontWeight: '700' },
  watchList: { gap: 8 },
  watchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  platformDot: { width: 10, height: 10, borderRadius: 5 },
  watchLabel: { fontSize: 13, fontWeight: '700' },
  watchSub: { fontSize: 11 },

  votesMeta: { fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums'] },
  voteButtonRow: { flexDirection: 'row', gap: 10 },
  voteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 6,
  },
  voteBtnTag: { fontSize: 13, fontWeight: '800', flex: 1 },
  voteBtnPct: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  splitBarTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  splitBarFill: { height: '100%', borderRadius: 4 },

  formTeamBlock: { gap: 8, paddingVertical: 4 },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  formTeamTag: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  wlRow: { flexDirection: 'row', gap: 4 },
  wlBadge: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wlText: { fontSize: 11, fontWeight: '800' },
  recentMatchChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  recentChipText: { fontSize: 11, fontWeight: '600' },
  recentChipScore: { fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },

  compareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  compareVal: { fontSize: 13, fontWeight: '800', width: 92, fontVariant: ['tabular-nums'] },
  compareLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center', flex: 1 },

  h2hSummary: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  h2hList: { gap: 8 },
  h2hRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  h2hEvent: { fontSize: 12, fontWeight: '700' },
  h2hDate: { fontSize: 11 },
  h2hScore: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  h2hWinnerBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.sm },
  h2hWinnerText: { fontSize: 11, fontWeight: '800' },
});
