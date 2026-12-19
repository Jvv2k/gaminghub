import type { FollowEntityType } from '@gaminghub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import { MatchListSkeleton } from '@/components/athetiks/editorial-skeleton';
import { PlayerAvatar, TeamCrest } from '@/components/athetiks/team-crest';
import {
  ActionPill,
  AthetiksCard,
  GameBadge,
  HairlineDivider,
  LiveDot,
  SectionHeader,
} from '@/components/athetiks/ui-primitives';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { RegisterTeamScreen } from '@/screens/register-team-screen';
import {
  gamingHubApi,
  type EsportsMatchSummary,
  type UserFollowRecord,
} from '@/services/api';
import { HomeWidgetPreview } from '@/widgets/home-widget-preview';
import { persistWidgetSnapshotLocally } from '@/widgets/widget-snapshot-bridge';

type MatchesSubTab = 'all' | 'following' | 'explore';

function formatShortTime(iso: string, fallback: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MatchesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { accessToken, user } = useAuth();

  const [subTab, setSubTab] = useState<MatchesSubTab>('all');
  const [selectedGameId, setSelectedGameId] = useState<string | undefined>(undefined);
  const [teamSearch, setTeamSearch] = useState('');
  const [registerTeamOpen, setRegisterTeamOpen] = useState(false);

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
  });

  const matchesQuery = useQuery({
    queryKey: ['esports-matches', subTab, selectedGameId, user?.id],
    queryFn: () =>
      gamingHubApi.getMatches({
        gameId: selectedGameId,
        followingOnly: subTab === 'following',
        accessToken,
      }),
    enabled: subTab !== 'explore',
  });

  const orgsQuery = useQuery({
    queryKey: ['esports-organizations', teamSearch],
    queryFn: () => gamingHubApi.getOrganizations(teamSearch),
    enabled: subTab === 'explore',
  });

  const playersQuery = useQuery({
    queryKey: ['esports-players'],
    queryFn: gamingHubApi.getPlayers,
    enabled: subTab === 'explore',
  });

  const followsQuery = useQuery({
    queryKey: ['esports-follows', user?.id],
    queryFn: () => gamingHubApi.getMyFollows(accessToken!),
    enabled: Boolean(accessToken),
  });

  const widgetSnapshotQuery = useQuery({
    queryKey: ['widget-snapshot', user?.id],
    queryFn: () => gamingHubApi.getWidgetSnapshot(accessToken!),
    enabled: Boolean(accessToken),
  });

  useEffect(() => {
    if (widgetSnapshotQuery.data?.snapshot) {
      persistWidgetSnapshotLocally(widgetSnapshotQuery.data.snapshot).catch(() => {});
    }
  }, [widgetSnapshotQuery.data?.snapshot]);

  const followMap = useMemo(() => {
    const map = new Map<string, UserFollowRecord>();
    for (const row of followsQuery.data?.follows ?? []) {
      map.set(`${row.target_entity_type}:${row.target_entity_id}`, row);
    }
    return map;
  }, [followsQuery.data?.follows]);

  const toggleFollowMutation = useMutation({
    mutationFn: async ({
      entityType,
      entityId,
      existing,
    }: {
      entityType: FollowEntityType;
      entityId: string;
      existing?: UserFollowRecord;
    }) => {
      if (!accessToken) {
        throw new Error(t('matches.signInToFollowBody'));
      }
      if (existing) {
        await gamingHubApi.deleteFollow(accessToken, entityType, entityId);
        return;
      }
      await gamingHubApi.upsertFollow(accessToken, {
        target_entity_type: entityType,
        target_entity_id: entityId,
        notify_before_match_minutes: 15,
        notify_on_match_start: true,
        notify_on_match_result: true,
        show_in_home_widget: true,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['esports-follows'] });
      queryClient.invalidateQueries({ queryKey: ['esports-matches'] });
      queryClient.invalidateQueries({ queryKey: ['widget-snapshot'] });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    },
    onError: (err) => {
      Alert.alert(t('matches.tabFollowing'), err instanceof Error ? err.message : 'Error');
    },
  });

  const updateFollowPrefsMutation = useMutation({
    mutationFn: (record: UserFollowRecord) =>
      gamingHubApi.upsertFollow(accessToken!, {
        target_entity_type: record.target_entity_type,
        target_entity_id: record.target_entity_id,
        notify_before_match_minutes: record.notify_before_match_minutes,
        notify_on_match_start: record.notify_on_match_start,
        notify_on_match_result: record.notify_on_match_result,
        show_in_home_widget: record.show_in_home_widget,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['esports-follows'] });
      queryClient.invalidateQueries({ queryKey: ['widget-snapshot'] });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    },
  });

  const games = gamesQuery.data?.games ?? [];
  const matches = matchesQuery.data?.matches ?? [];
  const organizations = orgsQuery.data?.organizations ?? [];
  const players = playersQuery.data?.players ?? [];

  const featuredMatch: EsportsMatchSummary | undefined = useMemo(() => {
    if (matches.length === 0) return undefined;
    return matches.find((m) => m.match_status === 'live') ?? matches[0];
  }, [matches]);

  const scheduleMatches = useMemo(() => {
    if (!featuredMatch) return [];
    return matches.filter((m) => m.id !== featuredMatch.id);
  }, [matches, featuredMatch]);

  const isRefreshing =
    matchesQuery.isRefetching || orgsQuery.isRefetching || widgetSnapshotQuery.isRefetching;

  function handleRefresh() {
    matchesQuery.refetch();
    orgsQuery.refetch();
    playersQuery.refetch();
    if (accessToken) {
      followsQuery.refetch();
      widgetSnapshotQuery.refetch();
    }
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.accent}
          />
        }>
        <SectionHeader title={t('matches.title')} subtitle={t('matches.subtitle')} />

        {/* Arena Segmented Control */}
        <View
          style={[
            styles.segmentBar,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          {(
            [
              { key: 'all', label: t('matches.tabAll') },
              { key: 'following', label: t('matches.tabFollowing') },
              { key: 'explore', label: t('matches.tabTeams') },
            ] as const
          ).map((item) => {
            const active = subTab === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setSubTab(item.key)}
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
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {subTab !== 'explore' ? (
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
        ) : null}

        {subTab === 'following' ? (
          accessToken ? (
            <HomeWidgetPreview snapshot={widgetSnapshotQuery.data?.snapshot} />
          ) : (
            <AthetiksCard highlighted>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {t('matches.signInToFollowTitle')}
              </Text>
              <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                {t('matches.signInToFollowBody')}
              </Text>
              <ActionPill
                label={t('common.signInPrompt')}
                onPress={() => router.push('/profile')}
              />
            </AthetiksCard>
          )
        ) : null}

        {subTab === 'explore' ? (
          <View style={styles.sectionStack}>
            <View
              style={[
                styles.searchBox,
                { backgroundColor: theme.backgroundCard, borderColor: theme.border },
              ]}>
              <AppIcon
                name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                size={16}
                color={theme.textMuted}
              />
              <TextInput
                value={teamSearch}
                onChangeText={setTeamSearch}
                placeholder={t('matches.searchPlaceholder')}
                placeholderTextColor={theme.textMuted}
                style={[styles.searchInput, { color: theme.text }]}
              />
            </View>

            <Pressable
              onPress={() => {
                if (!accessToken) {
                  Alert.alert(t('common.signIn'), t('matches.signInToFollowBody'));
                  return;
                }
                setRegisterTeamOpen(true);
              }}
              style={[
                styles.registerCta,
                { backgroundColor: theme.backgroundCard, borderColor: theme.accentBorder },
              ]}>
              <View style={[styles.registerIconWrap, { backgroundColor: theme.accentSoft }]}>
                <AppIcon
                  name={{ ios: 'plus', android: 'add', web: 'add' }}
                  size={16}
                  color={theme.accent}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.rowPrimary, { color: theme.text }]}>
                  {t('matches.missingTeamTitle')}
                </Text>
                <Text style={[styles.rowSecondary, { color: theme.textSecondary }]}>
                  {t('matches.missingTeamSubtitle')}
                </Text>
              </View>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={15}
                color={theme.accentBright}
              />
            </Pressable>

            {orgsQuery.isLoading || playersQuery.isLoading ? (
              <MatchListSkeleton rows={4} />
            ) : (
              <>
                <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
                  {t('matches.organizations')} ({organizations.length})
                </Text>
                {organizations.length === 0 ? (
                  <AthetiksCard>
                    <Text style={[styles.emptyTitle, { color: theme.text }]}>
                      {t('matches.notFoundOrg')} "{teamSearch}"
                    </Text>
                    <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                      {t('matches.notFoundOrgBody')}
                    </Text>
                    <ActionPill
                      label={t('matches.registerNow')}
                      onPress={() => {
                        if (!accessToken) {
                          Alert.alert(t('common.signIn'), t('matches.signInToFollowBody'));
                          return;
                        }
                        setRegisterTeamOpen(true);
                      }}
                    />
                  </AthetiksCard>
                ) : (
                  <View
                    style={[
                      styles.groupedList,
                      { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                    ]}>
                    {organizations.map((org, index) => {
                      const existingFollow = followMap.get(`organization:${org.id}`);
                      const rosterCount = org.rosters?.length ?? 0;
                      const rosterLabel =
                        rosterCount === 1
                          ? t('matches.rosterSingular')
                          : t('matches.rosterPlural');

                      return (
                        <View key={org.id}>
                          {index > 0 ? <HairlineDivider /> : null}
                          <View style={styles.listRowBlock}>
                            <View style={styles.rowBetween}>
                              <TeamCrest
                                tag={org.short_tag}
                                logoUrl={org.logo_image_address}
                                size={42}
                              />
                              <View style={{ flex: 1, gap: 2 }}>
                                <View style={styles.orgNameRow}>
                                  <Text style={[styles.rowPrimary, { color: theme.text }]}>
                                    {org.full_name}
                                  </Text>
                                  {org.verification_status === 'community_registered' ? (
                                    <Text style={[styles.communityTag, { color: theme.accentBright }]}>
                                      {t('matches.community')}
                                    </Text>
                                  ) : null}
                                </View>
                                <Text style={[styles.rowSecondary, { color: theme.textMuted }]}>
                                  {org.short_tag} · {org.region_name ?? 'Global'} · {rosterCount}{' '}
                                  {rosterLabel}
                                </Text>
                              </View>
                              <Pressable
                                onPress={() =>
                                  toggleFollowMutation.mutate({
                                    entityType: 'organization',
                                    entityId: org.id,
                                    existing: existingFollow,
                                  })
                                }
                                style={[
                                  styles.compactToggle,
                                  {
                                    backgroundColor: existingFollow
                                      ? theme.backgroundElevated
                                      : theme.accent,
                                    borderColor: existingFollow ? theme.border : theme.accent,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    styles.compactToggleText,
                                    {
                                      color: existingFollow ? theme.text : theme.accentContrast,
                                    },
                                  ]}>
                                  {existingFollow ? t('matches.following') : t('matches.follow')}
                                </Text>
                              </Pressable>
                            </View>

                            {existingFollow ? (
                              <View style={styles.prefRow}>
                                <Pressable
                                  onPress={() =>
                                    updateFollowPrefsMutation.mutate({
                                      ...existingFollow,
                                      notify_on_match_start: !existingFollow.notify_on_match_start,
                                    })
                                  }
                                  style={styles.iconAction}>
                                  <AppIcon
                                    name={{
                                      ios: existingFollow.notify_on_match_start
                                        ? 'bell.fill'
                                        : 'bell.slash',
                                      android: existingFollow.notify_on_match_start
                                        ? 'notifications_active'
                                        : 'notifications_off',
                                      web: existingFollow.notify_on_match_start
                                        ? 'notifications_active'
                                        : 'notifications_off',
                                    }}
                                    size={13}
                                    color={
                                      existingFollow.notify_on_match_start
                                        ? theme.accentBright
                                        : theme.textMuted
                                    }
                                  />
                                  <Text
                                    style={[
                                      styles.prefLabel,
                                      {
                                        color: existingFollow.notify_on_match_start
                                          ? theme.text
                                          : theme.textMuted,
                                      },
                                    ]}>
                                    {existingFollow.notify_on_match_start
                                      ? t('matches.alerts')
                                      : t('matches.muted')}
                                  </Text>
                                </Pressable>

                                <Pressable
                                  onPress={() =>
                                    updateFollowPrefsMutation.mutate({
                                      ...existingFollow,
                                      show_in_home_widget: !existingFollow.show_in_home_widget,
                                    })
                                  }
                                  style={styles.iconAction}>
                                  <AppIcon
                                    name={{
                                      ios: existingFollow.show_in_home_widget ? 'pin.fill' : 'pin',
                                      android: 'push_pin',
                                      web: 'push_pin',
                                    }}
                                    size={13}
                                    color={
                                      existingFollow.show_in_home_widget
                                        ? theme.accentBright
                                        : theme.textMuted
                                    }
                                  />
                                  <Text
                                    style={[
                                      styles.prefLabel,
                                      {
                                        color: existingFollow.show_in_home_widget
                                          ? theme.text
                                          : theme.textMuted,
                                      },
                                    ]}>
                                    {existingFollow.show_in_home_widget
                                      ? t('matches.inWidget')
                                      : t('matches.noWidget')}
                                  </Text>
                                </Pressable>
                              </View>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

                <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
                  {t('matches.proPlayers')} ({players.length})
                </Text>
                <View
                  style={[
                    styles.groupedList,
                    { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                  ]}>
                  {players.map((player, index) => {
                    const existingFollow = followMap.get(`player:${player.id}`);
                    const gameAccent = getGameAccentColor(player.current_roster?.game?.slug);
                    return (
                      <View key={player.id}>
                        {index > 0 ? <HairlineDivider /> : null}
                        <View style={[styles.listRowBlock, styles.rowBetween]}>
                          <PlayerAvatar
                            handle={player.in_game_handle}
                            photoUrl={player.photo_image_address}
                            size={44}
                            accentColor={gameAccent}
                          />
                          <View style={{ flex: 1, gap: 2 }}>
                            <View style={styles.orgNameRow}>
                              <Text style={[styles.rowPrimary, { color: theme.text }]}>
                                {player.in_game_handle}
                              </Text>
                              {player.current_roster?.organization ? (
                                <View
                                  style={[
                                    styles.miniTagPill,
                                    { backgroundColor: theme.backgroundElevated },
                                  ]}>
                                  <Text
                                    style={[styles.miniTagText, { color: theme.textSecondary }]}>
                                    {player.current_roster.organization.short_tag}
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                            <Text style={[styles.rowSecondary, { color: theme.textMuted }]}>
                              {player.current_roster?.game?.full_name ?? 'Esports'} ·{' '}
                              {player.primary_role ?? 'Pro'}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() =>
                              toggleFollowMutation.mutate({
                                entityType: 'player',
                                entityId: player.id,
                                existing: existingFollow,
                              })
                            }
                            style={[
                              styles.compactToggle,
                              {
                                backgroundColor: existingFollow
                                  ? theme.backgroundElevated
                                  : theme.accent,
                                borderColor: existingFollow ? theme.border : theme.accent,
                              },
                            ]}>
                            <Text
                              style={[
                                styles.compactToggleText,
                                { color: existingFollow ? theme.text : theme.accentContrast },
                              ]}>
                              {existingFollow ? t('matches.following') : t('matches.follow')}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        ) : matchesQuery.isLoading ? (
          <MatchListSkeleton rows={4} />
        ) : matchesQuery.error ? (
          <AthetiksCard>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {t('matches.noConnectionTitle')}
            </Text>
            <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
              {t('matches.noConnectionBody')}
            </Text>
          </AthetiksCard>
        ) : matches.length === 0 ? (
          <AthetiksCard>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {subTab === 'following'
                ? t('matches.noMatchesFollowing')
                : t('matches.noMatchesFilter')}
            </Text>
            <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
              {t('matches.tryOtherGame')}
            </Text>
            <ActionPill
              label={t('matches.exploreTeams')}
              variant="secondary"
              onPress={() => setSubTab('explore')}
            />
          </AthetiksCard>
        ) : (
          <View style={styles.sectionStack}>
            {/* Featured Broadcast Hero Match Card */}
            {featuredMatch ? (
              <AthetiksCard highlighted style={styles.heroCard}>
                <View style={styles.rowBetween}>
                  <GameBadge
                    name={featuredMatch.game?.full_name ?? 'Esports'}
                    slug={featuredMatch.game?.slug}
                  />
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          featuredMatch.match_status === 'live'
                            ? theme.liveSoft
                            : theme.backgroundElevated,
                      },
                    ]}>
                    {featuredMatch.match_status === 'live' ? <LiveDot /> : null}
                    <Text
                      style={[
                        styles.statusBadgeText,
                        {
                          color:
                            featuredMatch.match_status === 'live'
                              ? theme.live
                              : theme.accentBright,
                        },
                      ]}>
                      {featuredMatch.match_status === 'live'
                        ? t('common.live')
                        : formatShortTime(
                            featuredMatch.scheduled_start_timestamp,
                            t('common.soon'),
                          )}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.heroTournament, { color: theme.textSecondary }]} numberOfLines={1}>
                  {featuredMatch.tournament?.tournament_name ?? 'Championship Series'}
                </Text>

                <View style={styles.heroMatchup}>
                  <View style={styles.heroTeamCol}>
                    <TeamCrest
                      tag={featuredMatch.home_roster?.organization?.short_tag ?? 'HOM'}
                      logoUrl={featuredMatch.home_roster?.organization?.logo_image_address}
                      size={54}
                    />
                    <Text style={[styles.heroTeamTag, { color: theme.text }]} numberOfLines={1}>
                      {featuredMatch.home_roster?.organization?.short_tag ?? 'HOME'}
                    </Text>
                    <Text
                      style={[styles.heroTeamFull, { color: theme.textMuted }]}
                      numberOfLines={1}>
                      {featuredMatch.home_roster?.organization?.full_name ?? ''}
                    </Text>
                  </View>

                  <View style={styles.heroScoreCenter}>
                    <Text style={[styles.heroScoreText, { color: theme.text }]}>
                      {featuredMatch.home_roster_score}
                      <Text style={{ color: theme.textMuted }}> — </Text>
                      {featuredMatch.away_roster_score}
                    </Text>
                    <View
                      style={[
                        styles.boPill,
                        { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                      ]}>
                      <Text style={[styles.boPillText, { color: theme.textSecondary }]}>
                        BO{featuredMatch.best_of_maps_count}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.heroTeamCol}>
                    <TeamCrest
                      tag={featuredMatch.away_roster?.organization?.short_tag ?? 'AWY'}
                      logoUrl={featuredMatch.away_roster?.organization?.logo_image_address}
                      size={54}
                    />
                    <Text style={[styles.heroTeamTag, { color: theme.text }]} numberOfLines={1}>
                      {featuredMatch.away_roster?.organization?.short_tag ?? 'AWAY'}
                    </Text>
                    <Text
                      style={[styles.heroTeamFull, { color: theme.textMuted }]}
                      numberOfLines={1}>
                      {featuredMatch.away_roster?.organization?.full_name ?? ''}
                    </Text>
                  </View>
                </View>

                {featuredMatch.stream_web_address ? (
                  <ActionPill
                    label={t('matches.watchStream')}
                    onPress={() => {
                      if (featuredMatch.stream_web_address) {
                        WebBrowser.openBrowserAsync(featuredMatch.stream_web_address);
                      }
                    }}
                  />
                ) : null}
              </AthetiksCard>
            ) : null}

            {/* Remaining Schedule Broadcast List */}
            {scheduleMatches.length > 0 ? (
              <>
                <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
                  {t('matches.upcomingSchedule')} ({scheduleMatches.length})
                </Text>
                <View
                  style={[
                    styles.groupedList,
                    { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                  ]}>
                  {scheduleMatches.map((match, index) => {
                    const isLive = match.match_status === 'live';
                    const gameAccent = getGameAccentColor(match.game?.slug);
                    return (
                      <View key={match.id}>
                        {index > 0 ? <HairlineDivider /> : null}
                        <Pressable
                          onPress={() => {
                            if (match.stream_web_address) {
                              WebBrowser.openBrowserAsync(match.stream_web_address);
                            }
                          }}
                          style={({ pressed }) => [
                            styles.matchRowItem,
                            pressed && { backgroundColor: theme.backgroundElevated },
                          ]}>
                          <View style={styles.rowBetween}>
                            <View style={styles.inlineGameMeta}>
                              <View style={[styles.chipDot, { backgroundColor: gameAccent }]} />
                              <Text
                                style={[styles.matchMeta, { color: theme.textSecondary }]}
                                numberOfLines={1}>
                                {match.game?.full_name ?? 'Esports'} ·{' '}
                                {match.tournament?.tournament_name ?? 'Tournament'}
                              </Text>
                            </View>
                            <View style={styles.statusCluster}>
                              {isLive ? <LiveDot /> : null}
                              <Text
                                style={[
                                  styles.statusLabel,
                                  { color: isLive ? theme.live : theme.textMuted },
                                ]}>
                                {isLive
                                  ? t('common.live')
                                  : formatShortTime(
                                      match.scheduled_start_timestamp,
                                      t('common.soon'),
                                    )}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.scoreboardRow}>
                            <View style={styles.teamSide}>
                              <TeamCrest
                                tag={match.home_roster?.organization?.short_tag ?? 'HOM'}
                                logoUrl={match.home_roster?.organization?.logo_image_address}
                                size={36}
                              />
                              <Text style={[styles.teamLabel, { color: theme.text }]} numberOfLines={1}>
                                {match.home_roster?.organization?.short_tag ?? 'HOME'}
                              </Text>
                            </View>
                            <Text style={[styles.scoreDigits, { color: theme.text }]}>
                              {match.home_roster_score}
                              <Text style={{ color: theme.textMuted }}> — </Text>
                              {match.away_roster_score}
                            </Text>
                            <View style={[styles.teamSide, styles.teamSideRight]}>
                              <Text
                                style={[styles.teamLabel, styles.rightText, { color: theme.text }]}
                                numberOfLines={1}>
                                {match.away_roster?.organization?.short_tag ?? 'AWAY'}
                              </Text>
                              <TeamCrest
                                tag={match.away_roster?.organization?.short_tag ?? 'AWY'}
                                logoUrl={match.away_roster?.organization?.logo_image_address}
                                size={36}
                              />
                            </View>
                          </View>

                          <View style={styles.rowBetween}>
                            <Text style={[styles.boLabel, { color: theme.textMuted }]}>
                              BO{match.best_of_maps_count}
                            </Text>
                            {match.stream_web_address ? (
                              <View style={styles.streamInline}>
                                <Text style={[styles.streamLabel, { color: theme.accentBright }]}>
                                  {t('matches.watchStream')}
                                </Text>
                                <AppIcon
                                  name={{
                                    ios: 'arrow.up.right',
                                    android: 'open_in_new',
                                    web: 'open_in_new',
                                  }}
                                  size={12}
                                  color={theme.accentBright}
                                />
                              </View>
                            ) : null}
                          </View>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </>
            ) : null}

            {/* Quick discovery CTA so single-match filtered states stay actionable */}
            <Pressable
              onPress={() => setSubTab('explore')}
              style={[
                styles.registerCta,
                { backgroundColor: theme.backgroundCard, borderColor: theme.border },
              ]}>
              <View style={[styles.registerIconWrap, { backgroundColor: theme.accentSoft }]}>
                <AppIcon
                  name={{ ios: 'person.3.fill', android: 'groups', web: 'groups' }}
                  size={16}
                  color={theme.accent}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.rowPrimary, { color: theme.text }]}>
                  {t('matches.exploreTeams')}
                </Text>
                <Text style={[styles.rowSecondary, { color: theme.textSecondary }]}>
                  {t('matches.missingTeamSubtitle')}
                </Text>
              </View>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={15}
                color={theme.textMuted}
              />
            </Pressable>
          </View>
        )}

        <Text style={[styles.attributionFooter, { color: theme.textMuted }]}>
          {t('matches.attribution')}
        </Text>
      </ScrollView>

      <RegisterTeamScreen
        visible={registerTeamOpen}
        games={games}
        initialSearchText={teamSearch}
        onClose={() => setRegisterTeamOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 110 },
  segmentBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: Radius.sm,
  },
  segmentLabel: { fontSize: 13, fontWeight: '700' },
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
  sectionStack: { gap: Spacing.three },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  heroCard: {
    padding: Spacing.three,
    gap: Spacing.twoHalf,
  },
  heroTournament: { fontSize: 13, fontWeight: '600' },
  heroMatchup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  heroTeamCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  heroTeamTag: {
    fontFamily: DisplayFont.bold,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  heroTeamFull: {
    fontSize: 11,
    fontWeight: '500',
  },
  heroScoreCenter: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  heroScoreText: {
    fontFamily: DisplayFont.bold,
    fontSize: 30,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  boPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  boPillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  groupedList: {
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
  },
  listRowBlock: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    gap: Spacing.two,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  inlineGameMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  rowPrimary: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
  rowSecondary: { fontSize: 12 },
  compactToggle: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  compactToggleText: { fontSize: 12, fontWeight: '700' },
  prefRow: { flexDirection: 'row', gap: Spacing.three, paddingTop: 2 },
  iconAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prefLabel: { fontSize: 12, fontWeight: '600' },
  matchRowItem: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 15,
    gap: 12,
  },
  matchMeta: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  statusCluster: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  scoreboardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teamSide: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  teamSideRight: { justifyContent: 'flex-end' },
  teamLabel: { fontFamily: DisplayFont.bold, fontSize: 16, letterSpacing: -0.2 },
  rightText: { textAlign: 'right' },
  scoreDigits: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 8,
  },
  boLabel: { fontSize: 12, fontWeight: '600' },
  streamInline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  streamLabel: { fontSize: 12, fontWeight: '700' },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  bodyMuted: { fontSize: 13, lineHeight: 19 },
  attributionFooter: { fontSize: 11, textAlign: 'center', paddingTop: Spacing.two },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  registerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  registerIconWrap: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orgNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  communityTag: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  miniTagPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.xs,
  },
  miniTagText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
