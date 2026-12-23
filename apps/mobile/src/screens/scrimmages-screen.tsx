import type { MatchOutcome, ScrimmageMatchCategory } from '@gaminghub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { ScrimsDashboardSkeleton } from '@/components/athetiks/editorial-skeleton';
import {
  ActionPill,
  AthetiksCard,
  GameBadge,
  MetricTile,
  SectionHeader,
  UnderlineTabs,
} from '@/components/athetiks/ui-primitives';
import { LinkedAccountsCard } from '@/components/scrims/linked-accounts-card';
import { ScrimRoomModal } from '@/components/scrims/scrim-room-modal';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { useOnboarding } from '@/providers/onboarding-provider';
import {
  gamingHubApi,
  type LftListing,
  type ScrimHubChallenge,
  type VetoMode,
} from '@/services/api';

type ScrimsMainTab = 'scrims' | 'lft' | 'stats';

function countryCodeToFlag(code?: string | null): string {
  if (!code || code.length !== 2) return '🌎';
  const upper = code.toUpperCase();
  return String.fromCodePoint(...[...upper].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function ScrimmagesScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { accessToken, user } = useAuth();
  const {
    state: onboardingState,
    updateMyTeam,
    blockUser,
    markItemReported,
  } = useOnboarding();

  const [mainTab, setMainTab] = useState<ScrimsMainTab>('scrims');
  const [selectedGameSlug, setSelectedGameSlug] = useState<string | undefined>(undefined);
  const [lftKindFilter, setLftKindFilter] = useState<'all' | 'lft' | 'lfp'>('all');

  const [activeRoomChallenge, setActiveRoomChallenge] = useState<ScrimHubChallenge | null>(null);
  const [postScrimOpen, setPostScrimOpen] = useState(false);
  const [postLftOpen, setPostLftOpen] = useState(false);
  const [myTeamOpen, setMyTeamOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [copiedDiscordId, setCopiedDiscordId] = useState<string | null>(null);

  // My Team editor state
  const [editTeamName, setEditTeamName] = useState(onboardingState.myTeam?.teamName ?? 'Tu Equipo');
  const [editTeamTag, setEditTeamTag] = useState(onboardingState.myTeam?.teamTag ?? 'GHUB');
  const [newMemberHandle, setNewMemberHandle] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Flex');

  // Post Scrim form
  const [scrimGameSlug, setScrimGameSlug] = useState('valorant');
  const [scrimTeamName, setScrimTeamName] = useState('');
  const [scrimRegion, setScrimRegion] = useState('LATAM North');
  const [scrimRank, setScrimRank] = useState('Ascendant+');
  const [scrimBo, setScrimBo] = useState<1 | 3 | 5>(3);
  const [scrimVetoMode, setScrimVetoMode] = useState<VetoMode>('official');
  const [scrimTime, setScrimTime] = useState('Hoy · 21:30');
  const [scrimNotes, setScrimNotes] = useState('');

  // Post LFT/LFP form
  const [lftKind, setLftKind] = useState<'lft' | 'lfp'>('lft');
  const [lftGameSlug, setLftGameSlug] = useState('valorant');
  const [lftTitle, setLftTitle] = useState('');
  const [lftRole, setLftRole] = useState('Duelist / Entry');
  const [lftRank, setLftRank] = useState('Diamond 3');
  const [lftRegion, setLftRegion] = useState('LATAM North');
  const [lftAvailability, setLftAvailability] = useState('Noches 20:00–23:00');
  const [lftDiscord, setLftDiscord] = useState('');
  const [lftBio, setLftBio] = useState('');

  // Manual Scrimmage telemetry log form
  const [formGameId, setFormGameId] = useState('');
  const [category] = useState<ScrimmageMatchCategory>('team_scrimmage');
  const [opponentName, setOpponentName] = useState('');
  const [mapName, setMapName] = useState('');
  const [playedRole, setPlayedRole] = useState('');
  const [roundsWon, setRoundsWon] = useState('13');
  const [roundsLost, setRoundsLost] = useState('9');
  const [kills, setKills] = useState('21');
  const [deaths, setDeaths] = useState('14');
  const [assists, setAssists] = useState('6');
  const [notes, setNotes] = useState('');

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
  });

  const challengesQuery = useQuery({
    queryKey: ['scrim-hub-challenges', selectedGameSlug],
    queryFn: () => gamingHubApi.getScrimChallenges({ gameSlug: selectedGameSlug }),
    enabled: mainTab === 'scrims',
  });

  const lftQuery = useQuery({
    queryKey: ['scrim-hub-lft', selectedGameSlug, lftKindFilter],
    queryFn: () =>
      gamingHubApi.getLftListings({ gameSlug: selectedGameSlug, kind: lftKindFilter }),
    enabled: mainTab === 'lft',
  });

  const selectedGameObj = useMemo(
    () => (gamesQuery.data?.games ?? []).find((g) => g.slug === selectedGameSlug),
    [gamesQuery.data?.games, selectedGameSlug],
  );

  const statsQuery = useQuery({
    queryKey: ['scrimmage-stats', user?.id, selectedGameObj?.id],
    queryFn: () => gamingHubApi.getScrimmageStatsSummary(accessToken!, selectedGameObj?.id),
    enabled: Boolean(accessToken) && mainTab === 'stats',
  });

  const scrimmagesQuery = useQuery({
    queryKey: ['scrimmages', user?.id, selectedGameObj?.id],
    queryFn: () => gamingHubApi.getScrimmages(accessToken!, selectedGameObj?.id),
    enabled: Boolean(accessToken) && mainTab === 'stats',
  });

  const favSlugs = onboardingState.favoriteGameSlugs;
  const sortedGames = useMemo(() => {
    const raw = gamesQuery.data?.games ?? [];
    const featured = raw.filter((g) => g.is_featured !== false);
    const list = featured.length > 0 ? featured : raw;
    return [...list].sort((a, b) => {
      const ia = favSlugs.indexOf(a.slug);
      const ib = favSlugs.indexOf(b.slug);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return (a.popularity_rank ?? 99) - (b.popularity_rank ?? 99);
    });
  }, [gamesQuery.data?.games, favSlugs]);

  const captainHandle =
    onboardingState.profileDraft.nickname || user?.email?.split('@')[0] || 'Capitan';

  const myTeam = onboardingState.myTeam ?? {
    teamName: 'Tu Equipo',
    teamTag: 'GHUB',
    gameSlug: 'valorant',
    members: [],
  };

  const createChallengeMutation = useMutation({
    mutationFn: () => {
      const game = sortedGames.find((g) => g.slug === scrimGameSlug) ?? sortedGames[0];
      return gamingHubApi.createScrimChallenge({
        game_slug: game?.slug ?? 'valorant',
        game_name: game?.full_name ?? 'Valorant',
        region: scrimRegion.trim() || 'LATAM',
        rank_requirement: scrimRank.trim() || 'Competitive',
        best_of: scrimBo,
        veto_mode: scrimVetoMode,
        scheduled_time_label: scrimTime.trim() || 'Hoy · 21:00',
        host_team_name: scrimTeamName.trim() || myTeam.teamName || `${captainHandle} Squad`,
        host_captain_handle: captainHandle,
        notes: scrimNotes.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scrim-hub-challenges'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPostScrimOpen(false);
      setScrimTeamName('');
      setScrimNotes('');
    },
    onError: (err) => showArenaAlert('Error', err instanceof Error ? err.message : 'Error'),
  });

  const acceptChallengeMutation = useMutation({
    mutationFn: (challengeId: string) =>
      gamingHubApi.acceptScrimChallenge(challengeId, {
        guest_team_name: myTeam.teamName || `${captainHandle} Squad`,
        guest_captain_handle: captainHandle,
        roster_members: myTeam.members,
      }),
    onSuccess: ({ challenge }) => {
      queryClient.invalidateQueries({ queryKey: ['scrim-hub-challenges'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setActiveRoomChallenge(challenge);
    },
    onError: (err) => showArenaAlert('Error', err instanceof Error ? err.message : 'Error'),
  });

  const createLftMutation = useMutation({
    mutationFn: () => {
      const game = sortedGames.find((g) => g.slug === lftGameSlug) ?? sortedGames[0];
      return gamingHubApi.createLftListing({
        kind: lftKind,
        game_slug: game?.slug ?? 'valorant',
        game_name: game?.full_name ?? 'Valorant',
        title:
          lftTitle.trim() ||
          (lftKind === 'lft' ? `${lftRole} buscando equipo serio` : `Equipo busca ${lftRole}`),
        author_handle: captainHandle,
        role_needed_or_played: lftRole.trim() || 'Flex',
        rank_label: lftRank.trim() || 'Ranked',
        region: lftRegion.trim() || 'LATAM',
        availability: lftAvailability.trim() || 'Noches',
        linked_platforms: (onboardingState.linkedAccounts ?? []).map((a) => a.platform),
        discord_handle: lftDiscord.trim() || `@${captainHandle.toLowerCase()}`,
        bio: lftBio.trim() || 'Disponible para scrims y torneos competitivos.',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scrim-hub-lft'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPostLftOpen(false);
      setLftTitle('');
      setLftBio('');
    },
    onError: (err) => showArenaAlert('Error', err instanceof Error ? err.message : 'Error'),
  });

  const activeFormGame = useMemo(
    () => sortedGames.find((g) => g.id === formGameId) ?? sortedGames[0],
    [sortedGames, formGameId],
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
            player_display_name: captainHandle,
            played_role: playedRole.trim() || activeFormGame.available_roles[0] || 'Flex',
            eliminations_count: Number(kills) || 0,
            deaths_count: Number(deaths) || 0,
            assists_count: Number(assists) || 0,
            average_damage_per_round: null,
            headshot_percentage: null,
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
    onError: (err) => showArenaAlert('Error', err instanceof Error ? err.message : 'Error'),
  });

  const blockedSet = useMemo(
    () => new Set((onboardingState.blockedUsers ?? []).map((u) => u.toLowerCase())),
    [onboardingState.blockedUsers],
  );
  const reportedSet = useMemo(
    () => new Set(onboardingState.reportedItemIds ?? []),
    [onboardingState.reportedItemIds],
  );

  const allChallenges = challengesQuery.data?.challenges ?? [];
  const scheduledChallenges = useMemo(
    () => allChallenges.filter((c) => c.status !== 'open'),
    [allChallenges],
  );
  const openChallenges = useMemo(
    () =>
      allChallenges.filter(
        (c) =>
          c.status === 'open' &&
          !reportedSet.has(c.id) &&
          !blockedSet.has(c.host_team_name.trim().toLowerCase()) &&
          !blockedSet.has(c.host_captain_handle.trim().toLowerCase()),
      ),
    [allChallenges, reportedSet, blockedSet],
  );

  const lftListings = useMemo(
    () =>
      (lftQuery.data?.listings ?? []).filter(
        (l) =>
          !reportedSet.has(l.id) &&
          !blockedSet.has(l.author_handle.trim().toLowerCase()),
      ),
    [lftQuery.data?.listings, reportedSet, blockedSet],
  );

  function promptModerateUgc(itemId: string, authorName: string, label: string) {
    showArenaAlert(
      'Seguridad y moderación',
      `${label} · Tolerancia cero con contenido ofensivo o spam (revisión en <24h).`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: 'Reportar contenido',
          onPress: async () => {
            await markItemReported(itemId);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          },
        },
        {
          text: `Bloquear a ${authorName}`,
          style: 'destructive',
          onPress: async () => {
            await blockUser(authorName);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          },
        },
      ],
    );
  }
  const stats = statsQuery.data?.summary;
  const scrimmages = scrimmagesQuery.data?.scrimmages ?? [];

  async function handleCopyDiscord(listing: LftListing) {
    await Clipboard.setStringAsync(listing.discord_handle);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopiedDiscordId(listing.id);
    setTimeout(() => setCopiedDiscordId(null), 1800);
  }

  const isRefreshing =
    challengesQuery.isRefetching || lftQuery.isRefetching || statsQuery.isRefetching;

  function handleRefresh() {
    challengesQuery.refetch();
    lftQuery.refetch();
    if (accessToken) {
      statsQuery.refetch();
      scrimmagesQuery.refetch();
    }
  }

  const rightAction =
    mainTab === 'scrims' ? (
      <Pressable
        onPress={() => setPostScrimOpen(true)}
        style={[styles.headerCtaBtn, { backgroundColor: theme.accent }]}>
        <AppIcon
          name={{ ios: 'plus', android: 'add', web: 'add' }}
          size={14}
          color={theme.accentContrast}
        />
        <Text style={[styles.headerCtaText, { color: theme.accentContrast }]}>
          {t('scrims.postScrim')}
        </Text>
      </Pressable>
    ) : mainTab === 'lft' ? (
      <Pressable
        onPress={() => setPostLftOpen(true)}
        style={[styles.headerCtaBtn, { backgroundColor: theme.accent }]}>
        <AppIcon
          name={{ ios: 'plus', android: 'add', web: 'add' }}
          size={14}
          color={theme.accentContrast}
        />
        <Text style={[styles.headerCtaText, { color: theme.accentContrast }]}>
          {t('scrims.postLft')}
        </Text>
      </Pressable>
    ) : accessToken ? (
      <Pressable
        onPress={() => setLogOpen(true)}
        style={[styles.headerCtaBtn, { backgroundColor: theme.accent }]}>
        <AppIcon
          name={{ ios: 'plus', android: 'add', web: 'add' }}
          size={14}
          color={theme.accentContrast}
        />
        <Text style={[styles.headerCtaText, { color: theme.accentContrast }]}>
          {t('common.register')}
        </Text>
      </Pressable>
    ) : null;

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
        <SectionHeader
          title={t('scrims.title')}
          subtitle={t('scrims.subtitle')}
          rightSlot={rightAction}
        />

        {/* 3-Tab OLED Underline Navigation: Scrims | Busco Equipo | Mis Stats */}
        <UnderlineTabs
          items={[
            { key: 'scrims', label: t('scrims.tabScrims') },
            { key: 'lft', label: t('scrims.tabLft') },
            { key: 'stats', label: t('scrims.tabStats') },
          ]}
          activeKey={mainTab}
          onChange={(next) => {
            setMainTab(next);
            Haptics.selectionAsync().catch(() => {});
          }}
        />

        {/* Clean Underline Game Filter Bar (Zero Pill Soup) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ borderBottomWidth: 1, borderBottomColor: theme.separator }}
          contentContainerStyle={{ gap: 18 }}>
          <Pressable
            onPress={() => setSelectedGameSlug(undefined)}
            style={{
              paddingVertical: 9,
              borderBottomWidth: 2,
              borderBottomColor: !selectedGameSlug ? theme.text : 'transparent',
              marginBottom: -1,
            }}>
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: !selectedGameSlug ? theme.text : theme.textSecondary,
              }}>
              {t('common.all')}
            </Text>
          </Pressable>
          {sortedGames.map((game) => {
            const selected = selectedGameSlug === game.slug;
            return (
              <Pressable
                key={game.id}
                onPress={() => setSelectedGameSlug(game.slug)}
                style={{
                  paddingVertical: 9,
                  borderBottomWidth: 2,
                  borderBottomColor: selected ? theme.text : 'transparent',
                  marginBottom: -1,
                }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: selected ? theme.text : theme.textSecondary,
                  }}>
                  {game.full_name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* TAB 1: SCRIMS PROGRAMADAS + TABLÓN DE SCRIMS */}
        {mainTab === 'scrims' ? (
          challengesQuery.isLoading ? (
            <ScrimsDashboardSkeleton />
          ) : (
            <View style={styles.sectionStack}>
              {/* Compact My Team (Roster) Bar */}
              <Pressable
                onPress={() => {
                  setEditTeamName(myTeam.teamName);
                  setEditTeamTag(myTeam.teamTag);
                  setMyTeamOpen(true);
                }}
                style={[
                  styles.myTeamBar,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <View style={[styles.teamTagBox, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.teamTagBoxText, { color: theme.accentBright }]}>
                    {myTeam.teamTag}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.hostTeamTitle, { color: theme.text }]}>
                    {myTeam.teamName}
                  </Text>
                  <Text style={[styles.subMeta, { color: theme.textMuted }]}>
                    {myTeam.members.length + 1} en roster · Invitación automática al aceptar scrim
                  </Text>
                </View>
                <Text style={[styles.editTeamText, { color: theme.accentBright }]}>
                  {t('scrims.editTeam')}
                </Text>
              </Pressable>

              {/* Scheduled Scrims */}
              {scheduledChallenges.length > 0 ? (
                <View style={styles.groupBlock}>
                  <Text style={[styles.sectionEyebrow, { color: theme.accentBright }]}>
                    {t('scrims.scheduledTitle')} ({scheduledChallenges.length})
                  </Text>
                  {scheduledChallenges.map((item) => (
                    <AthetiksCard key={item.id} highlighted style={styles.scrimCard}>
                      <View style={styles.rowBetween}>
                        <GameBadge name={item.game_name} slug={item.game_slug} />
                        <View style={styles.badgeRow}>
                          <View
                            style={[
                              styles.metaPill,
                              { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                            ]}>
                            <Text style={[styles.metaPillText, { color: theme.textSecondary }]}>
                              BO{item.best_of}
                            </Text>
                          </View>
                          <Text style={[styles.timeBadge, { color: theme.accentBright }]}>
                            {item.scheduled_time_label}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.matchupLine}>
                        <Text style={[styles.teamLabel, { color: theme.text }]} numberOfLines={1}>
                          {item.host_team_name}
                        </Text>
                        <Text style={[styles.vsChip, { color: theme.accentBright }]}>
                          {item.result
                            ? `${item.result.home_score} : ${item.result.away_score}`
                            : 'VS'}
                        </Text>
                        <Text
                          style={[styles.teamLabel, { color: theme.text, textAlign: 'right' }]}
                          numberOfLines={1}>
                          {item.guest_team_name ?? 'Tu Equipo'}
                        </Text>
                      </View>

                      {item.discord_channel ? (
                        <View
                          style={[
                            styles.discordMiniBar,
                            { backgroundColor: 'rgba(88, 101, 242, 0.14)', borderColor: 'rgba(88, 101, 242, 0.35)' },
                          ]}>
                          <View style={styles.discordDot} />
                          <Text style={styles.discordMiniText} numberOfLines={1}>
                            {item.discord_channel.channel_name}
                          </Text>
                          {item.roster_checkin ? (
                            <Text style={[styles.checkinMiniTag, { color: theme.success }]}>
                              {item.roster_checkin.guest_confirmed_count}/
                              {item.roster_checkin.required_players} {t('scrims.rosterReady')}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}

                      <ActionPill
                        label={
                          item.result?.verified
                            ? `✓ ${t('scrims.verifiedBadge')}`
                            : t('scrims.openRoom')
                        }
                        variant={item.result?.verified ? 'secondary' : 'primary'}
                        onPress={() => setActiveRoomChallenge(item)}
                      />
                    </AthetiksCard>
                  ))}
                </View>
              ) : null}

              {/* Open Scrim Finder */}
              <View style={styles.groupBlock}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  {t('scrims.openFinderTitle')} ({openChallenges.length})
                </Text>
                {openChallenges.length === 0 ? (
                  <AthetiksCard style={styles.scrimCard}>
                    <Text style={[styles.hostTeamTitle, { color: theme.text }]}>
                      Aún no hay scrims abiertas
                    </Text>
                    <Text style={[styles.notesText, { color: theme.textSecondary }]}>
                      Publica el primer reto competitivo para tu equipo con mapa veto y canal automático de Discord.
                    </Text>
                    <ActionPill
                      label={`+ ${t('scrims.postScrim')}`}
                      onPress={() => setPostScrimOpen(true)}
                    />
                  </AthetiksCard>
                ) : null}
                {openChallenges.map((item) => (
                  <AthetiksCard key={item.id} style={styles.scrimCard}>
                    <View style={styles.rowBetween}>
                      <GameBadge name={item.game_name} slug={item.game_slug} />
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={[styles.reliabilityPill, { backgroundColor: theme.successSoft }]}>
                          <Text style={[styles.reliabilityText, { color: theme.success }]}>
                            ✓ {item.host_reliability_pct}% {t('scrims.reliable')}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() =>
                            promptModerateUgc(item.id, item.host_team_name, item.host_team_name)
                          }
                          hitSlop={8}
                          accessibilityLabel="Reportar o bloquear">
                          <AppIcon
                            name={{ ios: 'flag', android: 'outlined_flag', web: 'outlined_flag' }}
                            size={15}
                            color={theme.textMuted}
                          />
                        </Pressable>
                      </View>
                    </View>

                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.hostTeamTitle, { color: theme.text }]}>
                          {item.host_team_name}
                        </Text>
                        <Text style={[styles.subMeta, { color: theme.textMuted }]}>
                          {item.rank_requirement} · {item.region} · BO{item.best_of}
                        </Text>
                      </View>
                      <Text style={[styles.timeBadge, { color: theme.accentBright }]}>
                        {item.scheduled_time_label}
                      </Text>
                    </View>

                    {item.notes ? (
                      <Text style={[styles.notesText, { color: theme.textSecondary }]}>
                        {item.notes}
                      </Text>
                    ) : null}

                    <ActionPill
                      label={t('scrims.acceptScrim')}
                      disabled={acceptChallengeMutation.isPending}
                      onPress={() => acceptChallengeMutation.mutate(item.id)}
                    />
                  </AthetiksCard>
                ))}
              </View>
            </View>
          )
        ) : mainTab === 'lft' ? (
          /* TAB 2: BUSCO EQUIPO (LFT / LFP) */
          <View style={styles.sectionStack}>
            <View style={styles.subPillRow}>
              {(
                [
                  { key: 'all', label: t('common.all') },
                  { key: 'lft', label: t('scrims.lftPlayers') },
                  { key: 'lfp', label: t('scrims.lfpTeams') },
                ] as const
              ).map((opt) => {
                const active = lftKindFilter === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setLftKindFilter(opt.key)}
                    style={[
                      styles.subPill,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.backgroundCard,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.subPillText,
                        { color: active ? theme.accentBright : theme.textSecondary },
                      ]}
                      numberOfLines={1}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {lftListings.length === 0 ? (
              <AthetiksCard style={styles.scrimCard}>
                <Text style={[styles.hostTeamTitle, { color: theme.text }]}>
                  Sin anuncios de Busco Equipo todavía
                </Text>
                <Text style={[styles.notesText, { color: theme.textSecondary }]}>
                  Publica tu perfil de jugador (LFT) o la vacante de tu equipo (LFP) con tu rango, rol y Discord real.
                </Text>
                <ActionPill
                  label={`+ ${t('scrims.postLft')}`}
                  onPress={() => setPostLftOpen(true)}
                />
              </AthetiksCard>
            ) : null}

            {lftListings.map((item) => {
              const isLft = item.kind === 'lft';
              const copied = copiedDiscordId === item.id;
              return (
                <AthetiksCard key={item.id} style={styles.scrimCard}>
                  <View style={styles.rowBetween}>
                    <View style={styles.badgeRow}>
                      <View
                        style={[
                          styles.kindBadge,
                          { backgroundColor: isLft ? theme.accentSoft : theme.proSoft },
                        ]}>
                        <Text
                          style={[
                            styles.kindBadgeText,
                            { color: isLft ? theme.accentBright : theme.pro },
                          ]}>
                          {isLft ? 'LFT' : 'LFP'}
                        </Text>
                      </View>
                      <GameBadge name={item.game_name} slug={item.game_slug} />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Text style={[styles.reliabilityText, { color: theme.success }]}>
                        ✓ {item.reliability_pct}%
                      </Text>
                      <Pressable
                        onPress={() => promptModerateUgc(item.id, item.author_handle, item.title)}
                        hitSlop={8}
                        accessibilityLabel="Reportar o bloquear">
                        <AppIcon
                          name={{ ios: 'flag', android: 'outlined_flag', web: 'outlined_flag' }}
                          size={15}
                          color={theme.textMuted}
                        />
                      </Pressable>
                    </View>
                  </View>

                  <Text style={[styles.hostTeamTitle, { color: theme.text }]}>{item.title}</Text>
                  <Text style={[styles.subMeta, { color: theme.textSecondary }]}>
                    {countryCodeToFlag(item.country_code)} {item.author_handle} ·{' '}
                    {item.role_needed_or_played} · {item.rank_label}
                  </Text>
                  <Text style={[styles.notesText, { color: theme.textMuted }]}>{item.bio}</Text>

                  <View style={styles.rowBetween}>
                    <Text style={[styles.subMeta, { color: theme.textMuted }]}>
                      {item.region} · {item.availability}
                    </Text>
                    <Pressable
                      onPress={() => handleCopyDiscord(item)}
                      style={[
                        styles.discordCopyBtn,
                        {
                          backgroundColor: copied
                            ? theme.successSoft
                            : 'rgba(88, 101, 242, 0.16)',
                          borderColor: copied ? theme.success : 'rgba(88, 101, 242, 0.45)',
                        },
                      ]}>
                      <Text
                        style={[
                          styles.discordCopyText,
                          { color: copied ? theme.success : '#9EB0FF' },
                        ]}>
                        {copied ? `✓ ${item.discord_handle}` : `${t('scrims.contactDiscord')}`}
                      </Text>
                    </Pressable>
                  </View>
                </AthetiksCard>
              );
            })}
          </View>
        ) : (
          /* TAB 3: MIS STATS (LINKED ACCOUNTS + TELEMETRY) */
          <View style={styles.sectionStack}>
            <LinkedAccountsCard />

            {accessToken && stats ? (
              <>
                <View style={styles.kpiRow}>
                  <MetricTile label="Win Rate" value={`${stats.win_rate_percentage}%`} tone="accent" />
                  <MetricTile
                    label="KDA"
                    value={String(stats.average_kill_death_assist_ratio)}
                    tone="success"
                  />
                  <MetricTile label="Scrims" value={String(stats.total_matches_count)} />
                </View>

                {stats.by_map.length > 0 ? (
                  <AthetiksCard style={styles.scrimCard}>
                    <Text style={[styles.hostTeamTitle, { color: theme.text }]}>
                      {t('scrims.byMap')}
                    </Text>
                    {stats.by_map.map((m) => (
                      <View key={m.map_name} style={styles.mapBarBlock}>
                        <View style={styles.rowBetween}>
                          <Text style={[styles.mapBarLabel, { color: theme.text }]}>
                            {m.map_name} ({m.matches_count})
                          </Text>
                          <Text style={[styles.mapBarPct, { color: theme.accentBright }]}>
                            {m.win_rate_percentage}%
                          </Text>
                        </View>
                        <View
                          style={[styles.barTrack, { backgroundColor: theme.backgroundElevated }]}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                width: `${m.win_rate_percentage}%`,
                                backgroundColor: theme.accent,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    ))}
                  </AthetiksCard>
                ) : null}

                {scrimmages.length > 0 ? (
                  <AthetiksCard style={styles.scrimCard}>
                    <Text style={[styles.hostTeamTitle, { color: theme.text }]}>
                      {t('scrims.history')} ({scrimmages.length})
                    </Text>
                    {scrimmages.slice(0, 6).map((s) => (
                      <View key={s.id} style={styles.rowBetween}>
                        <Text style={[styles.subMeta, { color: theme.text }]}>
                          {s.map_name} {s.opponent_team_name ? `vs ${s.opponent_team_name}` : ''}
                        </Text>
                        <Text
                          style={[
                            styles.mapBarPct,
                            {
                              color:
                                s.match_outcome === 'victory' ? theme.success : theme.live,
                            },
                          ]}>
                          {s.rounds_won_count} – {s.rounds_lost_count}
                        </Text>
                      </View>
                    ))}
                  </AthetiksCard>
                ) : null}
              </>
            ) : (
              <AthetiksCard style={styles.scrimCard}>
                <Text style={[styles.hostTeamTitle, { color: theme.text }]}>
                  Sin telemetría de scrims todavía
                </Text>
                <Text style={[styles.notesText, { color: theme.textSecondary }]}>
                  Cuando juegues y registres tus primeras scrims o sincronices tu cuenta oficial arriba, aquí verás tu winrate real por mapa y tu historial.
                </Text>
                {accessToken ? (
                  <ActionPill
                    label={`+ ${t('common.register')}`}
                    variant="secondary"
                    onPress={() => setLogOpen(true)}
                  />
                ) : null}
              </AthetiksCard>
            )}
          </View>
        )}
      </ScrollView>

      {/* Scrim Room Modal (Discord Channel + Map Veto + Result + AI Scoreboard Scanner) */}
      <ScrimRoomModal
        challenge={activeRoomChallenge}
        visible={Boolean(activeRoomChallenge)}
        captainHandle={captainHandle}
        onClose={() => setActiveRoomChallenge(null)}
        onChallengeUpdated={(updated) => {
          setActiveRoomChallenge(updated);
          queryClient.invalidateQueries({ queryKey: ['scrim-hub-challenges'] });
        }}
      />

      {/* My Team (Roster) Manager Modal */}
      <Modal
        visible={myTeamOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setMyTeamOpen(false)}>
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior="padding"
            keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
          <ScrollView
            contentContainerStyle={[styles.modalContent, { paddingBottom: 140 }]}
            keyboardShouldPersistTaps="handled">
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {t('scrims.myTeamTitle')}
              </Text>
              <Pressable onPress={() => setMyTeamOpen(false)}>
                <Text style={[styles.cancelText, { color: theme.accentBright }]}>
                  {t('common.cancel')}
                </Text>
              </Pressable>
            </View>

            <View style={styles.twoCol}>
              <TextInput
                value={editTeamName}
                onChangeText={setEditTeamName}
                placeholder="Nombre del equipo"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 2, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={editTeamTag}
                onChangeText={setEditTeamTag}
                maxLength={5}
                autoCapitalize="characters"
                placeholder="TAG"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
            </View>

            <AthetiksCard style={styles.scrimCard}>
              <Text style={[styles.hostTeamTitle, { color: theme.text }]}>
                Titulares ({myTeam.members.length + 1}/5)
              </Text>
              <Text style={[styles.subMeta, { color: theme.accentBright }]}>
                ★ {captainHandle} (Capitán)
              </Text>
              {myTeam.members.map((m) => (
                <View key={m.handle} style={styles.rowBetween}>
                  <Text style={[styles.subMeta, { color: theme.text }]}>
                    {m.handle} · {m.role}
                  </Text>
                  <Pressable
                    onPress={() =>
                      updateMyTeam({
                        ...myTeam,
                        members: myTeam.members.filter((x) => x.handle !== m.handle),
                      })
                    }>
                    <Text style={[styles.subMeta, { color: theme.live }]}>✕</Text>
                  </Pressable>
                </View>
              ))}

              <View style={styles.twoCol}>
                <TextInput
                  value={newMemberHandle}
                  onChangeText={setNewMemberHandle}
                  placeholder="Agregar compañero (handle)"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, { flex: 2, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
                />
                <TextInput
                  value={newMemberRole}
                  onChangeText={setNewMemberRole}
                  placeholder="Rol"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, { flex: 1, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
                />
              </View>
              <ActionPill
                label="+ Agregar al Roster"
                variant="secondary"
                disabled={!newMemberHandle.trim()}
                onPress={() => {
                  updateMyTeam({
                    ...myTeam,
                    teamName: editTeamName.trim() || myTeam.teamName,
                    teamTag: editTeamTag.trim().toUpperCase() || myTeam.teamTag,
                    members: [
                      ...myTeam.members,
                      { handle: newMemberHandle.trim(), role: newMemberRole.trim() || 'Flex' },
                    ],
                  });
                  setNewMemberHandle('');
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                }}
              />
            </AthetiksCard>

            <ActionPill
              label={t('common.save')}
              onPress={() => {
                updateMyTeam({
                  ...myTeam,
                  teamName: editTeamName.trim() || 'Tu Equipo',
                  teamTag: editTeamTag.trim().toUpperCase() || 'GHUB',
                });
                setMyTeamOpen(false);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              }}
            />
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Post New Open Scrim Modal */}
      <Modal
        visible={postScrimOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPostScrimOpen(false)}>
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior="padding"
            keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
          <ScrollView
            contentContainerStyle={[styles.modalContent, { paddingBottom: 140 }]}
            keyboardShouldPersistTaps="handled">
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {t('scrims.postScrim')}
              </Text>
              <Pressable onPress={() => setPostScrimOpen(false)}>
                <Text style={[styles.cancelText, { color: theme.accentBright }]}>
                  {t('common.cancel')}
                </Text>
              </Pressable>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {sortedGames.slice(0, 8).map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => setScrimGameSlug(g.slug)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: scrimGameSlug === g.slug ? theme.accent : theme.backgroundCard,
                      borderColor: scrimGameSlug === g.slug ? theme.accent : theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterText,
                      { color: scrimGameSlug === g.slug ? theme.accentContrast : theme.textSecondary },
                    ]}>
                    {g.full_name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput
              value={scrimTeamName}
              onChangeText={setScrimTeamName}
              placeholder="Nombre de tu equipo (ej. Valkyrie MX)"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
            />
            <View style={styles.twoCol}>
              <TextInput
                value={scrimRegion}
                onChangeText={setScrimRegion}
                placeholder="Región (LATAM / NA)"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={scrimRank}
                onChangeText={setScrimRank}
                placeholder="Rango (Ascendant+)"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <TextInput
              value={scrimTime}
              onChangeText={setScrimTime}
              placeholder="Horario (ej. Hoy · 21:30)"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
            />
            <View style={styles.subPillRow}>
              {([1, 3, 5] as const).map((bo) => (
                <Pressable
                  key={bo}
                  onPress={() => setScrimBo(bo)}
                  style={[
                    styles.subPill,
                    {
                      backgroundColor: scrimBo === bo ? theme.accentSoft : theme.backgroundCard,
                      borderColor: scrimBo === bo ? theme.accent : theme.border,
                    },
                  ]}>
                  <Text style={[styles.subPillText, { color: scrimBo === bo ? theme.accentBright : theme.textSecondary }]}>
                    BO{bo}
                  </Text>
                </Pressable>
              ))}
            </View>
            {/* Veto Mode Selector: Official Game Rules vs GamingHub Quick */}
            <View style={styles.subPillRow}>
              {(
                [
                  { key: 'official', label: t('scrims.vetoOfficial') },
                  { key: 'gaminghub_quick', label: t('scrims.vetoQuick') },
                ] as const
              ).map((vm) => (
                <Pressable
                  key={vm.key}
                  onPress={() => setScrimVetoMode(vm.key)}
                  style={[
                    styles.subPill,
                    {
                      backgroundColor:
                        scrimVetoMode === vm.key ? theme.accentSoft : theme.backgroundCard,
                      borderColor: scrimVetoMode === vm.key ? theme.accent : theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.subPillText,
                      { color: scrimVetoMode === vm.key ? theme.accentBright : theme.textSecondary },
                    ]}>
                    {vm.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={scrimNotes}
              onChangeText={setScrimNotes}
              placeholder="Notas (servidor, formato, reglas...)"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
            />
            <ActionPill
              label={t('scrims.postScrim')}
              disabled={createChallengeMutation.isPending}
              onPress={() => createChallengeMutation.mutate()}
            />
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Post LFT / LFP Modal */}
      <Modal
        visible={postLftOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPostLftOpen(false)}>
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior="padding"
            keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
          <ScrollView
            contentContainerStyle={[styles.modalContent, { paddingBottom: 140 }]}
            keyboardShouldPersistTaps="handled">
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {t('scrims.postLft')}
              </Text>
              <Pressable onPress={() => setPostLftOpen(false)}>
                <Text style={[styles.cancelText, { color: theme.accentBright }]}>
                  {t('common.cancel')}
                </Text>
              </Pressable>
            </View>

            <View style={styles.subPillRow}>
              <Pressable
                onPress={() => setLftKind('lft')}
                style={[
                  styles.subPill,
                  {
                    backgroundColor: lftKind === 'lft' ? theme.accentSoft : theme.backgroundCard,
                    borderColor: lftKind === 'lft' ? theme.accent : theme.border,
                  },
                ]}>
                <Text style={[styles.subPillText, { color: lftKind === 'lft' ? theme.accentBright : theme.textSecondary }]}>
                  {t('scrims.lftPlayers')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setLftKind('lfp')}
                style={[
                  styles.subPill,
                  {
                    backgroundColor: lftKind === 'lfp' ? theme.proSoft : theme.backgroundCard,
                    borderColor: lftKind === 'lfp' ? theme.proBorder : theme.border,
                  },
                ]}>
                <Text style={[styles.subPillText, { color: lftKind === 'lfp' ? theme.pro : theme.textSecondary }]}>
                  {t('scrims.lfpTeams')}
                </Text>
              </Pressable>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {sortedGames.slice(0, 8).map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => setLftGameSlug(g.slug)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: lftGameSlug === g.slug ? theme.accent : theme.backgroundCard,
                      borderColor: lftGameSlug === g.slug ? theme.accent : theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterText,
                      { color: lftGameSlug === g.slug ? theme.accentContrast : theme.textSecondary },
                    ]}>
                    {g.full_name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput
              value={lftTitle}
              onChangeText={setLftTitle}
              placeholder="Título (ej. Duelist Immortal busca equipo para Premier)"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
            />
            <View style={styles.twoCol}>
              <TextInput
                value={lftRole}
                onChangeText={setLftRole}
                placeholder="Rol (Duelist, IGL, AWPer)"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={lftRank}
                onChangeText={setLftRank}
                placeholder="Rango"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <View style={styles.twoCol}>
              <TextInput
                value={lftRegion}
                onChangeText={setLftRegion}
                placeholder="Región"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={lftDiscord}
                onChangeText={setLftDiscord}
                placeholder="Discord (@usuario)"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <TextInput
              value={lftAvailability}
              onChangeText={setLftAvailability}
              placeholder="Horario disponible"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
            />
            <TextInput
              value={lftBio}
              onChangeText={setLftBio}
              placeholder="Experiencia, mains y objetivos..."
              placeholderTextColor={theme.textMuted}
              multiline
              style={[styles.input, { minHeight: 72, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
            />
            <ActionPill
              label={t('scrims.postLft')}
              disabled={createLftMutation.isPending}
              onPress={() => createLftMutation.mutate()}
            />
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Manual Telemetry Log Modal (for signed-in users) */}
      <Modal
        visible={logOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setLogOpen(false)}>
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior="padding"
            keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
          <ScrollView
            contentContainerStyle={[styles.modalContent, { paddingBottom: 140 }]}
            keyboardShouldPersistTaps="handled">
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {t('common.register')}
              </Text>
              <Pressable onPress={() => setLogOpen(false)}>
                <Text style={[styles.cancelText, { color: theme.accentBright }]}>
                  {t('common.cancel')}
                </Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {sortedGames.slice(0, 8).map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => setFormGameId(g.id)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: activeFormGame?.id === g.id ? theme.accent : theme.backgroundCard,
                      borderColor: activeFormGame?.id === g.id ? theme.accent : theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterText,
                      { color: activeFormGame?.id === g.id ? theme.accentContrast : theme.textSecondary },
                    ]}>
                    {g.full_name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              value={opponentName}
              onChangeText={setOpponentName}
              placeholder="Equipo rival"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
            />
            <View style={styles.twoCol}>
              <TextInput
                value={mapName}
                onChangeText={setMapName}
                placeholder="Mapa"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={playedRole}
                onChangeText={setPlayedRole}
                placeholder="Rol"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <View style={styles.twoCol}>
              <TextInput
                value={roundsWon}
                onChangeText={setRoundsWon}
                keyboardType="numeric"
                placeholder="Rondas ganadas"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={roundsLost}
                onChangeText={setRoundsLost}
                keyboardType="numeric"
                placeholder="Rondas perdidas"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <View style={styles.twoCol}>
              <TextInput
                value={kills}
                onChangeText={setKills}
                keyboardType="numeric"
                placeholder="Kills"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={deaths}
                onChangeText={setDeaths}
                keyboardType="numeric"
                placeholder="Deaths"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={assists}
                onChangeText={setAssists}
                keyboardType="numeric"
                placeholder="Assists"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundCard, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <ActionPill
              label={t('common.save')}
              disabled={createScrimmageMutation.isPending}
              onPress={() => createScrimmageMutation.mutate()}
            />
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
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
  headerCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  headerCtaText: { fontSize: 12, fontWeight: '800' },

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
    paddingHorizontal: 6,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  segmentLabel: { fontSize: 12, fontWeight: '700' },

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
  groupBlock: { gap: Spacing.two },
  sectionEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },

  scrimCard: { padding: Spacing.three, gap: 10 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  metaPillText: { fontSize: 10, fontWeight: '800' },
  timeBadge: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  matchupLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  teamLabel: { flex: 1, fontSize: 15, fontWeight: '800' },
  vsChip: {
    fontFamily: DisplayFont.bold,
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  discordMiniBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  discordDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#5865F2' },
  discordMiniText: { color: '#9EB0FF', fontSize: 11, fontWeight: '700', fontFamily: 'monospace', flex: 1 },
  checkinMiniTag: { fontSize: 10, fontWeight: '800' },
  myTeamBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  teamTagBox: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  teamTagBoxText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.6 },
  editTeamText: { fontSize: 11, fontWeight: '800' },

  reliabilityPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.pill },
  reliabilityText: { fontSize: 11, fontWeight: '800' },
  hostTeamTitle: { fontSize: 15, fontWeight: '800' },
  subMeta: { fontSize: 12, fontWeight: '600' },
  notesText: { fontSize: 12, lineHeight: 17 },

  subPillRow: { flexDirection: 'row', gap: 8 },
  subPill: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  subPillText: { fontSize: 11, fontWeight: '800' },
  kindBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.sm },
  kindBadgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  discordCopyBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  discordCopyText: { fontSize: 11, fontWeight: '800' },

  kpiRow: { flexDirection: 'row', gap: 8 },
  mapBarBlock: { gap: 5 },
  mapBarLabel: { fontSize: 13, fontWeight: '700' },
  mapBarPct: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  barTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },

  modalContent: { padding: Spacing.four, gap: Spacing.three, paddingBottom: 48 },
  modalTitle: { fontFamily: DisplayFont.bold, fontSize: 22, fontWeight: '800' },
  cancelText: { fontSize: 14, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
  },
  twoCol: { flexDirection: 'row', gap: 8 },
});
