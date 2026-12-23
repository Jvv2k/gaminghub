import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/athetiks/app-icon';
import { showArenaAlert } from '@/components/athetiks/arena-dialog-provider';
import {
  PlatformLogoBadge,
  type BrandLogoId,
} from '@/components/athetiks/platform-logo-badge';
import { ProPaywallModal } from '@/components/athetiks/pro-paywall-modal';
import { ActionPill, StatStrip } from '@/components/athetiks/ui-primitives';
import { AppSettingsModal } from '@/components/profile/app-settings-modal';
import { WidgetsAndNotificationsModal } from '@/components/profile/widgets-notifications-modal';
import { getGameCoverArtUrl } from '@/constants/game-covers';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import {
  useOnboarding,
  type ProfileStatusBadge,
} from '@/providers/onboarding-provider';
import {
  gamingHubApi,
  type GamingPlatformId,
  type LinkedAccountTelemetry,
} from '@/services/api';
import {
  pickProfileMediaFromLibrary,
  uploadProfileMediaToStorage,
  type ProfileMediaSlot,
} from '@/services/profile-media';
import { openExternalStreamOrApp } from '@/services/stream-links';

const DEFAULT_EDITORIAL_BANNER = require('../../assets/images/profile-banner-editorial.jpg');

const PLATFORM_META: Record<
  GamingPlatformId,
  { label: string; abbr: string; color: string; games: string[]; buildUrl: (handle: string) => string | null }
> = {
  riot: {
    label: 'Riot',
    abbr: 'RIOT',
    color: '#FF4655',
    games: ['valorant', 'league-of-legends', 'teamfight-tactics'],
    buildUrl: (h) => `https://tracker.gg/valorant/profile/riot/${encodeURIComponent(h)}/overview`,
  },
  steam: {
    label: 'Steam',
    abbr: 'STM',
    color: '#38BDF8',
    games: ['counter-strike-2', 'dota-2', 'pubg', 'deadlock'],
    buildUrl: (h) =>
      /^\d{15,20}$/.test(h)
        ? `https://steamcommunity.com/profiles/${encodeURIComponent(h)}`
        : `https://steamcommunity.com/id/${encodeURIComponent(h)}`,
  },
  epic: {
    label: 'Epic',
    abbr: 'EPIC',
    color: '#C084FC',
    games: ['fortnite', 'rocket-league'],
    buildUrl: (h) => `https://fortnitetracker.com/profile/all/${encodeURIComponent(h)}`,
  },
  battlenet: {
    label: 'Battle.net',
    abbr: 'BNET',
    color: '#38BDF8',
    games: ['overwatch-2', 'call-of-duty', 'starcraft-2', 'hearthstone'],
    buildUrl: (h) => `https://overwatch.blizzard.com/en-us/search/?q=${encodeURIComponent(h)}`,
  },
  xbox: {
    label: 'Xbox',
    abbr: 'XBX',
    color: '#4ADE80',
    games: ['halo-infinite', 'gears-of-war-e-day', 'call-of-duty'],
    buildUrl: (h) => `https://www.xbox.com/play/user/${encodeURIComponent(h)}`,
  },
  playstation: {
    label: 'PSN',
    abbr: 'PSN',
    color: '#60A5FA',
    games: ['rainbow-six-siege', 'ea-sports-fc', 'call-of-duty'],
    buildUrl: (h) => `https://psnprofiles.com/${encodeURIComponent(h)}`,
  },
  discord: {
    label: 'Discord',
    abbr: 'DSC',
    color: '#818CF8',
    games: [],
    buildUrl: () => null,
  },
};

function countryCodeToFlag(code?: string | null): string {
  if (!code || code.length !== 2) return 'MX';
  const upper = code.toUpperCase();
  return String.fromCodePoint(...[...upper].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

function getRefinedBadgeMeta(badge: ProfileStatusBadge) {
  switch (badge) {
    case 'developer':
      return { label: 'Desarrollador', accent: '#FF5500' };
    case 'pro_player':
      return { label: 'Pro Player', accent: '#F5F7FA' };
    case 'partner':
      return { label: 'Partner', accent: '#C084FC' };
    case 'streamer':
      return { label: 'Streamer', accent: '#A78BFA' };
    case 'pro_member':
      return { label: 'Pro', accent: '#FBBF24' };
    default:
      return { label: 'Competitivo', accent: '#9AA1AE' };
  }
}

export function ProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { user, accessToken, signOut } = useAuth();
  const {
    state: onboardingState,
    isDeveloper,
    updateProfileDraft,
    updateFavoriteGames,
  } = useOnboarding();

  const [visitorPreview, setVisitorPreview] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [widgetsModalOpen, setWidgetsModalOpen] = useState(false);
  const [favGamesOpen, setFavGamesOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [storyCardOpen, setStoryCardOpen] = useState(false);

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
  });

  const profileQuery = useQuery({
    queryKey: ['my-profile', user?.id],
    queryFn: () => gamingHubApi.getMyProfile(accessToken!),
    enabled: Boolean(accessToken),
  });

  const myPresetsQuery = useQuery({
    queryKey: ['my-presets', user?.id],
    queryFn: () => gamingHubApi.getMyPresets(accessToken!),
    enabled: Boolean(accessToken),
  });

  const statsQuery = useQuery({
    queryKey: ['scrimmage-stats', user?.id],
    queryFn: () => gamingHubApi.getScrimmageStatsSummary(accessToken!),
    enabled: Boolean(accessToken),
  });

  const profile = profileQuery.data?.profile;
  const isPro = Boolean(profileQuery.data?.entitlements.has_active_pro_membership) || isDeveloper;
  const draft = onboardingState.profileDraft;
  const games = gamesQuery.data?.games ?? [];

  const toggleProMutation = useMutation({
    mutationFn: () => gamingHubApi.toggleSandboxProMembership(accessToken!),
    onSuccess: (updated) => {
      queryClient.setQueryData(['my-profile', user?.id], updated);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPaywallOpen(false);
    },
    onError: (err) => showArenaAlert('Error', err instanceof Error ? err.message : 'Error'),
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => gamingHubApi.deleteMyAccount(accessToken!),
    onSuccess: async () => {
      queryClient.clear();
      await signOut();
      setSettingsOpen(false);
      showArenaAlert(t('profile.deleteAccount'), 'Tu cuenta y datos han sido eliminados.');
    },
    onError: (err) => showArenaAlert('Error', err instanceof Error ? err.message : 'Error'),
  });

  function confirmDeleteAccount() {
    showArenaAlert(t('profile.deleteAccount'), t('profile.legalFooter'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => deleteAccountMutation.mutate(),
      },
    ]);
  }

  async function handlePickMedia(slot: ProfileMediaSlot) {
    if (visitorPreview) return;
    try {
      const picked = await pickProfileMediaFromLibrary(slot);
      if (!picked) return;

      if (picked.mediaFormat === 'animated_media' && !isPro) {
        setPaywallOpen(true);
        return;
      }

      if (user && accessToken) {
        const uploaded = await uploadProfileMediaToStorage(user.id, slot, picked);
        await gamingHubApi.updateMyProfile(accessToken, {
          ...(slot === 'avatar'
            ? {
                avatar_image_address: uploaded.publicUrl,
                avatar_media_format: uploaded.mediaFormat,
              }
            : {
                cover_banner_image_address: uploaded.publicUrl,
                cover_banner_media_format: uploaded.mediaFormat,
              }),
        });
        queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      }

      await updateProfileDraft(
        slot === 'avatar' ? { avatarUri: picked.uri } : { bannerUri: picked.uri },
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      showArenaAlert('Media', err instanceof Error ? err.message : 'Error');
    }
  }

  const nickname = draft.nickname || profile?.username || 'Jugador';
  const realName = draft.realName || profile?.display_name || '';
  const countryCode = draft.countryCode || 'MX';
  const primaryGame =
    games.find((g) => g.slug === draft.primaryGameSlug) ??
    games.find((g) => g.slug === 'valorant') ?? {
      id: 'game-valorant',
      slug: 'valorant',
      full_name: 'Valorant',
    };

  const avatarUri = profile?.avatar_image_address || draft.avatarUri;
  const bannerUri = profile?.cover_banner_image_address || draft.bannerUri;

  const activeBadges = useMemo(() => {
    const primary = draft.profileBadge || 'developer';
    const list = [primary];
    if (draft.secondaryBadge && draft.secondaryBadge !== primary) {
      list.push(draft.secondaryBadge);
    }
    return list.map((b) => ({ key: b, ...getRefinedBadgeMeta(b) }));
  }, [draft.profileBadge, draft.secondaryBadge]);

  const linkedAccounts = onboardingState.linkedAccounts ?? [];
  const visibilityMap = onboardingState.accountVisibility ?? {};
  const visibleLinkedAccounts = linkedAccounts.filter((a) => visibilityMap[a.platform] !== false);
  const topPlayedGames = onboardingState.topPlayedGames ?? [];
  const myTeam = onboardingState.myTeam;
  const coachProgress = onboardingState.coachProgress;
  const activeSetup = (accessToken ? myPresetsQuery.data?.presets : onboardingState.localSetups)?.[0] ?? null;

  const userPeripherals = useMemo(() => {
    const setupPeriphs = (activeSetup?.peripherals_configuration ?? {}) as Record<string, string>;
    const mouse = setupPeriphs.mouse || draft.peripherals?.mouse || '';
    const keyboard = setupPeriphs.keyboard || draft.peripherals?.keyboard || '';
    return { mouse, keyboard, hasAny: Boolean(mouse || keyboard) };
  }, [activeSetup, draft.peripherals]);

  const topCoachRoutines = useMemo(() => {
    const history = coachProgress?.history ?? [];
    const grouped = new Map<
      string,
      { title: string; gameName: string; sessions: number; totalMinutes: number }
    >();
    for (const item of history) {
      const key = `${item.gameName}::${item.title}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.sessions += 1;
        existing.totalMinutes += item.minutes;
      } else {
        grouped.set(key, {
          title: item.title,
          gameName: item.gameName,
          sessions: 1,
          totalMinutes: item.minutes,
        });
      }
    }
    return Array.from(grouped.values())
      .sort((a, b) => b.sessions - a.sessions || b.totalMinutes - a.totalMinutes)
      .slice(0, 3);
  }, [coachProgress?.history]);

  const favoriteGamesList = useMemo(() => {
    const slugs = onboardingState.favoriteGameSlugs ?? [];
    if (games.length === 0) {
      return slugs.map((slug) => ({
        id: slug,
        slug,
        full_name: slug.replaceAll('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      }));
    }
    return slugs
      .map((slug) => games.find((g) => g.slug === slug))
      .filter((g): g is NonNullable<typeof g> => Boolean(g));
  }, [games, onboardingState.favoriteGameSlugs]);

  const primaryGameStats = useMemo(() => {
    const matchingAccount = linkedAccounts.find(
      (a) =>
        a.platform !== 'discord' &&
        (PLATFORM_META[a.platform]?.games.includes(primaryGame.slug) ?? false),
    );
    if (matchingAccount && matchingAccount.kd_ratio > 0) {
      return {
        hasRealStats: true,
        kd: matchingAccount.kd_ratio.toFixed(2),
        winRate: `${Math.round(matchingAccount.win_rate_pct)}%`,
        matches: `${matchingAccount.matches_played}`,
        sourceLabel: `${primaryGame.full_name} · ${PLATFORM_META[matchingAccount.platform].label}`,
      };
    }

    const summary = statsQuery.data?.summary;
    if (summary && summary.total_matches_count > 0) {
      return {
        hasRealStats: true,
        kd: summary.average_kill_death_assist_ratio
          ? String(summary.average_kill_death_assist_ratio)
          : '—',
        winRate:
          summary.win_rate_percentage !== null && summary.win_rate_percentage !== undefined
            ? `${summary.win_rate_percentage}%`
            : '—',
        matches: `${summary.total_matches_count}`,
        sourceLabel: `${summary.total_matches_count} scrims registradas`,
      };
    }

    return {
      hasRealStats: false,
      kd: '—',
      winRate: '—',
      matches: '0',
      sourceLabel: `Sin partidas en ${primaryGame.full_name}`,
    };
  }, [linkedAccounts, primaryGame.slug, primaryGame.full_name, statsQuery.data?.summary]);

  const socials = draft.socials ?? { x: '', instagram: '', discord: '', twitch: '', youtube: '' };

  const visibleLogoBadges = useMemo(() => {
    const items: Array<{
      key: string;
      brandId: BrandLogoId;
      label: string;
      handle: string;
      onPress: () => void;
    }> = [];

    for (const acc of visibleLinkedAccounts) {
      const meta = PLATFORM_META[acc.platform];
      items.push({
        key: `acc-${acc.platform}`,
        brandId: acc.platform,
        label: meta.label,
        handle: acc.handle,
        onPress: () => handleOpenAccountProfile(acc),
      });
    }

    const socialDefs: Array<{
      id: keyof typeof socials;
      brandId: BrandLogoId;
      label: string;
      buildUrl: (h: string) => string | null;
    }> = [
      { id: 'x', brandId: 'x', label: 'X', buildUrl: (h) => `https://x.com/${encodeURIComponent(h.replace(/^@/, ''))}` },
      { id: 'instagram', brandId: 'instagram', label: 'Instagram', buildUrl: (h) => `https://instagram.com/${encodeURIComponent(h.replace(/^@/, ''))}` },
      { id: 'twitch', brandId: 'twitch', label: 'Twitch', buildUrl: (h) => `https://twitch.tv/${encodeURIComponent(h.replace(/^@/, ''))}` },
      { id: 'youtube', brandId: 'youtube', label: 'YouTube', buildUrl: (h) => `https://youtube.com/@${encodeURIComponent(h.replace(/^@/, ''))}` },
      { id: 'discord', brandId: 'discord', label: 'Discord', buildUrl: () => null },
    ];

    for (const s of socialDefs) {
      const handle = socials[s.id]?.trim();
      if (!handle || visibilityMap[`social:${s.id}`] === false) continue;
      // Avoid duplicating Discord logo if already linked as gaming account
      if (s.id === 'discord' && items.some((i) => i.brandId === 'discord')) continue;
      items.push({
        key: `social-${s.id}`,
        brandId: s.brandId,
        label: s.label,
        handle,
        onPress: () => {
          const url = s.buildUrl(handle);
          if (url) {
            openExternalStreamOrApp(url);
          } else {
            Clipboard.setStringAsync(handle);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            showArenaAlert('Discord', `${handle} · ${t('common.copied')}`);
          }
        },
      });
    }

    return items;
  }, [visibleLinkedAccounts, socials, visibilityMap, t]);

  async function handleOpenAccountProfile(account: LinkedAccountTelemetry) {
    const meta = PLATFORM_META[account.platform];
    const url = meta.buildUrl(account.handle);
    if (url) {
      await openExternalStreamOrApp(url);
      return;
    }
    await Clipboard.setStringAsync(account.handle);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showArenaAlert('Discord', `${account.handle} · ${t('common.copied')}`);
  }

  async function handleNativeShareCard() {
    const badgesText = activeBadges.map((b) => b.label).join(' · ');
    const statsText = primaryGameStats.hasRealStats
      ? `K/D ${primaryGameStats.kd} · WR ${primaryGameStats.winRate}`
      : primaryGame.full_name;
    const msg = `${nickname} (${realName}) ${countryCodeToFlag(countryCode)} · ${badgesText}\nEquipo: ${myTeam?.teamName ?? 'Free Agent'} · ${statsText}\nGamingHub — https://gaminghub-web.gaminghub-api.workers.dev`;
    await Share.share({ message: msg }).catch(() => {});
  }

  function handleToggleFavGame(slug: string) {
    const current = onboardingState.favoriteGameSlugs ?? [];
    const exists = current.includes(slug);
    const next = exists ? current.filter((s) => s !== slug) : [...current, slug];
    if (next.length === 0) return;
    updateFavoriteGames(next).catch(() => {});
    Haptics.selectionAsync().catch(() => {});
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: '#000000' }]} edges={['top']}>
      {visitorPreview ? (
        <Pressable
          onPress={() => setVisitorPreview(false)}
          style={styles.previewBanner}>
          <AppIcon
            name={{ ios: 'eye.fill', android: 'visibility', web: 'visibility' }}
            size={14}
            color={theme.accent}
          />
          <Text style={styles.previewBannerText}>{t('profile.exitPreview')}</Text>
        </Pressable>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={profileQuery.isRefetching}
            onRefresh={() => {
              if (accessToken) profileQuery.refetch();
              gamesQuery.refetch();
            }}
            tintColor="#FFFFFF"
          />
        }>
        {/* EDITORIAL FULL-BLEED BANNER */}
        <Pressable
          onPress={() => !visitorPreview && handlePickMedia('cover_banner')}
          style={styles.bannerWrap}>
          <Image
            source={bannerUri ? { uri: bannerUri } : DEFAULT_EDITORIAL_BANNER}
            style={styles.bannerImg}
            contentFit="cover"
          />
          <View style={styles.bannerShadeTop} />
          <View style={styles.bannerShadeBottom} />

          <View style={styles.bannerTopRight}>
            <Pressable
              onPress={() => {
                setVisitorPreview((p) => !p);
                Haptics.selectionAsync().catch(() => {});
              }}
              accessibilityLabel={t('profile.visitorPreview')}
              style={[
                styles.circleActionBtn,
                visitorPreview && { backgroundColor: theme.accent, borderColor: theme.accent },
              ]}>
              <AppIcon
                name={{ ios: 'eye.fill', android: 'visibility', web: 'visibility' }}
                size={17}
                color={visitorPreview ? '#000000' : '#FFFFFF'}
              />
            </Pressable>

            <Pressable
              onPress={() => setStoryCardOpen(true)}
              accessibilityLabel={t('profile.shareCard')}
              style={styles.circleActionBtn}>
              <AppIcon
                name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
                size={17}
                color="#FFFFFF"
              />
            </Pressable>

            {!visitorPreview ? (
              <Pressable
                onPress={() => setSettingsOpen(true)}
                accessibilityLabel={t('profile.settingsModalTitle')}
                style={styles.circleActionBtn}>
                <AppIcon
                  name={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }}
                  size={17}
                  color="#FFFFFF"
                />
              </Pressable>
            ) : null}
          </View>
        </Pressable>

        {/* REDESIGNED CLEAN EDITORIAL IDENTITY */}
        <View style={styles.identitySection}>
          <View style={styles.avatarRow}>
            <Pressable
              onPress={() => handlePickMedia('avatar')}
              style={styles.avatarRing}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} contentFit="cover" />
              ) : (
                <Text style={styles.avatarInitials}>
                  {nickname.slice(0, 2).toUpperCase()}
                </Text>
              )}
              {!visitorPreview ? (
                <View style={styles.avatarEditBadge}>
                  <AppIcon
                    name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }}
                    size={11}
                    color="#FFFFFF"
                  />
                </View>
              ) : null}
            </Pressable>

            {!visitorPreview ? (
              <Pressable
                onPress={() => setSettingsOpen(true)}
                style={styles.editProfileBtn}>
                <Text style={styles.editProfileBtnText}>Editar perfil</Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.nicknameHero} numberOfLines={1}>
            {nickname}
          </Text>

          <View style={styles.identitySubRow}>
            {realName ? <Text style={styles.identitySubText}>{realName}</Text> : null}
            <Text style={styles.identityDot}>·</Text>
            <Text style={styles.identitySubText}>
              {countryCodeToFlag(countryCode)} {countryCode}
            </Text>
            {myTeam?.teamName ? (
              <>
                <Text style={styles.identityDot}>·</Text>
                <Text style={styles.teamHighlight}>{myTeam.teamName}</Text>
              </>
            ) : null}
          </View>

          {/* REFINED DUAL BADGES (Subtle Tinted Borders, Zero Loud Neon Blocks) */}
          <View style={styles.badgeLine}>
            {activeBadges.map((b) => (
              <View
                key={b.key}
                style={[
                  styles.sleekBadge,
                  { borderColor: `${b.accent}55`, backgroundColor: `${b.accent}14` },
                ]}>
                <View style={[styles.sleekBadgeDot, { backgroundColor: b.accent }]} />
                <Text style={[styles.sleekBadgeText, { color: b.accent }]}>{b.label}</Text>
              </View>
            ))}
          </View>

          {draft.bio ? <Text style={styles.bioCopy}>{draft.bio}</Text> : null}

          {/* CONNECTED ACCOUNTS & SOCIALS SLEEK ICON ROW (#13) */}
          <View style={styles.accountsDock}>
            {visibleLogoBadges.length === 0 ? (
              !visitorPreview ? (
                <Pressable onPress={() => setSettingsOpen(true)} style={styles.connectPillBtn}>
                  <AppIcon
                    name={{ ios: 'link', android: 'link', web: 'link' }}
                    size={14}
                    color={theme.accent}
                  />
                  <Text style={styles.connectPillText}>Conectar Steam, Discord o redes</Text>
                </Pressable>
              ) : null
            ) : (
              <>
                {visibleLogoBadges.map((item) => (
                  <Pressable
                    key={item.key}
                    onPress={item.onPress}
                    accessibilityLabel={`${item.label}: ${item.handle}`}>
                    <PlatformLogoBadge id={item.brandId} size={42} circular />
                  </Pressable>
                ))}
                {!visitorPreview ? (
                  <Pressable
                    onPress={() => setSettingsOpen(true)}
                    style={styles.socialAddCircle}>
                    <Text style={styles.socialAddPlus}>+</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        </View>

        {/* REAL STATS ONLY — NO FAKE NUMBERS (#12) */}
        {primaryGameStats.hasRealStats ? (
          <View style={styles.statsBlock}>
            <StatStrip
              items={[
                { label: 'K/D', value: primaryGameStats.kd, tone: 'neutral' },
                { label: 'Win Rate', value: primaryGameStats.winRate, tone: 'accent' },
                { label: 'Partidas', value: primaryGameStats.matches, tone: 'neutral' },
                { label: 'Racha', value: `${coachProgress?.streakDays ?? 0}d`, tone: 'neutral' },
              ]}
            />
            <Text style={styles.statsCaption}>{primaryGameStats.sourceLabel}</Text>
          </View>
        ) : !visitorPreview ? (
          <Pressable onPress={() => setSettingsOpen(true)} style={styles.emptyStatsRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.emptyStatsTitle}>Stats de {primaryGame.full_name}</Text>
              <Text style={styles.emptyStatsSub}>
                Conecta tu cuenta o registra una scrim para mostrar tu K/D y Winrate reales.
              </Text>
            </View>
            <AppIcon
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={16}
              color="#676F7D"
            />
          </Pressable>
        ) : null}

        {/* FAVORITE GAMES — 3:4 COVER ART POSTER CAROUSEL (#5) */}
        <View style={styles.posterSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Juegos favoritos</Text>
            {!visitorPreview ? (
              <Pressable onPress={() => setFavGamesOpen(true)} hitSlop={8}>
                <Text style={styles.sectionAction}>Editar</Text>
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.posterRow}>
            {favoriteGamesList.map((g) => {
              const coverUrl = getGameCoverArtUrl(g.slug);
              const isMain = g.slug === primaryGame.slug;
              const accent = getGameAccentColor(g.slug);
              return (
                <Pressable
                  key={g.id}
                  onPress={() => !visitorPreview && setFavGamesOpen(true)}
                  style={[
                    styles.posterCard,
                    isMain && { borderColor: '#FF5500' },
                  ]}>
                  {coverUrl ? (
                    <Image
                      source={{ uri: coverUrl }}
                      style={styles.posterImg}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <View style={[styles.posterFallback, { backgroundColor: `${accent}26` }]}>
                      <Text style={styles.posterFallbackText}>
                        {g.full_name.slice(0, 3).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.posterScrim} />
                  {isMain ? (
                    <View style={styles.mainTag}>
                      <Text style={styles.mainTagText}>MAIN</Text>
                    </View>
                  ) : null}
                  <Text style={styles.posterTitle} numberOfLines={2}>
                    {g.full_name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* TOP 3 MOST PLAYED GAMES (AUTO-ANALYZED FROM CONNECTED ACCOUNTS, WITH COVERS) */}
        {topPlayedGames.length > 0 ? (
          <View style={styles.posterSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Top 3 más jugados</Text>
              <Text style={styles.sectionMeta}>Auto-detectado</Text>
            </View>
            <View style={styles.topThreeList}>
              {topPlayedGames.map((item, idx) => {
                const coverUrl = getGameCoverArtUrl(item.slug);
                return (
                  <View key={item.slug} style={styles.topThreeRow}>
                    <Text style={[styles.topRankNum, idx === 0 && { color: '#FF5500' }]}>
                      0{idx + 1}
                    </Text>
                    <View style={styles.topThumbWrap}>
                      {coverUrl ? (
                        <Image
                          source={{ uri: coverUrl }}
                          style={styles.topThumbImg}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                      ) : null}
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.topGameName}>{item.name}</Text>
                      <Text style={styles.topGameSub}>{item.activityLabel}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* PERIPHERALS SECTION (MOUSE & KEYBOARD) */}
        <View style={styles.posterSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Periféricos</Text>
            {!visitorPreview ? (
              <Pressable onPress={() => router.push('/settings-hub')} hitSlop={8}>
                <Text style={styles.sectionAction}>Editar</Text>
              </Pressable>
            ) : null}
          </View>

          {userPeripherals.hasAny ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => router.push('/settings-hub')}
                style={{
                  flex: 1,
                  backgroundColor: '#0D0F14',
                  borderColor: '#1E2128',
                  borderWidth: 1,
                  borderRadius: 12,
                  padding: 12,
                  gap: 6,
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <AppIcon
                    name={{ ios: 'computermouse.fill', android: 'mouse', web: 'mouse' }}
                    size={14}
                    color="#FF5500"
                  />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#7A8291', letterSpacing: 0.4 }}>
                    MOUSE
                  </Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#F5F7FA' }} numberOfLines={2}>
                  {userPeripherals.mouse || 'Sin configurar'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => router.push('/settings-hub')}
                style={{
                  flex: 1,
                  backgroundColor: '#0D0F14',
                  borderColor: '#1E2128',
                  borderWidth: 1,
                  borderRadius: 12,
                  padding: 12,
                  gap: 6,
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <AppIcon
                    name={{ ios: 'keyboard.fill', android: 'keyboard', web: 'keyboard' }}
                    size={14}
                    color="#A78BFA"
                  />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#7A8291', letterSpacing: 0.4 }}>
                    TECLADO
                  </Text>
                </View>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#F5F7FA' }} numberOfLines={2}>
                  {userPeripherals.keyboard || 'Sin configurar'}
                </Text>
              </Pressable>
            </View>
          ) : !visitorPreview ? (
            <Pressable
              onPress={() => router.push('/settings-hub')}
              style={styles.emptyStatsRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.emptyStatsTitle}>Agrega tu Mouse y Teclado</Text>
                <Text style={styles.emptyStatsSub}>
                  Crea tu setup competitivo y muestra tus periféricos aquí.
                </Text>
              </View>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={16}
                color="#676F7D"
              />
            </Pressable>
          ) : null}
        </View>

        {/* COACH ROUTINES SECTION (MOST USED / CREATED) */}
        <View style={styles.posterSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Rutinas y entrenamiento</Text>
            {!visitorPreview ? (
              <Pressable onPress={() => router.push('/coach')} hitSlop={8}>
                <Text style={styles.sectionAction}>Abrir Coach</Text>
              </Pressable>
            ) : null}
          </View>

          {topCoachRoutines.length > 0 ? (
            <View style={{ gap: 8 }}>
              {topCoachRoutines.map((r) => (
                <Pressable
                  key={`${r.gameName}-${r.title}`}
                  onPress={() => router.push('/coach')}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: '#0D0F14',
                    borderColor: '#1E2128',
                    borderWidth: 1,
                    borderRadius: 12,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    gap: 10,
                  }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#F5F7FA' }} numberOfLines={1}>
                      {r.title}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#7A8291' }}>
                      {r.gameName} · {r.sessions} {r.sessions === 1 ? 'sesión' : 'sesiones'} · {r.totalMinutes} min
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#FF5500' }}>
                    🔥 {coachProgress?.streakDays ?? 0}d
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : !visitorPreview ? (
            <Pressable onPress={() => router.push('/coach')} style={styles.emptyStatsRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.emptyStatsTitle}>Sin rutinas completadas todavía</Text>
                <Text style={styles.emptyStatsSub}>
                  Genera y completa tu rutina en Coach IA para mostrar aquí las que más usas.
                </Text>
              </View>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={16}
                color="#676F7D"
              />
            </Pressable>
          ) : null}
        </View>

        {/* ACTIVE SETUP ROW */}
        <Pressable
          onPress={() => router.push('/settings-hub')}
          style={({ pressed }) => [
            styles.cleanRow,
            pressed && { backgroundColor: '#0B0D12' },
          ]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.rowCaption}>Setup activo</Text>
            <Text style={styles.rowValue} numberOfLines={1}>
              {activeSetup
                ? `${activeSetup.preset_title} · ${activeSetup.mouse_dots_per_inch ?? '—'} DPI`
                : 'Configura tu sensibilidad, DPI y periféricos'}
            </Text>
          </View>
          <AppIcon
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={16}
            color="#676F7D"
          />
        </Pressable>
      </ScrollView>

      <AppSettingsModal
        visible={settingsOpen}
        games={games}
        isPro={isPro}
        onClose={() => setSettingsOpen(false)}
        onOpenPaywall={() => {
          setSettingsOpen(false);
          setPaywallOpen(true);
        }}
        onOpenWidgets={() => {
          setSettingsOpen(false);
          setWidgetsModalOpen(true);
        }}
        onDeleteAccount={confirmDeleteAccount}
        deletingAccount={deleteAccountMutation.isPending}
      />

      <WidgetsAndNotificationsModal
        visible={widgetsModalOpen}
        onClose={() => setWidgetsModalOpen(false)}
      />

      {/* 9:16 Shareable Story Card Modal */}
      <Modal
        visible={storyCardOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setStoryCardOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.storyCardSheet}>
            <Image
              source={bannerUri ? { uri: bannerUri } : DEFAULT_EDITORIAL_BANNER}
              style={styles.storyBanner}
              contentFit="cover"
            />
            <View style={styles.storyBody}>
              <View style={styles.storyTopRow}>
                <View style={styles.storyAvatar}>
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={styles.avatarImg} contentFit="cover" />
                  ) : (
                    <Text style={styles.avatarInitials}>{nickname.slice(0, 2).toUpperCase()}</Text>
                  )}
                </View>
                <View style={styles.badgeLine}>
                  {activeBadges.map((b) => (
                    <View
                      key={b.key}
                      style={[
                        styles.sleekBadge,
                        { borderColor: `${b.accent}66`, backgroundColor: `${b.accent}1A` },
                      ]}>
                      <Text style={[styles.sleekBadgeText, { color: b.accent }]}>{b.label}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <Text style={styles.storyNick}>{nickname}</Text>
              <Text style={styles.storySub}>
                {realName} · {countryCodeToFlag(countryCode)} {countryCode} · {myTeam?.teamName}
              </Text>
              <Text style={styles.storyGameLine}>{primaryGame.full_name}</Text>
              <Text style={styles.storyBrand}>GAMINGHUB</Text>
            </View>
            <View style={styles.storyActions}>
              <ActionPill label="Cerrar" variant="secondary" onPress={() => setStoryCardOpen(false)} />
              <ActionPill label="Compartir" onPress={handleNativeShareCard} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Favorite Games Poster Picker Modal */}
      <Modal
        visible={favGamesOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setFavGamesOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Elige tus juegos favoritos</Text>
              <Pressable onPress={() => setFavGamesOpen(false)}>
                <Text style={{ color: '#FF5500', fontWeight: '700', fontSize: 15 }}>Listo</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.favGrid}>
              {games.map((g) => {
                const active = onboardingState.favoriteGameSlugs.includes(g.slug);
                const coverUrl = getGameCoverArtUrl(g.slug);
                return (
                  <Pressable
                    key={g.id}
                    onPress={() => handleToggleFavGame(g.slug)}
                    style={[
                      styles.favPickerCard,
                      active && { borderColor: '#FF5500', borderWidth: 2 },
                    ]}>
                    {coverUrl ? (
                      <Image
                        source={{ uri: coverUrl }}
                        style={styles.posterImg}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <View style={[styles.posterFallback, { backgroundColor: '#171A21' }]}>
                        <Text style={styles.posterFallbackText}>
                          {g.full_name.slice(0, 3).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.posterScrim} />
                    {active ? (
                      <View style={styles.favCheckBadge}>
                        <AppIcon
                          name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                          size={12}
                          color="#FFFFFF"
                        />
                      </View>
                    ) : null}
                    <Text style={styles.posterTitle} numberOfLines={2}>
                      {g.full_name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ProPaywallModal
        visible={paywallOpen}
        isProActive={isPro}
        isToggling={toggleProMutation.isPending}
        onClose={() => setPaywallOpen(false)}
        onToggleSandboxPro={() => {
          if (!accessToken) {
            setPaywallOpen(false);
            setSettingsOpen(true);
            return;
          }
          toggleProMutation.mutate();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 112 },
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    backgroundColor: '#0B0D12',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2128',
  },
  previewBannerText: { fontSize: 12, fontWeight: '700', color: '#F5F7FA' },
  bannerWrap: {
    height: 196,
    width: '100%',
    position: 'relative',
    backgroundColor: '#0B0D12',
  },
  bannerImg: { width: '100%', height: '100%' },
  bannerShadeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: 'rgba(0,0,0,0.32)',
  },
  bannerShadeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 110,
    backgroundColor: 'rgba(0,0,0,0.68)',
  },
  bannerTopRight: {
    position: 'absolute',
    top: 12,
    right: 16,
    flexDirection: 'row',
    gap: 8,
  },
  circleActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(11,13,18,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identitySection: {
    paddingHorizontal: Spacing.three,
    paddingBottom: 22,
    marginTop: -46,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2128',
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  avatarRing: {
    width: 88,
    height: 88,
    borderRadius: 22,
    borderWidth: 4,
    borderColor: '#000000',
    backgroundColor: '#12151C',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitials: { fontFamily: DisplayFont.bold, fontSize: 34, color: '#F5F7FA' },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.76)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editProfileBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2B303B',
    backgroundColor: '#0B0D12',
    marginBottom: 4,
  },
  editProfileBtnText: { fontSize: 12, fontWeight: '700', color: '#F5F7FA' },
  nicknameHero: {
    fontFamily: DisplayFont.bold,
    fontSize: 42,
    lineHeight: 44,
    color: '#F5F7FA',
    letterSpacing: -0.5,
  },
  identitySubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  identitySubText: { fontSize: 13, color: '#9AA1AE', fontWeight: '500' },
  identityDot: { fontSize: 13, color: '#4B5260' },
  teamHighlight: { fontSize: 13, color: '#F5F7FA', fontWeight: '700' },
  badgeLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  sleekBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  sleekBadgeDot: { width: 6, height: 6, borderRadius: 3 },
  sleekBadgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.2 },
  bioCopy: {
    fontSize: 14,
    lineHeight: 20,
    color: '#D1D5DB',
    marginTop: 12,
  },
  accountsDock: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  connectPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#0B0D12',
    borderWidth: 1,
    borderColor: '#232833',
  },
  connectPillText: { fontSize: 12, fontWeight: '700', color: '#F5F7FA' },
  socialCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0B0D12',
    borderWidth: 1,
    borderColor: '#232833',
    alignItems: 'center',
    justifyContent: 'center',
  },
  socialCircleAbbr: { fontSize: 11, fontWeight: '900', letterSpacing: 0.3 },
  socialAddCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0B0D12',
    borderWidth: 1,
    borderColor: '#1E2128',
    alignItems: 'center',
    justifyContent: 'center',
  },
  socialAddPlus: { fontSize: 18, color: '#9AA1AE', fontWeight: '600' },
  statsBlock: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2128',
  },
  statsCaption: {
    paddingHorizontal: Spacing.three,
    paddingBottom: 12,
    fontSize: 11,
    color: '#676F7D',
  },
  emptyStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2128',
  },
  emptyStatsTitle: { fontSize: 13, fontWeight: '700', color: '#F5F7FA' },
  emptyStatsSub: { fontSize: 12, color: '#9AA1AE', lineHeight: 17 },
  posterSection: {
    paddingTop: 20,
    paddingBottom: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2128',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 20,
    color: '#F5F7FA',
    letterSpacing: 0.2,
  },
  sectionAction: { fontSize: 13, fontWeight: '700', color: '#FF5500' },
  sectionMeta: { fontSize: 12, color: '#676F7D', fontWeight: '600' },
  posterRow: {
    paddingHorizontal: Spacing.three,
    gap: 12,
  },
  posterCard: {
    width: 116,
    height: 158,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#12151C',
    borderWidth: 1,
    borderColor: '#1E2128',
    justifyContent: 'flex-end',
  },
  posterImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  posterFallback: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterFallbackText: {
    fontFamily: DisplayFont.bold,
    fontSize: 24,
    color: '#9AA1AE',
  },
  posterScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 76,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  mainTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#FF5500',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  mainTagText: { fontSize: 9, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.6 },
  posterTitle: {
    padding: 9,
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 15,
  },
  topThreeList: {
    paddingHorizontal: Spacing.three,
    gap: 10,
  },
  topThreeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#0B0D12',
    borderWidth: 1,
    borderColor: '#1E2128',
  },
  topRankNum: {
    fontFamily: DisplayFont.bold,
    fontSize: 24,
    color: '#676F7D',
    width: 30,
  },
  topThumbWrap: {
    width: 38,
    height: 50,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#171A21',
  },
  topThumbImg: { width: '100%', height: '100%' },
  topGameName: { fontSize: 14, fontWeight: '700', color: '#F5F7FA' },
  topGameSub: { fontSize: 12, color: '#9AA1AE' },
  cleanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2128',
  },
  rowCaption: { fontSize: 12, color: '#676F7D' },
  rowValue: { fontSize: 15, fontWeight: '700', color: '#F5F7FA' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.86)',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  modalSheet: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: '#1E2128',
    backgroundColor: '#0B0D12',
    maxHeight: '82%',
    padding: Spacing.three,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
  },
  modalTitle: { fontFamily: DisplayFont.bold, fontSize: 22, color: '#F5F7FA' },
  favGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 24,
  },
  favPickerCard: {
    width: '30.5%',
    aspectRatio: 0.72,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#12151C',
    borderWidth: 1,
    borderColor: '#1E2128',
    justifyContent: 'flex-end',
  },
  favCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FF5500',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyCardSheet: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: '#1E2128',
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  storyBanner: { width: '100%', height: 150 },
  storyBody: { padding: Spacing.four, gap: 8, marginTop: -36 },
  storyTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  storyAvatar: {
    width: 72,
    height: 72,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: '#000000',
    backgroundColor: '#12151C',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyNick: { fontFamily: DisplayFont.bold, fontSize: 38, color: '#FFFFFF', lineHeight: 40 },
  storySub: { fontSize: 13, color: '#9AA1AE', fontWeight: '600' },
  storyGameLine: { fontSize: 14, color: '#FF5500', fontWeight: '700' },
  storyBrand: { marginTop: 10, fontSize: 10, fontWeight: '800', letterSpacing: 2, color: '#676F7D' },
  storyActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#1E2128',
  },
});
