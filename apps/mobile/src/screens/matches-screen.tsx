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
import { showArenaAlert } from '@/components/athetiks/arena-dialog-provider';
import { MatchListSkeleton } from '@/components/athetiks/editorial-skeleton';
import { PlayerAvatar, TeamCrest } from '@/components/athetiks/team-crest';
import {
  ActionPill,
  AthetiksCard,
  HairlineDivider,
  LiveDot,
} from '@/components/athetiks/ui-primitives';
import {
  MatchDetailModal,
  type TournamentOpenRequest,
} from '@/components/esports/match-detail-modal';
import { TournamentDetailModal } from '@/components/esports/tournament-detail-modal';
import { WidgetsAndNotificationsModal } from '@/components/profile/widgets-notifications-modal';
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
import { syncScheduledMatchNotifications } from '@/services/notifications';
import { syncAndroidWidgetFavoriteTeams } from '@/widgets/android-widget-favorites';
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
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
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
  const [widgetsHubOpen, setWidgetsHubOpen] = useState(false);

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
    staleTime: 5 * 60_000,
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
      showArenaAlert(t('matches.favoritesSection'), err instanceof Error ? err.message : 'Error');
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

  const { followedTagsSet, followedNamesSet } = useMemo(() => {
    const tags = new Set<string>();
    const names = new Set<string>();
    for (const id of followedOrgIdsSet) {
      const lower = id.toLowerCase();
      if (lower.startsWith('org-')) {
        tags.add(lower.slice(4));
      }
    }
    for (const org of organizations) {
      if (
        followedOrgIdsSet.has(org.id) ||
        followedOrgIdsSet.has(`org-${org.short_tag.toLowerCase()}`)
      ) {
        if (org.short_tag) tags.add(org.short_tag.trim().toLowerCase());
        if (org.full_name) names.add(org.full_name.trim().toLowerCase());
      }
    }
    return { followedTagsSet: tags, followedNamesSet: names };
  }, [followedOrgIdsSet, organizations]);

  function isMatchFavorite(match: EsportsMatchSummary): boolean {
    if (favoriteMatchIdsSet.has(match.id)) return true;
    const homeOrg = match.home_roster?.organization;
    const awayOrg = match.away_roster?.organization;
    const homeId = homeOrg?.id;
    const awayId = awayOrg?.id;
    const homeTag = homeOrg?.short_tag?.trim().toLowerCase();
    const awayTag = awayOrg?.short_tag?.trim().toLowerCase();
    const homeName = homeOrg?.full_name?.trim().toLowerCase();
    const awayName = awayOrg?.full_name?.trim().toLowerCase();

    if (homeId && followedOrgIdsSet.has(homeId)) return true;
    if (awayId && followedOrgIdsSet.has(awayId)) return true;
    if (homeTag && (followedOrgIdsSet.has(`org-${homeTag}`) || followedTagsSet.has(homeTag))) {
      return true;
    }
    if (awayTag && (followedOrgIdsSet.has(`org-${awayTag}`) || followedTagsSet.has(awayTag))) {
      return true;
    }
    if (homeName && followedNamesSet.has(homeName)) return true;
    if (awayName && followedNamesSet.has(awayName)) return true;
    return false;
  }

  const favoriteMatches = useMemo(
    () => matches.filter((m) => isMatchFavorite(m)),
    [matches, favoriteMatchIdsSet, followedOrgIdsSet, followedTagsSet, followedNamesSet],
  );

  // Sync followed teams to native Android Home Screen Widget (`widget_favorites.json`)
  useEffect(() => {
    syncAndroidWidgetFavoriteTeams(
      Array.from(followedTagsSet),
      Array.from(followedNamesSet),
    );
  }, [followedTagsSet, followedNamesSet]);

  // Automatically schedule real local notifications (15m before & kickoff) for upcoming favorite/followed matches
  useEffect(() => {
    const candidates = (favoriteMatches.length > 0 ? favoriteMatches : matches)
      .filter((m) => m.match_status === 'scheduled' && m.scheduled_start_timestamp)
      .slice(0, 8)
      .map((m) => ({
        id: m.id,
        homeName: m.home_roster?.organization?.full_name ?? 'Equipo A',
        awayName: m.away_roster?.organization?.full_name ?? 'Equipo B',
        gameName: m.game?.full_name ?? 'Esports',
        tournamentName: m.tournament?.tournament_name ?? 'Torneo Oficial',
        startIso: m.scheduled_start_timestamp,
      }));

    if (candidates.length === 0) return;
    syncScheduledMatchNotifications(candidates, {
      preMatch15m: onboardingState.notificationPrefs.preMatch15m,
      matchStart: onboardingState.notificationPrefs.matchStartAndMaps,
    }).catch(() => {});
  }, [
    favoriteMatches,
    matches,
    onboardingState.notificationPrefs.preMatch15m,
    onboardingState.notificationPrefs.matchStartAndMaps,
  ]);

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
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      {/* Sticky OLED Broadcast Top Header (Apple Sports / FotMob + Barlow Condensed) */}
      <View style={[styles.stickyHeader, { backgroundColor: theme.background }]}>
        <View style={[styles.topNavRow, { borderBottomColor: theme.separator }]}>
          <View style={styles.topViewSwitch}>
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
                    styles.primaryUnderlineTab,
                    { borderBottomColor: active ? theme.text : 'transparent' },
                  ]}>
                  <Text
                    style={[
                      styles.primaryTabText,
                      { color: active ? theme.text : theme.textMuted },
                    ]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {subTab === 'matches' ? (
            <View style={styles.inlineDayStrip}>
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
                    style={styles.inlineDayBtn}>
                    {active && day.key === 'today' ? <LiveDot /> : null}
                    <Text
                      style={[
                        styles.inlineDayText,
                        { color: active ? theme.text : theme.textMuted },
                      ]}>
                      {day.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>

        {/* Game Filter Underline Bar (Zero Pill Soup!) */}
        {subTab === 'matches' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[styles.gameUnderlineBar, { borderBottomColor: theme.separator }]}
            contentContainerStyle={styles.gameUnderlineContent}>
            <Pressable
              onPress={() => setSelectedGameId(undefined)}
              style={[
                styles.gameUnderlineItem,
                { borderBottomColor: !selectedGameId ? theme.text : 'transparent' },
              ]}>
              <Text
                style={[
                  styles.gameUnderlineText,
                  { color: !selectedGameId ? theme.text : theme.textSecondary },
                ]}>
                {t('common.all')}
              </Text>
            </Pressable>
            {sortedGames.map((game) => {
              const selected = selectedGameId === game.id;
              return (
                <Pressable
                  key={game.id}
                  onPress={() => setSelectedGameId(game.id)}
                  style={[
                    styles.gameUnderlineItem,
                    { borderBottomColor: selected ? theme.text : 'transparent' },
                  ]}>
                  <Text
                    style={[
                      styles.gameUnderlineText,
                      { color: selected ? theme.text : theme.textSecondary },
                    ]}>
                    {game.full_name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.text}
          />
        }>
        {subTab === 'matches' ? (
          matchesQuery.isLoading ? (
            <View style={{ padding: Spacing.three }}>
              <MatchListSkeleton rows={5} />
            </View>
          ) : matchesQuery.error ? (
            <View style={{ padding: Spacing.three }}>
              <AthetiksCard>
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  {t('matches.noConnectionTitle')}
                </Text>
                <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                  {t('matches.noConnectionBody')}
                </Text>
              </AthetiksCard>
            </View>
          ) : (
            <View>
              {/* Compact Full-Bleed Favoritos Strip (Option 1 OLED Pattern) */}
              {!selectedGameId ? (
                <View>
                  <Pressable
                    onPress={() => favoriteMatches.length === 0 && setSubTab('explore')}
                    style={[
                      styles.favStrip,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderBottomColor: theme.separator,
                      },
                    ]}>
                    <View style={styles.favStripLeft}>
                      <AppIcon
                        name={{ ios: 'star.fill', android: 'star', web: 'star' }}
                        size={14}
                        color={theme.live}
                      />
                      <Text style={[styles.favStripLabel, { color: theme.textSecondary }]}>
                        {t('matches.favoritesSection')}
                      </Text>
                      <Text
                        style={[styles.favStripSummary, { color: theme.text }]}
                        numberOfLines={1}>
                        {favoriteMatches.length > 0
                          ? `${favoriteMatches.length}`
                          : t('matches.pickFavoritesCta')}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                      <Pressable
                        onPress={() => setWidgetsHubOpen(true)}
                        hitSlop={8}
                        accessibilityLabel="Widgets y Notificaciones">
                        <AppIcon
                          name={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }}
                          size={16}
                          color={theme.textSecondary}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => setSubTab('explore')}
                        hitSlop={8}
                        style={styles.favStripAction}>
                        <Text style={[styles.favStripActionText, { color: theme.textSecondary }]}>
                          {t('profile.editGames')}
                        </Text>
                        <AppIcon
                          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                          size={14}
                          color={theme.textMuted}
                        />
                      </Pressable>
                    </View>
                  </Pressable>

                  {favoriteMatches.length > 0 ? (
                    <View>
                      {favoriteMatches.map((match) => (
                        <BroadcastMatchRow
                          key={`fav-${match.id}`}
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
                      ))}
                    </View>
                  ) : followedOrgIdsSet.size > 0 ? (
                    <View
                      style={{
                        paddingHorizontal: Spacing.three,
                        paddingVertical: 14,
                        borderBottomWidth: 1,
                        borderBottomColor: theme.separator,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                          Tus equipos favoritos no tienen match este día
                        </Text>
                        <Text style={{ fontSize: 12, color: theme.textMuted }}>
                          Sigues {followedOrgIdsSet.size}{' '}
                          {followedOrgIdsSet.size === 1 ? 'equipo' : 'equipos'}. Revisa mañana o explora los partidos de hoy abajo.
                        </Text>
                      </View>
                      {selectedDay !== 'tomorrow' ? (
                        <Pressable
                          onPress={() => {
                            setSelectedDay('tomorrow');
                            Haptics.selectionAsync().catch(() => {});
                          }}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: Radius.sm,
                            backgroundColor: theme.backgroundCard,
                            borderWidth: 1,
                            borderColor: theme.border,
                          }}>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: theme.text }}>
                            Ver mañana
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  {accessToken && widgetSnapshotQuery.data?.snapshot ? (
                    <View style={{ padding: Spacing.three }}>
                      <HomeWidgetPreview snapshot={widgetSnapshotQuery.data.snapshot} />
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Edge-to-Edge Game Groups (Zero Bordered Card Soup) */}
              {groupedByGame.length === 0 ? (
                <View style={{ padding: Spacing.three }}>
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
                </View>
              ) : (
                groupedByGame.map((group) => {
                  const isCollapsed = Boolean(collapsedGames[group.slug]);
                  const gameAccent = getGameAccentColor(group.slug);
                  return (
                    <View key={group.slug} style={styles.gameSection}>
                      <Pressable
                        onPress={() => toggleGroupCollapse(group.slug)}
                        style={[
                          styles.gameSectionHeader,
                          { borderBottomColor: theme.separator },
                        ]}>
                        <View style={styles.gameSectionLeft}>
                          <View
                            style={[styles.gameAccentTick, { backgroundColor: gameAccent }]}
                          />
                          <Text style={[styles.gameSectionTitle, { color: theme.text }]}>
                            {group.name}
                          </Text>
                          <Text style={[styles.gameSectionCount, { color: theme.textMuted }]}>
                            {group.matches.length}
                          </Text>
                          {group.hasLive ? (
                            <View style={styles.sectionLiveInline}>
                              <LiveDot />
                              <Text style={[styles.sectionLiveText, { color: theme.live }]}>
                                {t('common.live')}
                              </Text>
                            </View>
                          ) : null}
                        </View>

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

                      {!isCollapsed
                        ? group.matches.map((match) => (
                            <BroadcastMatchRow
                              key={match.id}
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
                          ))
                        : null}
                    </View>
                  );
                })
              )}

              <Text style={[styles.attribution, { color: theme.textMuted }]}>
                {t('matches.attribution')}
              </Text>
            </View>
          )
        ) : (
          /* EQUIPOS (Clean Edge-to-Edge Teams & Pro Players Directory) */
          <View style={styles.directoryContainer}>
            <View style={styles.directoryControls}>
              <View style={[styles.searchBox, { backgroundColor: theme.backgroundCard }]}>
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
                style={[styles.registerBar, { backgroundColor: theme.backgroundCard }]}>
                <AppIcon
                  name={{ ios: 'plus', android: 'add', web: 'add' }}
                  size={18}
                  color={theme.accent}
                />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={[styles.rowPrimary, { color: theme.text }]}>
                    {t('matches.missingTeamTitle')}
                  </Text>
                  <Text style={[styles.rowSecondary, { color: theme.textSecondary }]}>
                    {t('matches.missingTeamSubtitle')}
                  </Text>
                </View>
                <AppIcon
                  name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                  size={16}
                  color={theme.textMuted}
                />
              </Pressable>
            </View>

            {orgsQuery.isLoading || playersQuery.isLoading ? (
              <View style={{ padding: Spacing.three }}>
                <MatchListSkeleton rows={4} />
              </View>
            ) : (
              <>
                <View
                  style={[
                    styles.directorySectionHeader,
                    { borderBottomColor: theme.separator },
                  ]}>
                  <Text style={[styles.directorySectionTitle, { color: theme.textSecondary }]}>
                    {t('matches.organizations')} · {organizations.length}
                  </Text>
                </View>

                {organizations.length === 0 ? (
                  <View style={{ padding: Spacing.three }}>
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
                  </View>
                ) : (
                  <View>
                    {organizations.map((org) => {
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
                        <View
                          key={org.id}
                          style={[
                            styles.directoryRowBlock,
                            { borderBottomColor: theme.separator },
                          ]}>
                          <View style={styles.rowBetween}>
                            <TeamCrest
                              tag={org.short_tag}
                              logoUrl={org.logo_image_address}
                              size={36}
                            />
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text style={[styles.rowPrimary, { color: theme.text }]}>
                                {org.full_name}
                              </Text>
                              <Text style={[styles.rowSecondary, { color: theme.textSecondary }]}>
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
                                styles.followBtn,
                                {
                                  backgroundColor: isFollowingOrg
                                    ? theme.backgroundElevated
                                    : theme.text,
                                },
                              ]}>
                              <Text
                                style={[
                                  styles.followBtnText,
                                  { color: isFollowingOrg ? theme.text : '#000000' },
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
                                      ? theme.text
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
                                      ? theme.text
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
                      );
                    })}
                  </View>
                )}

                <View
                  style={[
                    styles.directorySectionHeader,
                    { borderBottomColor: theme.separator, marginTop: 12 },
                  ]}>
                  <Text style={[styles.directorySectionTitle, { color: theme.textSecondary }]}>
                    {t('matches.proPlayers')} · {players.length}
                  </Text>
                </View>

                <View>
                  {players.map((player) => {
                    const existingFollow = followMap.get(`player:${player.id}`);
                    const gameAccent = getGameAccentColor(player.current_roster?.game?.slug);
                    return (
                      <View
                        key={player.id}
                        style={[
                          styles.directoryRowBlock,
                          styles.rowBetween,
                          { borderBottomColor: theme.separator },
                        ]}>
                        <PlayerAvatar
                          handle={player.in_game_handle}
                          photoUrl={player.photo_image_address}
                          size={38}
                          accentColor={gameAccent}
                        />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.rowPrimary, { color: theme.text }]}>
                            {player.in_game_handle}
                            {player.current_roster?.organization
                              ? `  ${player.current_roster.organization.short_tag}`
                              : ''}
                          </Text>
                          <Text style={[styles.rowSecondary, { color: theme.textSecondary }]}>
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
                            styles.followBtn,
                            {
                              backgroundColor: existingFollow
                                ? theme.backgroundElevated
                                : theme.text,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.followBtnText,
                              { color: existingFollow ? theme.text : '#000000' },
                            ]}>
                            {existingFollow ? t('matches.following') : t('matches.follow')}
                          </Text>
                        </Pressable>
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

      {/* Widgets & Notifications Hub Modal */}
      <WidgetsAndNotificationsModal
        visible={widgetsHubOpen}
        onClose={() => setWidgetsHubOpen(false)}
      />
    </SafeAreaView>
  );
}

/**
 * Apple Sports / FotMob + Barlow Condensed edge-to-edge match row.
 * Zero nested bordered cards — crisp hairline dividers and tabular athletic scores.
 */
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
  const showScores = isLive || isCompleted;
  const brLobby = match.battle_royale_lobby;

  // Battle Royale Multi-Team Lobby Row (Top 5 + Game Counter — NO "A vs B"!)
  if (brLobby) {
    const topFive = brLobby.top_standings.slice(0, 5);
    const gameCounterLabel = isLive
      ? `Partida ${brLobby.current_game_number}/${brLobby.total_games_count}`
      : isCompleted
        ? `${brLobby.total_games_count}/${brLobby.total_games_count} Partidas`
        : `${brLobby.total_games_count} Partidas`;

    return (
      <View
        style={[
          styles.matchRowOuter,
          {
            borderBottomColor: theme.separator,
            backgroundColor: isLive ? theme.backgroundElement : theme.background,
          },
        ]}>
        {/* Tournament + Game Progress + Live / Time + Star */}
        <View style={styles.matchMetaLine}>
          <Pressable
            onPress={onOpenTournament}
            hitSlop={6}
            style={({ pressed }) => [styles.tournamentLinkBtn, pressed && { opacity: 0.65 }]}>
            <Text
              style={[styles.tournamentLinkText, { color: theme.textSecondary }]}
              numberOfLines={1}>
              {match.tournament?.tournament_name ?? `${match.game?.full_name ?? 'Battle Royale'}`}
            </Text>
            <AppIcon
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={12}
              color={theme.textMuted}
            />
          </Pressable>

          <View style={styles.brMetaRight}>
            <Text style={[styles.brGameCounter, { color: theme.text }]}>
              {gameCounterLabel} · {brLobby.format_label}
            </Text>
            {isLive ? (
              <View style={styles.liveRow}>
                <LiveDot />
                <Text style={[styles.liveRailText, { color: theme.live }]}>
                  {t('common.live')}
                </Text>
              </View>
            ) : isCompleted ? (
              <Text style={[styles.finalRailText, { color: theme.textSecondary }]}>
                {t('common.finished')}
              </Text>
            ) : (
              <Text style={[styles.brTimeText, { color: theme.text }]}>
                {formatShortTime(match.scheduled_start_timestamp, t('common.soon'))}
              </Text>
            )}
            <Pressable onPress={onToggleStar} hitSlop={10} style={styles.starBtn}>
              <AppIcon
                name={{
                  ios: isFavorite ? 'star.fill' : 'star',
                  android: isFavorite ? 'star' : 'star_border',
                  web: isFavorite ? 'star' : 'star_border',
                }}
                size={15}
                color={isFavorite ? theme.accent : theme.textMuted}
              />
            </Pressable>
          </View>
        </View>

        {/* Top 5 Live / Final Leaderboard */}
        <Pressable
          onPress={onOpenMatch}
          style={({ pressed }) => [styles.brLeaderboardWrap, pressed && { opacity: 0.72 }]}>
          <View style={styles.brTableHeader}>
            <Text style={[styles.brHeaderCol, { color: theme.textMuted }]}>
              TOP 5 · {brLobby.map_or_stage_label}
            </Text>
            <Text style={[styles.brHeaderCol, { color: theme.textMuted }]}>
              {showScores ? 'VR · PTS' : 'LOBBY'}
            </Text>
          </View>

          {topFive.map((entry) => {
            const rankColor =
              entry.rank === 1
                ? theme.accent
                : entry.rank <= 3
                  ? theme.text
                  : theme.textMuted;
            return (
              <View key={`${match.id}-br-${entry.rank}`} style={styles.brRankRow}>
                <Text style={[styles.brRankNum, { color: rankColor }]}>{entry.rank}</Text>
                <TeamCrest tag={entry.org_tag} size={20} />
                <Text
                  style={[
                    styles.brTeamName,
                    {
                      color: entry.rank === 1 ? theme.text : theme.textSecondary,
                      fontWeight: entry.rank <= 2 ? '600' : '500',
                    },
                  ]}
                  numberOfLines={1}>
                  {entry.team_or_duo_name}
                </Text>
                <View style={styles.brScoreCol}>
                  {showScores && entry.wins > 0 ? (
                    <Text style={[styles.brWinsTag, { color: theme.textMuted }]}>
                      {entry.wins}W
                    </Text>
                  ) : null}
                  <Text
                    style={[
                      styles.brPointsVal,
                      { color: entry.rank === 1 ? theme.text : theme.textSecondary },
                    ]}>
                    {showScores ? `${entry.points}` : '—'}
                  </Text>
                </View>
              </View>
            );
          })}
        </Pressable>
      </View>
    );
  }

  const homeOrg = match.home_roster?.organization;
  const awayOrg = match.away_roster?.organization;
  const homeLeads = showScores && match.home_roster_score > match.away_roster_score;
  const awayLeads = showScores && match.away_roster_score > match.home_roster_score;

  return (
    <View
      style={[
        styles.matchRowOuter,
        {
          borderBottomColor: theme.separator,
          backgroundColor: isLive ? theme.backgroundElement : theme.background,
        },
      ]}>
      {/* Quiet Tournament Sub-header */}
      <View style={styles.matchMetaLine}>
        <Pressable
          onPress={onOpenTournament}
          hitSlop={6}
          style={({ pressed }) => [styles.tournamentLinkBtn, pressed && { opacity: 0.65 }]}>
          <Text
            style={[styles.tournamentLinkText, { color: theme.textSecondary }]}
            numberOfLines={1}>
            {match.tournament?.tournament_name ?? `${match.game?.full_name ?? 'Esports'} League`}
          </Text>
          <AppIcon
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={12}
            color={theme.textMuted}
          />
        </Pressable>

        <Text style={[styles.boMeta, { color: theme.textMuted }]}>
          BO{match.best_of_maps_count}
        </Text>
      </View>

      {/* Main Match Row: Stacked 2-Team Scoreboard | Vertical Hairline | Status Rail */}
      <Pressable
        onPress={onOpenMatch}
        style={({ pressed }) => [styles.matchMainRow, pressed && { opacity: 0.72 }]}>
        <View style={styles.teamsColumn}>
          <View style={styles.teamLine}>
            <View style={styles.teamIdentity}>
              <TeamCrest
                tag={homeOrg?.short_tag ?? 'HOM'}
                logoUrl={homeOrg?.logo_image_address}
                size={24}
              />
              <Text
                style={[
                  styles.teamName,
                  {
                    color: awayLeads ? theme.textSecondary : theme.text,
                    fontWeight: homeLeads || !showScores ? '600' : '500',
                  },
                ]}
                numberOfLines={1}>
                {homeOrg?.full_name ?? 'Home'}
              </Text>
            </View>
            {showScores ? (
              <Text
                style={[
                  styles.teamScore,
                  { color: awayLeads ? theme.textMuted : theme.text },
                ]}>
                {match.home_roster_score}
              </Text>
            ) : null}
          </View>

          <View style={styles.teamLine}>
            <View style={styles.teamIdentity}>
              <TeamCrest
                tag={awayOrg?.short_tag ?? 'AWY'}
                logoUrl={awayOrg?.logo_image_address}
                size={24}
              />
              <Text
                style={[
                  styles.teamName,
                  {
                    color: homeLeads ? theme.textSecondary : theme.text,
                    fontWeight: awayLeads || !showScores ? '600' : '500',
                  },
                ]}
                numberOfLines={1}>
                {awayOrg?.full_name ?? 'Away'}
              </Text>
            </View>
            {showScores ? (
              <Text
                style={[
                  styles.teamScore,
                  { color: homeLeads ? theme.textMuted : theme.text },
                ]}>
                {match.away_roster_score}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Right Status Rail (Option 1 vertical hairline separator) */}
        <View style={[styles.statusRail, { borderLeftColor: theme.separator }]}>
          <View style={styles.statusRailContent}>
            {isLive ? (
              <View style={styles.liveRow}>
                <LiveDot />
                <Text style={[styles.liveRailText, { color: theme.live }]}>
                  {t('common.live')}
                </Text>
              </View>
            ) : isCompleted ? (
              <Text style={[styles.finalRailText, { color: theme.textSecondary }]}>
                {t('common.finished')}
              </Text>
            ) : (
              <Text style={[styles.timeRailText, { color: theme.text }]}>
                {formatShortTime(match.scheduled_start_timestamp, t('common.soon'))}
              </Text>
            )}
          </View>

          <Pressable onPress={onToggleStar} hitSlop={10} style={styles.starBtn}>
            <AppIcon
              name={{
                ios: isFavorite ? 'star.fill' : 'star',
                android: isFavorite ? 'star' : 'star_border',
                web: isFavorite ? 'star' : 'star_border',
              }}
              size={16}
              color={isFavorite ? theme.accent : theme.textMuted}
            />
          </Pressable>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  stickyHeader: { zIndex: 10 },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    borderBottomWidth: 1,
  },
  topViewSwitch: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 20,
  },
  primaryUnderlineTab: {
    paddingBottom: 10,
    borderBottomWidth: 2,
    marginBottom: -1,
  },
  primaryTabText: {
    fontFamily: DisplayFont.bold,
    fontSize: 28,
    lineHeight: 30,
    letterSpacing: -0.2,
    textTransform: 'uppercase',
  },
  inlineDayStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 12,
  },
  inlineDayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  inlineDayText: {
    fontSize: 12,
    fontWeight: '700',
  },

  gameUnderlineBar: {
    borderBottomWidth: 1,
  },
  gameUnderlineContent: {
    paddingHorizontal: Spacing.three,
    gap: 20,
  },
  gameUnderlineItem: {
    paddingVertical: 11,
    borderBottomWidth: 2,
    marginBottom: -1,
  },
  gameUnderlineText: {
    fontSize: 13,
    fontWeight: '600',
  },

  scrollContent: {
    paddingBottom: 112,
  },

  favStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  favStripLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  favStripLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  favStripSummary: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  favStripAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  favStripActionText: {
    fontSize: 12,
    fontWeight: '600',
  },

  gameSection: {
    marginTop: 8,
  },
  gameSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: 14,
    paddingBottom: 9,
    borderBottomWidth: 1,
  },
  gameSectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  gameAccentTick: {
    width: 3,
    height: 14,
    borderRadius: 2,
  },
  gameSectionTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 16,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  gameSectionCount: {
    fontFamily: DisplayFont.medium,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  sectionLiveInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginLeft: 4,
  },
  sectionLiveText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },

  matchRowOuter: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  matchMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tournamentLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flex: 1,
  },
  tournamentLinkText: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  boMeta: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },

  matchMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  teamsColumn: {
    flex: 1,
    gap: 8,
  },
  teamLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  teamIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  teamName: {
    fontSize: 15,
    flexShrink: 1,
  },
  teamScore: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    lineHeight: 24,
    minWidth: 22,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },

  statusRail: {
    width: 82,
    paddingLeft: 12,
    borderLeftWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  statusRailContent: {
    flex: 1,
    alignItems: 'flex-end',
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  liveRailText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  finalRailText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  timeRailText: {
    fontFamily: DisplayFont.bold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  starBtn: {
    padding: 2,
  },

  brMetaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brGameCounter: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  brTimeText: {
    fontFamily: DisplayFont.bold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  brLeaderboardWrap: {
    gap: 6,
    paddingTop: 2,
  },
  brTableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  brHeaderCol: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  brRankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 2,
  },
  brRankNum: {
    fontFamily: DisplayFont.bold,
    fontSize: 16,
    width: 16,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  brTeamName: {
    flex: 1,
    fontSize: 14,
  },
  brScoreCol: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  brWinsTag: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  brPointsVal: {
    fontFamily: DisplayFont.bold,
    fontSize: 18,
    minWidth: 34,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },

  directoryContainer: {
    paddingTop: Spacing.three,
  },
  directoryControls: {
    paddingHorizontal: Spacing.three,
    gap: 10,
    marginBottom: 14,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radius.md,
  },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  registerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: Radius.md,
  },
  directorySectionHeader: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  directorySectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  directoryRowBlock: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowPrimary: { fontSize: 15, fontWeight: '600' },
  rowSecondary: { fontSize: 12 },
  followBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.sm,
  },
  followBtnText: { fontSize: 12, fontWeight: '700' },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingLeft: 48,
  },
  iconAction: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  prefLabel: { fontSize: 12, fontWeight: '600' },

  emptyTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  bodyMuted: { fontSize: 13, lineHeight: 19, marginBottom: 12 },
  attribution: {
    fontSize: 11,
    textAlign: 'center',
    paddingVertical: 20,
  },
});
