import type { FollowEntityType } from '@gaminghub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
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
  HairlineDivider,
  LiveDot,
  SectionHeader,
} from '@/components/athetiks/ui-primitives';
import {
  MatchDetailModal,
  type TournamentOpenRequest,
} from '@/components/esports/match-detail-modal';
import { TournamentDetailModal } from '@/components/esports/tournament-detail-modal';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { useOnboarding } from '@/providers/onboarding-provider';
import { RegisterTeamScreen } from '@/screens/register-team-screen';
import {
  gamingHubApi,
  type EsportsMatchSummary,
  type MatchDayFilter,
  type UserFollowRecord,
} from '@/services/api';
import { HomeWidgetPreview } from '@/widgets/home-widget-preview';
import { persistWidgetSnapshotLocally } from '@/widgets/widget-snapshot-bridge';

type MatchesSubTab = 'matches' | 'explore';

interface GameMatchGroup {
  slug: string;
  name: string;
  matches: EsportsMatchSummary[];
  hasLive: boolean;
  isFavoriteGame: boolean;
}

function formatShortTime(iso: string, fallback: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MatchesScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { accessToken, user } = useAuth();
  const {
    state: onboardingState,
    toggleFavoriteMatch,
    toggleFollowedOrg,
  } = useOnboarding();

  const [subTab, setSubTab] = useState<MatchesSubTab>('matches');
  const [selectedDay, setSelectedDay] = useState<MatchDayFilter>('today');
  const [selectedGameId, setSelectedGameId] = useState<string | undefined>(undefined);
  const [collapsedGames, setCollapsedGames] = useState<Record<string, boolean>>({});
  const [teamSearch, setTeamSearch] = useState('');
  const [registerTeamOpen, setRegisterTeamOpen] = useState(false);

  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [selectedTournament, setSelectedTournament] = useState<TournamentOpenRequest | null>(null);

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
  });

  const matchesQuery = useQuery({
    queryKey: ['esports-matches', selectedDay, selectedGameId, user?.id],
    queryFn: () =>
      gamingHubApi.getMatches({
        day: selectedDay,
        gameId: selectedGameId,
        accessToken,
      }),
    enabled: subTab === 'matches',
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

  const followedOrgIdsSet = useMemo(() => {
    const set = new Set<string>(onboardingState.followedOrgIds);
    for (const row of followsQuery.data?.follows ?? []) {
      if (row.target_entity_type === 'organization') {
        set.add(row.target_entity_id);
      }
    }
    return set;
  }, [onboardingState.followedOrgIds, followsQuery.data?.follows]);

  const favoriteMatchIdsSet = useMemo(
    () => new Set<string>(onboardingState.favoriteMatchIds),
    [onboardingState.favoriteMatchIds],
  );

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
        if (entityType === 'organization') {
          await toggleFollowedOrg(entityId);
          return;
        }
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
      Alert.alert(t('matches.favoritesSection'), err instanceof Error ? err.message : 'Error');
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

  const favSlugsOrder = onboardingState.favoriteGameSlugs;

  const sortedGames = useMemo(() => {
    const raw = gamesQuery.data?.games ?? [];
    const featured = raw.filter((g) => g.is_featured !== false);
    const list = featured.length > 0 ? featured : raw;
    return [...list].sort((a, b) => {
      const idxA = favSlugsOrder.indexOf(a.slug);
      const idxB = favSlugsOrder.indexOf(b.slug);
      const aFav = idxA !== -1;
      const bFav = idxB !== -1;
      if (aFav && bFav) return idxA - idxB;
      if (aFav) return -1;
      if (bFav) return 1;
      return (a.popularity_rank ?? 99) - (b.popularity_rank ?? 99);
    });
  }, [gamesQuery.data?.games, favSlugsOrder]);

  const matches = matchesQuery.data?.matches ?? [];
  const organizations = orgsQuery.data?.organizations ?? [];
  const players = playersQuery.data?.players ?? [];

  function isMatchFavorite(match: EsportsMatchSummary): boolean {
    if (favoriteMatchIdsSet.has(match.id)) return true;
    const homeId = match.home_roster?.organization?.id;
    const awayId = match.away_roster?.organization?.id;
    const homeTag = match.home_roster?.organization?.short_tag?.toLowerCase();
    const awayTag = match.away_roster?.organization?.short_tag?.toLowerCase();
    if (homeId && followedOrgIdsSet.has(homeId)) return true;
    if (awayId && followedOrgIdsSet.has(awayId)) return true;
    if (homeTag && followedOrgIdsSet.has(`org-${homeTag}`)) return true;
    if (awayTag && followedOrgIdsSet.has(`org-${awayTag}`)) return true;
    return false;
  }

  const favoriteMatches = useMemo(
    () => matches.filter((m) => isMatchFavorite(m)),
    [matches, favoriteMatchIdsSet, followedOrgIdsSet],
  );

  const groupedByGame = useMemo<GameMatchGroup[]>(() => {
    const map = new Map<string, GameMatchGroup>();
    for (const m of matches) {
      const slug = m.game?.slug ?? 'esports';
      const name = m.game?.full_name ?? 'Esports';
      let group = map.get(slug);
      if (!group) {
        group = {
          slug,
          name,
          matches: [],
          hasLive: false,
          isFavoriteGame: favSlugsOrder.includes(slug),
        };
        map.set(slug, group);
      }
      group.matches.push(m);
      if (m.match_status === 'live') {
        group.hasLive = true;
      }
    }

    // Sort matches inside each game: Live first, then Scheduled, then Completed
    const statusWeight: Record<string, number> = {
      live: 0,
      scheduled: 1,
      completed: 2,
      postponed: 3,
      cancelled: 4,
    };

    const groups = Array.from(map.values()).map((g) => ({
      ...g,
      matches: [...g.matches].sort(
        (a, b) => (statusWeight[a.match_status] ?? 9) - (statusWeight[b.match_status] ?? 9),
      ),
    }));

    return groups.sort((a, b) => {
      const favA = favSlugsOrder.indexOf(a.slug);
      const favB = favSlugsOrder.indexOf(b.slug);
      if (favA !== -1 && favB !== -1) return favA - favB;
      if (favA !== -1) return -1;
      if (favB !== -1) return 1;
      if (a.hasLive !== b.hasLive) return a.hasLive ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [matches, favSlugsOrder]);

  function toggleGroupCollapse(slug: string) {
    setCollapsedGames((prev) => ({ ...prev, [slug]: !prev[slug] }));
    Haptics.selectionAsync().catch(() => {});
  }

  function handleToggleStar(match: EsportsMatchSummary) {
    toggleFavoriteMatch(match.id).catch(() => {});
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }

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

        {/* 2-Tab Broadcast Segmented Control: Partidos | Equipos */}
        <View
          style={[
            styles.segmentBar,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          {(
            [
              { key: 'matches', label: t('matches.tabMatches') },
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

        {subTab === 'matches' ? (
          <>
            {/* Date Strip: Ayer · Hoy · Mañana */}
            <View style={styles.dayStrip}>
              {(
                [
                  { key: 'yesterday', label: t('matches.dayYesterday') },
                  { key: 'today', label: t('matches.dayToday') },
                  { key: 'tomorrow', label: t('matches.dayTomorrow') },
                ] as const
              ).map((day) => {
                const active = selectedDay === day.key;
                return (
                  <Pressable
                    key={day.key}
                    onPress={() => {
                      setSelectedDay(day.key);
                      Haptics.selectionAsync().catch(() => {});
                    }}
                    style={[
                      styles.dayPill,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.backgroundCard,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.dayPillText,
                        { color: active ? theme.accentBright : theme.textSecondary },
                      ]}>
                      {day.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Horizontal Game Filter Chips (User's Favorites First) */}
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
              {sortedGames.map((game) => {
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

            {matchesQuery.isLoading ? (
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
            ) : (
              <View style={styles.sectionStack}>
                {/* Integrated ★ Tus Favoritos Section */}
                {!selectedGameId ? (
                  <View style={styles.favBlock}>
                    <View style={styles.favHeaderRow}>
                      <View style={styles.favHeaderTitleWrap}>
                        <AppIcon
                          name={{ ios: 'star.fill', android: 'star', web: 'star' }}
                          size={14}
                          color={theme.accentBright}
                        />
                        <Text style={[styles.favSectionTitle, { color: theme.text }]}>
                          {t('matches.favoritesSection')}
                        </Text>
                        {favoriteMatches.length > 0 ? (
                          <View
                            style={[styles.countBadge, { backgroundColor: theme.accentSoft }]}>
                            <Text style={[styles.countBadgeText, { color: theme.accentBright }]}>
                              {favoriteMatches.length}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    {favoriteMatches.length > 0 ? (
                      <View
                        style={[
                          styles.groupedList,
                          {
                            backgroundColor: theme.backgroundCard,
                            borderColor: theme.accentBorder,
                          },
                        ]}>
                        {favoriteMatches.map((match, idx) => (
                          <View key={`fav-${match.id}`}>
                            {idx > 0 ? <HairlineDivider /> : null}
                            <BroadcastMatchRow
                              match={match}
                              isFavorite={isMatchFavorite(match)}
                              onOpenMatch={() => setSelectedMatchId(match.id)}
                              onOpenTournament={() =>
                                setSelectedTournament({
                                  id:
                                    match.tournament?.id ??
                                    `tourney-${match.game?.slug ?? 'valorant'}`,
                                  name:
                                    match.tournament?.tournament_name ??
                                    `${match.game?.full_name ?? 'Esports'} League`,
                                  gameSlug: match.game?.slug ?? 'valorant',
                                })
                              }
                              onToggleStar={() => handleToggleStar(match)}
                            />
                          </View>
                        ))}
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.favEmptyBanner,
                          { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                        ]}>
                        <Text style={[styles.favEmptyText, { color: theme.textSecondary }]}>
                          {t('matches.favoritesEmptyHint')}
                        </Text>
                        <Pressable
                          onPress={() => setSubTab('explore')}
                          style={[
                            styles.favEmptyCta,
                            {
                              backgroundColor: theme.backgroundElevated,
                              borderColor: theme.accentBorder,
                            },
                          ]}>
                          <Text style={[styles.favEmptyCtaText, { color: theme.accentBright }]}>
                            {t('matches.pickFavoritesCta')}
                          </Text>
                        </Pressable>
                      </View>
                    )}

                    {accessToken && widgetSnapshotQuery.data?.snapshot ? (
                      <HomeWidgetPreview snapshot={widgetSnapshotQuery.data.snapshot} />
                    ) : null}
                  </View>
                ) : null}

                {/* Matches Grouped By Game (Collapsible Sections) */}
                {groupedByGame.length === 0 ? (
                  <AthetiksCard>
                    <Text style={[styles.emptyTitle, { color: theme.text }]}>
                      {t('matches.noMatchesFilter')}
                    </Text>
                    <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                      {t('matches.tryOtherGame')}
                    </Text>
                    <ActionPill
                      label={t('common.all')}
                      variant="secondary"
                      onPress={() => setSelectedGameId(undefined)}
                    />
                  </AthetiksCard>
                ) : (
                  groupedByGame.map((group) => {
                    const isCollapsed = Boolean(collapsedGames[group.slug]);
                    const gameAccent = getGameAccentColor(group.slug);
                    return (
                      <View
                        key={group.slug}
                        style={[
                          styles.gameGroupCard,
                          {
                            backgroundColor: theme.backgroundCard,
                            borderColor: group.hasLive ? theme.accentBorder : theme.border,
                          },
                        ]}>
                        {/* Collapsible Game Header */}
                        <Pressable
                          onPress={() => toggleGroupCollapse(group.slug)}
                          style={[
                            styles.gameGroupHeader,
                            { backgroundColor: theme.backgroundElevated },
                          ]}>
                          <View style={[styles.gameGroupDot, { backgroundColor: gameAccent }]} />
                          <Text style={[styles.gameGroupTitle, { color: theme.text }]}>
                            {group.name}
                          </Text>
                          <View
                            style={[
                              styles.countBadge,
                              { backgroundColor: theme.backgroundCard },
                            ]}>
                            <Text style={[styles.countBadgeText, { color: theme.textSecondary }]}>
                              {group.matches.length}
                            </Text>
                          </View>

                          {group.hasLive ? (
                            <View style={[styles.groupLivePill, { backgroundColor: theme.liveSoft }]}>
                              <LiveDot />
                              <Text style={[styles.groupLiveText, { color: theme.live }]}>
                                {t('common.live')}
                              </Text>
                            </View>
                          ) : null}

                          <View style={{ flex: 1 }} />
                          <AppIcon
                            name={{
                              ios: isCollapsed ? 'chevron.down' : 'chevron.up',
                              android: isCollapsed ? 'expand_more' : 'expand_less',
                              web: isCollapsed ? 'expand_more' : 'expand_less',
                            }}
                            size={16}
                            color={theme.textMuted}
                          />
                        </Pressable>

                        {!isCollapsed ? (
                          <View>
                            {group.matches.map((match, idx) => (
                              <View key={match.id}>
                                {idx > 0 ? <HairlineDivider /> : null}
                                <BroadcastMatchRow
                                  match={match}
                                  isFavorite={isMatchFavorite(match)}
                                  onOpenMatch={() => setSelectedMatchId(match.id)}
                                  onOpenTournament={() =>
                                    setSelectedTournament({
                                      id:
                                        match.tournament?.id ??
                                        `tourney-${match.game?.slug ?? 'valorant'}`,
                                      name:
                                        match.tournament?.tournament_name ??
                                        `${match.game?.full_name ?? 'Esports'} League`,
                                      gameSlug: match.game?.slug ?? 'valorant',
                                    })
                                  }
                                  onToggleStar={() => handleToggleStar(match)}
                                />
                              </View>
                            ))}
                          </View>
                        ) : null}
                      </View>
                    );
                  })
                )}

                <Text style={[styles.attribution, { color: theme.textMuted }]}>
                  {t('matches.attribution')}
                </Text>
              </View>
            )}
          </>
        ) : (
          /* EQUIPOS (Teams & Pro Players Directory) */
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
                      const isFollowingOrg =
                        Boolean(existingFollow) ||
                        followedOrgIdsSet.has(org.id) ||
                        followedOrgIdsSet.has(`org-${org.short_tag.toLowerCase()}`);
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
                                    backgroundColor: isFollowingOrg
                                      ? theme.backgroundElevated
                                      : theme.accent,
                                    borderColor: isFollowingOrg ? theme.border : theme.accent,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    styles.compactToggleText,
                                    {
                                      color: isFollowingOrg ? theme.text : theme.accentContrast,
                                    },
                                  ]}>
                                  {isFollowingOrg ? t('matches.following') : t('matches.follow')}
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
        )}
      </ScrollView>

      {/* Match Detail Modal (Pre-match, Live, Final) */}
      <MatchDetailModal
        matchId={selectedMatchId}
        visible={Boolean(selectedMatchId)}
        isFavorite={
          selectedMatchId
            ? favoriteMatches.some((m) => m.id === selectedMatchId) ||
              favoriteMatchIdsSet.has(selectedMatchId)
            : false
        }
        onToggleFavorite={() => {
          if (selectedMatchId) {
            toggleFavoriteMatch(selectedMatchId).catch(() => {});
          }
        }}
        onClose={() => setSelectedMatchId(null)}
        onOpenTournament={(req) => setSelectedTournament(req)}
      />

      {/* Tournament Standings & Top Players Modal */}
      <TournamentDetailModal
        request={selectedTournament}
        visible={Boolean(selectedTournament)}
        onClose={() => setSelectedTournament(null)}
        onSelectMatch={(matchId) => setSelectedMatchId(matchId)}
      />

      {/* Register Community Team Modal */}
      <RegisterTeamScreen
        visible={registerTeamOpen}
        games={gamesQuery.data?.games ?? []}
        onClose={() => setRegisterTeamOpen(false)}
      />
    </SafeAreaView>
  );
}

function BroadcastMatchRow({
  match,
  isFavorite,
  onOpenMatch,
  onOpenTournament,
  onToggleStar,
}: {
  match: EsportsMatchSummary;
  isFavorite: boolean;
  onOpenMatch: () => void;
  onOpenTournament: () => void;
  onToggleStar: () => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  const isLive = match.match_status === 'live';
  const isCompleted = match.match_status === 'completed';

  const homeOrg = match.home_roster?.organization;
  const awayOrg = match.away_roster?.organization;

  return (
    <View style={styles.matchCardContainer}>
      {/* Top Meta Row: Clickable Tournament Pill + Status + Quick Favorite Star */}
      <View style={styles.matchTopRow}>
        <Pressable
          onPress={onOpenTournament}
          hitSlop={6}
          style={({ pressed }) => [
            styles.tournamentLinkBtn,
            pressed && { opacity: 0.7 },
          ]}>
          <Text style={[styles.tournamentLinkText, { color: theme.textSecondary }]} numberOfLines={1}>
            {match.tournament?.tournament_name ?? `${match.game?.full_name ?? 'Esports'} League`}
          </Text>
          <AppIcon
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={12}
            color={theme.accentBright}
          />
        </Pressable>

        <View style={styles.matchTopRight}>
          <Text style={[styles.boTag, { color: theme.textMuted }]}>
            BO{match.best_of_maps_count}
          </Text>

          {isLive ? (
            <View style={[styles.inlineLivePill, { backgroundColor: theme.liveSoft }]}>
              <LiveDot />
              <Text style={[styles.inlineLiveText, { color: theme.live }]}>{t('common.live')}</Text>
            </View>
          ) : isCompleted ? (
            <View style={[styles.inlineStatusPill, { backgroundColor: theme.successSoft }]}>
              <Text style={[styles.inlineStatusText, { color: theme.success }]}>
                {t('common.finished')}
              </Text>
            </View>
          ) : (
            <Text style={[styles.inlineTimeText, { color: theme.accentBright }]}>
              {formatShortTime(match.scheduled_start_timestamp, t('common.soon'))}
            </Text>
          )}

          <Pressable onPress={onToggleStar} hitSlop={8} style={styles.starBtn}>
            <AppIcon
              name={{
                ios: isFavorite ? 'star.fill' : 'star',
                android: isFavorite ? 'star' : 'star_border',
                web: isFavorite ? 'star' : 'star_border',
              }}
              size={16}
              color={isFavorite ? theme.accentBright : theme.textMuted}
            />
          </Pressable>
        </View>
      </View>

      {/* Matchup Body -> Opens MatchDetailModal */}
      <Pressable
        onPress={onOpenMatch}
        style={({ pressed }) => [
          styles.matchBodyRow,
          pressed && { opacity: 0.78 },
        ]}>
        {/* Home Side */}
        <View style={styles.matchTeamLeft}>
          <TeamCrest
            tag={homeOrg?.short_tag ?? 'HOM'}
            logoUrl={homeOrg?.logo_image_address}
            size={36}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.matchTeamName, { color: theme.text }]} numberOfLines={1}>
              {homeOrg?.full_name ?? 'Home'}
            </Text>
            <Text style={[styles.matchTeamTag, { color: theme.textMuted }]}>
              {homeOrg?.short_tag ?? 'HOM'}
            </Text>
          </View>
        </View>

        {/* Center Score / VS */}
        <View
          style={[
            styles.scoreBox,
            {
              backgroundColor: isLive ? theme.liveSoft : theme.backgroundElevated,
              borderColor: isLive ? theme.live : theme.border,
            },
          ]}>
          {match.match_status === 'scheduled' ? (
            <Text style={[styles.vsText, { color: theme.textMuted }]}>VS</Text>
          ) : (
            <Text style={[styles.scoreDigits, { color: isLive ? theme.live : theme.text }]}>
              {match.home_roster_score} : {match.away_roster_score}
            </Text>
          )}
        </View>

        {/* Away Side */}
        <View style={styles.matchTeamRight}>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text
              style={[styles.matchTeamName, { color: theme.text, textAlign: 'right' }]}
              numberOfLines={1}>
              {awayOrg?.full_name ?? 'Away'}
            </Text>
            <Text style={[styles.matchTeamTag, { color: theme.textMuted }]}>
              {awayOrg?.short_tag ?? 'AWY'}
            </Text>
          </View>
          <TeamCrest
            tag={awayOrg?.short_tag ?? 'AWY'}
            logoUrl={awayOrg?.logo_image_address}
            size={36}
          />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: 112,
    gap: Spacing.three,
  },
  segmentBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  segmentLabel: { fontSize: 13, fontWeight: '700' },

  dayStrip: {
    flexDirection: 'row',
    gap: 8,
  },
  dayPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  dayPillText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },

  chipRow: { gap: 8, paddingVertical: 2 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  filterText: { fontSize: 12, fontWeight: '700' },

  sectionStack: { gap: Spacing.three },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },

  favBlock: { gap: 8 },
  favHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  favHeaderTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  favSectionTitle: { fontSize: 14, fontWeight: '800', letterSpacing: -0.2 },
  countBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  countBadgeText: { fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },

  favEmptyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  favEmptyText: { flex: 1, fontSize: 12, lineHeight: 16 },
  favEmptyCta: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  favEmptyCtaText: { fontSize: 11, fontWeight: '800' },

  gameGroupCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  gameGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  gameGroupDot: { width: 9, height: 9, borderRadius: 5 },
  gameGroupTitle: { fontSize: 14, fontWeight: '800', letterSpacing: -0.2 },
  groupLivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  groupLiveText: { fontSize: 10, fontWeight: '800' },

  matchCardContainer: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  matchTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tournamentLinkBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  tournamentLinkText: { fontSize: 11, fontWeight: '700', flexShrink: 1 },
  matchTopRight: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  boTag: { fontSize: 10, fontWeight: '800', fontVariant: ['tabular-nums'] },
  inlineLivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  inlineLiveText: { fontSize: 10, fontWeight: '800' },
  inlineStatusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  inlineStatusText: { fontSize: 10, fontWeight: '800' },
  inlineTimeText: { fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  starBtn: { padding: 2 },

  matchBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  matchTeamLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  matchTeamRight: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  matchTeamName: { fontSize: 13, fontWeight: '800' },
  matchTeamTag: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  scoreBox: {
    minWidth: 58,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreDigits: {
    fontFamily: DisplayFont.bold,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  vsText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },

  groupedList: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listRowBlock: { padding: 14, gap: 10 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  orgNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  rowPrimary: { fontSize: 14, fontWeight: '700' },
  rowSecondary: { fontSize: 12 },
  communityTag: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  miniTagPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  miniTagText: { fontSize: 10, fontWeight: '800' },
  compactToggle: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  compactToggleText: { fontSize: 12, fontWeight: '700' },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingLeft: 52,
  },
  iconAction: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  prefLabel: { fontSize: 12, fontWeight: '600' },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  registerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  registerIconWrap: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  bodyMuted: { fontSize: 13, lineHeight: 19, marginBottom: 12 },
  attribution: {
    fontSize: 11,
    textAlign: 'center',
    paddingVertical: 6,
  },
});
