import type { MatchOutcome, ScrimmageMatchCategory } from '@gaminghub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/athetiks/app-icon';
import { ScrimsDashboardSkeleton } from '@/components/athetiks/editorial-skeleton';
import {
  ActionPill,
  AthetiksCard,
  HairlineDivider,
  MetricTile,
  SectionHeader,
} from '@/components/athetiks/ui-primitives';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { gamingHubApi } from '@/services/api';

const PREVIEW_MAPS = [
  { map: 'Ascent', matches: 11, winRate: 73 },
  { map: 'Haven', matches: 8, winRate: 62 },
  { map: 'Bind', matches: 6, winRate: 44 },
];

const PREVIEW_STREAK: Array<'W' | 'L'> = ['W', 'W', 'L', 'W', 'W'];

export function ScrimmagesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { accessToken, user } = useAuth();

  const [selectedGameId, setSelectedGameId] = useState<string | undefined>(undefined);
  const [logOpen, setLogOpen] = useState(false);

  const [formGameId, setFormGameId] = useState<string>('');
  const [category, setCategory] = useState<ScrimmageMatchCategory>('team_scrimmage');
  const [opponentName, setOpponentName] = useState('');
  const [mapName, setMapName] = useState('');
  const [playedRole, setPlayedRole] = useState('');
  const [roundsWon, setRoundsWon] = useState('13');
  const [roundsLost, setRoundsLost] = useState('9');
  const [kills, setKills] = useState('21');
  const [deaths, setDeaths] = useState('14');
  const [assists, setAssists] = useState('6');
  const [adr, setAdr] = useState('158');
  const [headshotPct, setHeadshotPct] = useState('28');
  const [notes, setNotes] = useState('');

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
  });

  const statsQuery = useQuery({
    queryKey: ['scrimmage-stats', user?.id, selectedGameId],
    queryFn: () => gamingHubApi.getScrimmageStatsSummary(accessToken!, selectedGameId),
    enabled: Boolean(accessToken),
  });

  const scrimmagesQuery = useQuery({
    queryKey: ['scrimmages', user?.id, selectedGameId],
    queryFn: () => gamingHubApi.getScrimmages(accessToken!, selectedGameId),
    enabled: Boolean(accessToken),
  });

  const games = gamesQuery.data?.games ?? [];
  const activeFormGame = useMemo(
    () => games.find((g) => g.id === formGameId) ?? games[0],
    [games, formGameId],
  );

  const createScrimmageMutation = useMutation({
    mutationFn: () => {
      if (!accessToken || !activeFormGame) {
        throw new Error(t('scrims.guestBody'));
      }
      const won = Number(roundsWon) || 0;
      const lost = Number(roundsLost) || 0;
      const outcome: MatchOutcome = won > lost ? 'victory' : won < lost ? 'defeat' : 'draw';

      return gamingHubApi.createScrimmage(accessToken, {
        game_id: activeFormGame.id,
        match_category: category,
        opponent_team_name: opponentName.trim() || null,
        map_name: mapName.trim() || activeFormGame.available_maps[0] || 'Competitive Map',
        rounds_won_count: won,
        rounds_lost_count: lost,
        match_outcome: outcome,
        tactical_notes: notes.trim() || null,
        player_performances: [
          {
            player_display_name: user?.email?.split('@')[0] ?? 'Player',
            played_role: playedRole.trim() || activeFormGame.available_roles[0] || 'Flex',
            eliminations_count: Number(kills) || 0,
            deaths_count: Number(deaths) || 0,
            assists_count: Number(assists) || 0,
            average_damage_per_round: adr.trim() ? Number(adr) : null,
            headshot_percentage: headshotPct.trim() ? Number(headshotPct) : null,
            first_eliminations_count: 0,
            clutch_rounds_won_count: 0,
            custom_game_metrics: {},
          },
        ],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scrimmages'] });
      queryClient.invalidateQueries({ queryKey: ['scrimmage-stats'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setLogOpen(false);
      setOpponentName('');
      setNotes('');
    },
    onError: (err) => {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    },
  });

  const deleteScrimmageMutation = useMutation({
    mutationFn: (matchId: string) => gamingHubApi.deleteScrimmage(accessToken!, matchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scrimmages'] });
      queryClient.invalidateQueries({ queryKey: ['scrimmage-stats'] });
    },
  });

  const summary = statsQuery.data?.summary;
  const scrimmages = scrimmagesQuery.data?.scrimmages ?? [];
  const isRefreshing = statsQuery.isRefetching || scrimmagesQuery.isRefetching;

  const recentForm = useMemo(
    () =>
      scrimmages.slice(0, 5).map((m) =>
        m.match_outcome === 'victory' ? 'W' : m.match_outcome === 'draw' ? 'D' : 'L',
      ),
    [scrimmages],
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              if (accessToken) {
                statsQuery.refetch();
                scrimmagesQuery.refetch();
              }
            }}
            tintColor={theme.accent}
          />
        }>
        <SectionHeader
          title={t('scrims.title')}
          subtitle={t('scrims.subtitle')}
          rightSlot={
            <Pressable
              onPress={() => {
                if (!accessToken) {
                  Alert.alert(t('common.signIn'), t('scrims.guestBody'));
                  return;
                }
                const defaultGame = games.find((g) => g.id === selectedGameId) ?? games[0];
                if (defaultGame) {
                  setFormGameId(defaultGame.id);
                  setMapName(defaultGame.available_maps[0] ?? '');
                  setPlayedRole(defaultGame.available_roles[0] ?? '');
                }
                setLogOpen(true);
              }}
              style={[styles.headerAction, { backgroundColor: theme.accent }]}>
              <AppIcon
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                size={14}
                color={theme.accentContrast}
              />
              <Text style={[styles.headerActionText, { color: theme.accentContrast }]}>
                {t('common.register')}
              </Text>
            </Pressable>
          }
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          <Pressable
            onPress={() => setSelectedGameId(undefined)}
            style={[
              styles.filterPill,
              {
                backgroundColor: !selectedGameId ? theme.accent : theme.backgroundCard,
                borderColor: !selectedGameId ? theme.accent : theme.border,
              },
            ]}>
            <Text
              style={[
                styles.filterText,
                { color: !selectedGameId ? theme.accentContrast : theme.textSecondary },
              ]}>
              {t('common.all')}
            </Text>
          </Pressable>
          {games.map((game) => {
            const selected = selectedGameId === game.id;
            const gameColor = getGameAccentColor(game.slug);
            return (
              <Pressable
                key={game.id}
                onPress={() => setSelectedGameId(game.id)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: selected ? theme.accent : theme.backgroundCard,
                    borderColor: selected ? theme.accent : theme.border,
                  },
                ]}>
                <View
                  style={[
                    styles.chipDot,
                    { backgroundColor: selected ? theme.accentContrast : gameColor },
                  ]}
                />
                <Text
                  style={[
                    styles.filterText,
                    { color: selected ? theme.accentContrast : theme.textSecondary },
                  ]}>
                  {game.full_name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {!accessToken ? (
          <View style={styles.sectionStack}>
            <AthetiksCard highlighted>
              <Text style={[styles.rowPrimary, { color: theme.text }]}>
                {t('scrims.guestTitle')}
              </Text>
              <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                {t('scrims.guestBody')}
              </Text>
              <ActionPill
                label={t('common.signInPrompt')}
                onPress={() => router.push('/profile')}
              />
            </AthetiksCard>

            {/* Telemetry Preview Showcase — eliminates empty void & communicates product value */}
            <View style={styles.rowBetween}>
              <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
                {t('scrims.previewBadge')}
              </Text>
              <View style={styles.streakRow}>
                {PREVIEW_STREAK.map((res, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.streakPill,
                      { backgroundColor: res === 'W' ? theme.successSoft : theme.lossSoft },
                    ]}>
                    <Text
                      style={[
                        styles.streakText,
                        { color: res === 'W' ? theme.success : theme.loss },
                      ]}>
                      {res}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.kpiGrid}>
              <MetricTile label="Win Rate" value="64%" tone="success" />
              <MetricTile label="KDA" value="1.42" tone="accent" />
            </View>
            <View style={styles.kpiGrid}>
              <MetricTile label="ADR" value="162" />
              <MetricTile label="HS %" value="31%" />
            </View>

            <AthetiksCard>
              <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
                {t('scrims.byMap')}
              </Text>
              {PREVIEW_MAPS.map((entry) => (
                <View key={entry.map} style={styles.mapRow}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.rowPrimary, { color: theme.text }]}>
                      {entry.map}
                      <Text style={{ color: theme.textMuted, fontWeight: '500' }}>
                        {' '}
                        · {entry.matches} {t('scrims.matchesCount')}
                      </Text>
                    </Text>
                    <Text style={[styles.tabularSmall, { color: theme.text }]}>
                      {entry.winRate}%
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.progressTrack,
                      { backgroundColor: theme.backgroundElevated },
                    ]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: entry.winRate >= 50 ? theme.success : theme.loss,
                          width: `${entry.winRate}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </AthetiksCard>
          </View>
        ) : statsQuery.isLoading || scrimmagesQuery.isLoading ? (
          <ScrimsDashboardSkeleton />
        ) : (
          <>
            {recentForm.length > 0 ? (
              <View style={styles.rowBetween}>
                <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
                  {t('scrims.recentForm')}
                </Text>
                <View style={styles.streakRow}>
                  {recentForm.map((res, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.streakPill,
                        {
                          backgroundColor:
                            res === 'W'
                              ? theme.successSoft
                              : res === 'D'
                                ? theme.backgroundElevated
                                : theme.lossSoft,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.streakText,
                          {
                            color:
                              res === 'W'
                                ? theme.success
                                : res === 'D'
                                  ? theme.textSecondary
                                  : theme.loss,
                          },
                        ]}>
                        {res}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.kpiGrid}>
              <MetricTile
                label="Win Rate"
                value={`${summary?.win_rate_percentage ?? 0}%`}
                tone={(summary?.win_rate_percentage ?? 0) >= 50 ? 'success' : 'live'}
              />
              <MetricTile
                label="KDA"
                value={String(summary?.average_kill_death_assist_ratio ?? 0)}
                tone="accent"
              />
            </View>
            <View style={styles.kpiGrid}>
              <MetricTile
                label="ADR"
                value={
                  summary?.average_damage_per_round != null
                    ? String(summary.average_damage_per_round)
                    : '—'
                }
              />
              <MetricTile
                label="HS %"
                value={
                  summary?.average_headshot_percentage != null
                    ? `${summary.average_headshot_percentage}%`
                    : '—'
                }
              />
            </View>

            {summary && summary.by_map.length > 0 ? (
              <AthetiksCard>
                <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
                  {t('scrims.byMap')}
                </Text>
                {summary.by_map.map((entry) => (
                  <View key={entry.map_name} style={styles.mapRow}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.rowPrimary, { color: theme.text }]}>
                        {entry.map_name}
                        <Text style={{ color: theme.textMuted, fontWeight: '500' }}>
                          {' '}
                          · {entry.matches_count}
                        </Text>
                      </Text>
                      <Text style={[styles.tabularSmall, { color: theme.text }]}>
                        {entry.win_rate_percentage}%
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.progressTrack,
                        { backgroundColor: theme.backgroundElevated },
                      ]}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            backgroundColor:
                              entry.win_rate_percentage >= 50 ? theme.success : theme.loss,
                            width: `${Math.min(100, entry.win_rate_percentage)}%`,
                          },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </AthetiksCard>
            ) : null}

            {summary && summary.by_role.length > 0 ? (
              <AthetiksCard>
                <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
                  {t('scrims.byRole')}
                </Text>
                {summary.by_role.map((roleRow, index) => (
                  <View key={roleRow.played_role}>
                    {index > 0 ? <HairlineDivider /> : null}
                    <View style={[styles.rowBetween, { paddingVertical: 8 }]}>
                      <Text style={[styles.rowPrimary, { color: theme.text }]}>
                        {roleRow.played_role}
                      </Text>
                      <Text style={[styles.tabularSmall, { color: theme.textSecondary }]}>
                        WR {roleRow.win_rate_percentage}% · KDA {roleRow.kill_death_assist_ratio}
                      </Text>
                    </View>
                  </View>
                ))}
              </AthetiksCard>
            ) : null}

            {scrimmages.length === 0 ? (
              <AthetiksCard>
                <Text style={[styles.rowPrimary, { color: theme.text }]}>
                  {t('scrims.emptyTitle')}
                </Text>
                <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                  {t('scrims.emptyBody')}
                </Text>
              </AthetiksCard>
            ) : (
              <View style={styles.sectionStack}>
                <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
                  {t('scrims.history')}
                </Text>
                <View
                  style={[
                    styles.groupedList,
                    { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                  ]}>
                  {scrimmages.map((match, index) => {
                    const perf = match.player_performances[0];
                    const isWin = match.match_outcome === 'victory';
                    const isDraw = match.match_outcome === 'draw';
                    const outcomeColor = isWin
                      ? theme.success
                      : isDraw
                        ? theme.textSecondary
                        : theme.loss;

                    return (
                      <View key={match.id}>
                        {index > 0 ? <HairlineDivider /> : null}
                        <View style={styles.matchHistoryRow}>
                          <View style={styles.rowBetween}>
                            <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                              {match.game?.full_name ?? 'Game'} · {match.map_name}
                            </Text>
                            <Text style={[styles.outcomeLabel, { color: outcomeColor }]}>
                              {isWin ? 'W' : isDraw ? 'D' : 'L'} {match.rounds_won_count}–
                              {match.rounds_lost_count}
                            </Text>
                          </View>

                          <View style={styles.rowBetween}>
                            <Text style={[styles.rowPrimary, { color: theme.text }]}>
                              {match.opponent_team_name
                                ? `vs ${match.opponent_team_name}`
                                : match.match_category.replaceAll('_', ' ')}
                            </Text>
                            {perf ? (
                              <Text style={[styles.tabularSmall, { color: theme.textSecondary }]}>
                                {perf.eliminations_count}/{perf.deaths_count}/{perf.assists_count}
                              </Text>
                            ) : null}
                          </View>

                          {perf ? (
                            <View style={styles.rowBetween}>
                              <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                                {perf.played_role}
                                {perf.average_damage_per_round != null
                                  ? ` · ${perf.average_damage_per_round} ADR`
                                  : ''}
                                {perf.headshot_percentage != null
                                  ? ` · ${perf.headshot_percentage}% HS`
                                  : ''}
                              </Text>
                              <Pressable onPress={() => deleteScrimmageMutation.mutate(match.id)}>
                                <Text style={[styles.deleteLink, { color: theme.textMuted }]}>
                                  {t('common.delete')}
                                </Text>
                              </Pressable>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Arena Dark Log Scrimmage Sheet */}
      <Modal
        visible={logOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setLogOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <View style={[styles.grabber, { backgroundColor: theme.borderStrong }]} />
            <ScrollView
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled">
              <View style={styles.rowBetween}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {t('common.register')}
                </Text>
                <Pressable onPress={() => setLogOpen(false)} hitSlop={12}>
                  <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>
                    {t('common.cancel')}
                  </Text>
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}>
                {games.map((game) => {
                  const selected = activeFormGame?.id === game.id;
                  return (
                    <Pressable
                      key={game.id}
                      onPress={() => {
                        setFormGameId(game.id);
                        setMapName(game.available_maps[0] ?? '');
                        setPlayedRole(game.available_roles[0] ?? '');
                      }}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: selected ? theme.accent : theme.backgroundCard,
                          borderColor: selected ? theme.accent : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.filterText,
                          { color: selected ? theme.accentContrast : theme.textSecondary },
                        ]}>
                        {game.full_name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Mapa</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}>
                {(activeFormGame?.available_maps ?? []).map((mapOption) => (
                  <Pressable
                    key={mapOption}
                    onPress={() => setMapName(mapOption)}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor:
                          mapName === mapOption ? theme.accent : theme.backgroundCard,
                        borderColor: mapName === mapOption ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.filterText,
                        {
                          color:
                            mapName === mapOption ? theme.accentContrast : theme.textSecondary,
                        },
                      ]}>
                      {mapOption}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>{t('coach.role')}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}>
                {(activeFormGame?.available_roles ?? []).map((roleOption) => (
                  <Pressable
                    key={roleOption}
                    onPress={() => setPlayedRole(roleOption)}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor:
                          playedRole === roleOption ? theme.accent : theme.backgroundCard,
                        borderColor: playedRole === roleOption ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.filterText,
                        {
                          color:
                            playedRole === roleOption ? theme.accentContrast : theme.textSecondary,
                        },
                      ]}>
                      {roleOption}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <View style={styles.twoCol}>
                {(['team_scrimmage', 'solo_ranked'] as const).map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[
                      styles.modeBtn,
                      {
                        backgroundColor: category === cat ? theme.accent : theme.backgroundCard,
                        borderColor: category === cat ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.filterText,
                        { color: category === cat ? theme.accentContrast : theme.textSecondary },
                      ]}>
                      {cat === 'team_scrimmage' ? 'Team Scrim' : 'Solo Ranked'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <TextInput
                value={opponentName}
                onChangeText={setOpponentName}
                placeholder="Opponent / Rival"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.backgroundCard,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Rounds Won</Text>
                  <TextInput
                    value={roundsWon}
                    onChangeText={setRoundsWon}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundCard,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Rounds Lost</Text>
                  <TextInput
                    value={roundsLost}
                    onChangeText={setRoundsLost}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundCard,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.threeCol}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Kills</Text>
                  <TextInput
                    value={kills}
                    onChangeText={setKills}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundCard,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Deaths</Text>
                  <TextInput
                    value={deaths}
                    onChangeText={setDeaths}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundCard,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Assists</Text>
                  <TextInput
                    value={assists}
                    onChangeText={setAssists}
                    keyboardType="numeric"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundCard,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.twoCol}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>ADR</Text>
                  <TextInput
                    value={adr}
                    onChangeText={setAdr}
                    keyboardType="decimal-pad"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundCard,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>HS %</Text>
                  <TextInput
                    value={headshotPct}
                    onChangeText={setHeadshotPct}
                    keyboardType="decimal-pad"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundCard,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                </View>
              </View>

              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Notes..."
                placeholderTextColor={theme.textMuted}
                multiline
                style={[
                  styles.input,
                  {
                    minHeight: 64,
                    textAlignVertical: 'top',
                    backgroundColor: theme.backgroundCard,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
              />

              <ActionPill
                label={createScrimmageMutation.isPending ? t('common.saving') : t('common.save')}
                disabled={createScrimmageMutation.isPending}
                onPress={() => createScrimmageMutation.mutate()}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 110 },
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  headerActionText: { fontSize: 13, fontWeight: '700' },
  chipRow: { gap: Spacing.two, paddingVertical: 2 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipDot: { width: 6, height: 6, borderRadius: 3 },
  filterText: { fontSize: 12, fontWeight: '700' },
  kpiGrid: { flexDirection: 'row', gap: Spacing.two },
  sectionStack: { gap: Spacing.three },
  groupTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  streakRow: { flexDirection: 'row', gap: 5 },
  streakPill: {
    width: 24,
    height: 24,
    borderRadius: Radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakText: { fontFamily: DisplayFont.bold, fontSize: 11 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowPrimary: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
  bodyMuted: { fontSize: 13, lineHeight: 19 },
  metaLabel: { fontSize: 12, fontWeight: '600' },
  tabularSmall: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  mapRow: { gap: 6 },
  progressTrack: { height: 6, borderRadius: Radius.pill, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: Radius.pill },
  groupedList: {
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
  },
  matchHistoryRow: { paddingHorizontal: Spacing.three, paddingVertical: 14, gap: 5 },
  outcomeLabel: { fontFamily: DisplayFont.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
  deleteLink: { fontSize: 12, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    maxHeight: '92%',
    paddingTop: Spacing.two,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: Spacing.one,
  },
  modalContent: { padding: Spacing.three, gap: Spacing.twoHalf, paddingBottom: Spacing.five },
  modalTitle: { fontFamily: DisplayFont.bold, fontSize: 20, letterSpacing: -0.4 },
  fieldLabel: { fontSize: 12, fontWeight: '600' },
  twoCol: { flexDirection: 'row', gap: Spacing.two },
  threeCol: { flexDirection: 'row', gap: Spacing.two },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  input: {
    borderRadius: Radius.sm,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
  },
});
