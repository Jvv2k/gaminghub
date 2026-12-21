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
import { ProPaywallModal } from '@/components/athetiks/pro-paywall-modal';
import { ActionPill, StatStrip } from '@/components/athetiks/ui-primitives';
import { AppSettingsModal } from '@/components/profile/app-settings-modal';
import { WidgetsAndNotificationsModal } from '@/components/profile/widgets-notifications-modal';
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
    color: '#A855F7',
    games: ['fortnite', 'rocket-league'],
    buildUrl: (h) => `https://fortnitetracker.com/profile/all/${encodeURIComponent(h)}`,
  },
  battlenet: {
    label: 'Battle.net',
    abbr: 'BNET',
    color: '#0EA5E9',
    games: ['overwatch-2', 'call-of-duty', 'starcraft-2', 'hearthstone'],
    buildUrl: (h) =>
      `https://overwatch.blizzard.com/en-us/search/?q=${encodeURIComponent(h)}`,
  },
  xbox: {
    label: 'Xbox',
    abbr: 'XBX',
    color: '#30D158',
    games: ['halo-infinite', 'gears-of-war-e-day', 'call-of-duty'],
    buildUrl: (h) => `https://www.xbox.com/play/user/${encodeURIComponent(h)}`,
  },
  playstation: {
    label: 'PSN',
    abbr: 'PSN',
    color: '#3B82F6',
    games: ['rainbow-six-siege', 'ea-sports-fc', 'call-of-duty'],
    buildUrl: (h) => `https://psnprofiles.com/${encodeURIComponent(h)}`,
  },
  discord: {
    label: 'Discord',
    abbr: 'DSC',
    color: '#5865F2',
    games: [],
    buildUrl: () => null,
  },
};

function countryCodeToFlag(code?: string | null): string {
  if (!code || code.length !== 2) return 'MX';
  const upper = code.toUpperCase();
  return String.fromCodePoint(...[...upper].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

function getBadgeStyle(
  badge: ProfileStatusBadge,
  theme: ReturnType<typeof useTheme>,
) {
  switch (badge) {
    case 'developer':
      return {
        label: 'Desarrollador',
        bg: theme.accent,
        fg: '#000000',
        icon: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' } as const,
      };
    case 'pro_player':
      return {
        label: 'Pro Player',
        bg: theme.text,
        fg: '#000000',
        icon: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' } as const,
      };
    case 'partner':
      return {
        label: 'Partner',
        bg: '#A855F7',
        fg: '#FFFFFF',
        icon: { ios: 'sparkles', android: 'workspace_premium', web: 'workspace_premium' } as const,
      };
    case 'streamer':
      return {
        label: 'Streamer',
        bg: '#9146FF',
        fg: '#FFFFFF',
        icon: { ios: 'dot.radiowaves.left.and.right', android: 'live_tv', web: 'live_tv' } as const,
      };
    case 'pro_member':
      return {
        label: 'Pro',
        bg: theme.pro,
        fg: '#000000',
        icon: { ios: 'star.fill', android: 'star', web: 'star' } as const,
      };
    default:
      return {
        label: 'Competitivo',
        bg: theme.backgroundElevated,
        fg: theme.text,
        icon: { ios: 'shield.fill', android: 'shield', web: 'shield' } as const,
      };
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
  // Developer automatically receives full Pro benefits (unlimited setups, Coach IA, GIF avatar & banner)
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
    onError: (err) => Alert.alert('Error', err instanceof Error ? err.message : 'Error'),
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => gamingHubApi.deleteMyAccount(accessToken!),
    onSuccess: async () => {
      queryClient.clear();
      await signOut();
      setSettingsOpen(false);
      Alert.alert(t('profile.deleteAccount'), 'OK');
    },
    onError: (err) => Alert.alert('Error', err instanceof Error ? err.message : 'Error'),
  });

  function confirmDeleteAccount() {
    Alert.alert(t('profile.deleteAccount'), t('profile.legalFooter'), [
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
      // Uses allowsEditing: false so animated GIFs keep all frames for both Avatar and Banner!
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
      Alert.alert('Media', err instanceof Error ? err.message : 'Error');
    }
  }

  const nickname = draft.nickname || profile?.username || 'Jvv';
  const realName = draft.realName || profile?.display_name || 'Javier Rodríguez';
  const countryCode = draft.countryCode || 'MX';
  const primaryGame =
    games.find((g) => g.slug === draft.primaryGameSlug) ??
    games.find((g) => g.slug === 'overwatch-2') ?? {
      id: 'game-ow2',
      slug: 'overwatch-2',
      full_name: 'Overwatch 2',
    };
  const gameAccent = getGameAccentColor(primaryGame.slug);

  const avatarUri = profile?.avatar_image_address || draft.avatarUri;
  const bannerUri = profile?.cover_banner_image_address || draft.bannerUri;

  const activeBadges = useMemo(() => {
    const primary = draft.profileBadge || 'developer';
    const list = [primary];
    if (draft.secondaryBadge && draft.secondaryBadge !== primary) {
      list.push(draft.secondaryBadge);
    }
    return list.map((b) => ({ key: b, ...getBadgeStyle(b, theme) }));
  }, [draft.profileBadge, draft.secondaryBadge, theme]);

  const linkedAccounts = onboardingState.linkedAccounts ?? [];
  const visibilityMap = onboardingState.accountVisibility ?? {};
  const visibleLinkedAccounts = linkedAccounts.filter((a) => visibilityMap[a.platform] !== false);
  const topPlayedGames = onboardingState.topPlayedGames ?? [];
  const myTeam = onboardingState.myTeam;
  const coachProgress = onboardingState.coachProgress;
  const activeSetup = (accessToken ? myPresetsQuery.data?.presets : onboardingState.localSetups)?.[0] ?? null;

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

  // Real K/D & Winrate tied to Primary Game or real recorded scrims — ZERO fake numbers!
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
        sourceLabel: `${summary.total_matches_count} scrims registradas`,
      };
    }

    return {
      hasRealStats: false,
      kd: '—',
      winRate: '—',
      sourceLabel: `Sin partidas registradas en ${primaryGame.full_name}`,
    };
  }, [linkedAccounts, primaryGame.slug, primaryGame.full_name, statsQuery.data?.summary]);

  const socials = draft.socials ?? { x: '', instagram: '', discord: '', twitch: '', youtube: '' };

  const visibleLogoBadges = useMemo(() => {
    const items: Array<{
      key: string;
      abbr: string;
      label: string;
      handle: string;
      color: string;
      onPress: () => void;
    }> = [];

    for (const acc of visibleLinkedAccounts) {
      const meta = PLATFORM_META[acc.platform];
      items.push({
        key: `acc-${acc.platform}`,
        abbr: meta.abbr,
        label: meta.label,
        handle: acc.handle,
        color: meta.color,
        onPress: () => handleOpenAccountProfile(acc),
      });
    }

    const socialDefs: Array<{
      id: keyof typeof socials;
      abbr: string;
      label: string;
      color: string;
      buildUrl: (h: string) => string | null;
    }> = [
      { id: 'x', abbr: 'X', label: 'X', color: '#E5E7EB', buildUrl: (h) => `https://x.com/${encodeURIComponent(h.replace(/^@/, ''))}` },
      { id: 'instagram', abbr: 'IG', label: 'Instagram', color: '#E1306C', buildUrl: (h) => `https://instagram.com/${encodeURIComponent(h.replace(/^@/, ''))}` },
      { id: 'twitch', abbr: 'TW', label: 'Twitch', color: '#9146FF', buildUrl: (h) => `https://twitch.tv/${encodeURIComponent(h.replace(/^@/, ''))}` },
      { id: 'youtube', abbr: 'YT', label: 'YouTube', color: '#FF0000', buildUrl: (h) => `https://youtube.com/@${encodeURIComponent(h.replace(/^@/, ''))}` },
      { id: 'discord', abbr: 'DSC', label: 'Discord', color: '#5865F2', buildUrl: () => null },
    ];

    for (const s of socialDefs) {
      const handle = socials[s.id]?.trim();
      if (!handle || visibilityMap[`social:${s.id}`] === false) continue;
      items.push({
        key: `social-${s.id}`,
        abbr: s.abbr,
        label: s.label,
        handle,
        color: s.color,
        onPress: () => {
          const url = s.buildUrl(handle);
          if (url) {
            openExternalStreamOrApp(url);
          } else {
            Clipboard.setStringAsync(handle);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            Alert.alert('Discord', `${handle} · ${t('common.copied')}`);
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
    Alert.alert('Discord', `${account.handle} · ${t('common.copied')}`);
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

  const statItems = [
    { label: `K/D`, value: primaryGameStats.kd, tone: 'neutral' as const },
    { label: 'Win Rate', value: primaryGameStats.winRate, tone: primaryGameStats.hasRealStats ? ('accent' as const) : ('neutral' as const) },
    { label: 'Cuentas', value: `${linkedAccounts.length}`, tone: 'neutral' as const },
    { label: 'Racha', value: `${coachProgress?.streakDays ?? 0}d`, tone: 'neutral' as const },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      {visitorPreview ? (
        <Pressable
          onPress={() => setVisitorPreview(false)}
          style={[styles.previewBanner, { backgroundColor: theme.backgroundElevated, borderBottomColor: theme.separator }]}>
          <AppIcon
            name={{ ios: 'eye.fill', android: 'visibility', web: 'visibility' }}
            size={14}
            color={theme.accent}
          />
          <Text style={[styles.previewBannerText, { color: theme.text }]}>
            {t('profile.exitPreview')}
          </Text>
        </Pressable>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={profileQuery.isRefetching}
            onRefresh={() => {
              if (accessToken) profileQuery.refetch();
              gamesQuery.refetch();
            }}
            tintColor={theme.text}
          />
        }>
        {/* A. FULL-BLEED EDITORIAL BANNER (supports static & animated GIF) */}
        <Pressable
          onPress={() => !visitorPreview && handlePickMedia('cover_banner')}
          style={styles.bannerWrap}>
          <Image
            source={bannerUri ? { uri: bannerUri } : DEFAULT_EDITORIAL_BANNER}
            style={styles.bannerImg}
            contentFit="cover"
          />
          <View style={styles.bannerBottomVeil} />

          <View style={styles.bannerTopRight}>
            <Pressable
              onPress={() => {
                setVisitorPreview((p) => !p);
                Haptics.selectionAsync().catch(() => {});
              }}
              accessibilityLabel={t('profile.visitorPreview')}
              style={[
                styles.circleActionBtn,
                visitorPreview && { backgroundColor: theme.accent },
              ]}>
              <AppIcon
                name={{ ios: 'eye.fill', android: 'visibility', web: 'visibility' }}
                size={18}
                color={visitorPreview ? '#000000' : '#FFFFFF'}
              />
            </Pressable>

            <Pressable
              onPress={() => setStoryCardOpen(true)}
              accessibilityLabel={t('profile.shareCard')}
              style={styles.circleActionBtn}>
              <AppIcon
                name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
                size={18}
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
                  size={18}
                  color="#FFFFFF"
                />
              </Pressable>
            ) : null}
          </View>
        </Pressable>

        {/* B-F, H. CLEAN EDITORIAL IDENTITY BLOCK */}
        <View style={styles.identityBlock}>
          <View style={styles.avatarAndBadgeRow}>
            <Pressable
              onPress={() => handlePickMedia('avatar')}
              style={[
                styles.avatarFrame,
                { backgroundColor: theme.backgroundCard, borderColor: theme.background },
              ]}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} contentFit="cover" />
              ) : (
                <Text style={[styles.avatarInitials, { color: theme.text }]}>
                  {nickname.slice(0, 2).toUpperCase()}
                </Text>
              )}
              {!visitorPreview ? (
                <View style={[styles.avatarCamDot, { backgroundColor: theme.backgroundElevated }]}>
                  <Text style={styles.gifHintText}>{isPro ? 'GIF' : 'CAM'}</Text>
                </View>
              ) : null}
            </Pressable>

            {/* C. Up to 2 Role Badges (Developer, Pro Player, Partner, Streamer, Pro, Competitive) */}
            <View style={styles.badgesWrap}>
              {activeBadges.map((b) => (
                <View key={b.key} style={[styles.roleBadge, { backgroundColor: b.bg }]}>
                  <AppIcon name={b.icon} size={13} color={b.fg} />
                  <Text style={[styles.roleBadgeText, { color: b.fg }]}>{b.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.nameBaselineRow}>
            <Text style={[styles.nicknameHero, { color: theme.text }]} numberOfLines={1}>
              {nickname}
            </Text>
            {realName ? (
              <Text style={[styles.realNameText, { color: theme.textSecondary }]} numberOfLines={1}>
                {realName}
              </Text>
            ) : null}
          </View>

          <View style={styles.metaInlineRow}>
            <Text style={[styles.metaStrong, { color: theme.text }]}>
              {countryCodeToFlag(countryCode)} {countryCode}
            </Text>
            {myTeam?.teamName ? (
              <>
                <Text style={[styles.metaSep, { color: theme.textMuted }]}>·</Text>
                <Text style={[styles.metaNormal, { color: theme.textSecondary }]}>
                  [{myTeam.teamTag}] {myTeam.teamName}
                </Text>
              </>
            ) : null}
            <Text style={[styles.metaSep, { color: theme.textMuted }]}>·</Text>
            <View style={styles.metaGameWrap}>
              <View style={[styles.metaGameDot, { backgroundColor: gameAccent }]} />
              <Text style={[styles.metaStrong, { color: theme.text }]}>
                {primaryGame.full_name}
              </Text>
            </View>
          </View>

          {draft.bio ? (
            <Text style={[styles.bioText, { color: theme.text }]}>{draft.bio}</Text>
          ) : null}

          {/* COMPACT LOGO STRIP OF VISIBLE CONNECTED ACCOUNTS & SOCIALS (#13) */}
          <View style={styles.logoStripRow}>
            {visibleLogoBadges.length === 0 ? (
              !visitorPreview ? (
                <Pressable onPress={() => setSettingsOpen(true)} style={styles.connectInlineBtn}>
                  <Text style={[styles.inlineActionText, { color: theme.accentBright }]}>
                    + Conectar cuentas y redes para mostrar sus logos aquí
                  </Text>
                </Pressable>
              ) : null
            ) : (
              visibleLogoBadges.map((item) => (
                <Pressable
                  key={item.key}
                  onPress={item.onPress}
                  accessibilityLabel={`${item.label}: ${item.handle}`}
                  style={[
                    styles.accountLogoChip,
                    {
                      backgroundColor: `${item.color}1F`,
                      borderColor: `${item.color}66`,
                    },
                  ]}>
                  <Text style={[styles.accountLogoAbbr, { color: item.color }]}>{item.abbr}</Text>
                </Pressable>
              ))
            )}
          </View>
        </View>

        {/* REAL STATS STRIP (NO FAKE DATA!) */}
        <StatStrip items={statItems} />
        <View style={[styles.statSourceStrip, { borderBottomColor: theme.separator }]}>
          <Text style={[styles.statSourceText, { color: theme.textMuted }]}>
            {primaryGameStats.sourceLabel}
          </Text>
          {!primaryGameStats.hasRealStats && !visitorPreview ? (
            <Pressable onPress={() => setSettingsOpen(true)}>
              <Text style={[styles.inlineActionText, { color: theme.accentBright }]}>
                Conectar cuenta
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* AUTO-ANALYZED TOP 3 MOST PLAYED GAMES (#11) */}
        <View style={[styles.sectionBlock, { borderBottomColor: theme.separator }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.edgeLabel, { color: theme.textSecondary }]}>
              Top 3 Juegos Más Jugados (Auto-análisis)
            </Text>
          </View>
          {topPlayedGames.length === 0 ? (
            <Pressable
              onPress={() => !visitorPreview && setSettingsOpen(true)}
              style={[styles.accountHairlineRow, { borderTopColor: theme.separator }]}>
              <Text style={[styles.edgeMutedValue, { color: theme.textSecondary }]}>
                Conecta Steam, Riot, Epic o Battle.net para detectar automáticamente tu Top 3.
              </Text>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={16}
                color={theme.textMuted}
              />
            </Pressable>
          ) : (
            topPlayedGames.map((item, idx) => (
              <View
                key={item.slug}
                style={[styles.accountHairlineRow, { borderTopColor: theme.separator }]}>
                <Text style={[styles.topRankNum, { color: idx === 0 ? theme.accent : theme.textMuted }]}>
                  #{idx + 1}
                </Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.accountPlatformName, { color: theme.text }]}>
                    {item.name}
                  </Text>
                  <Text style={[styles.accountSubMeta, { color: theme.textMuted }]}>
                    {item.activityLabel}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* ACTIVE SETUP ROW */}
        <Pressable
          onPress={() => router.push('/settings-hub')}
          style={({ pressed }) => [
            styles.edgeRow,
            { borderBottomColor: theme.separator },
            pressed && { backgroundColor: theme.backgroundElement },
          ]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.edgeLabel, { color: theme.textSecondary }]}>
              {t('profile.activeSetupTitle')}
            </Text>
            <Text style={[styles.edgeValue, { color: theme.text }]} numberOfLines={2}>
              {activeSetup
                ? `${activeSetup.preset_title} · ${activeSetup.mouse_dots_per_inch ?? '—'} DPI · eDPI ${activeSetup.effective_dots_per_inch ?? '—'}`
                : t('profile.noSetupHint')}
            </Text>
          </View>
          <AppIcon
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={16}
            color={theme.textMuted}
          />
        </Pressable>

        {/* FAVORITE GAMES ROW */}
        <Pressable
          onPress={() => !visitorPreview && setFavGamesOpen(true)}
          style={({ pressed }) => [
            styles.edgeRow,
            { borderBottomColor: theme.separator },
            pressed && { backgroundColor: theme.backgroundElement },
          ]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.edgeLabel, { color: theme.textSecondary }]}>
              {t('profile.favoriteGamesTitle')} ({favoriteGamesList.length})
            </Text>
            <Text style={[styles.edgeValue, { color: theme.text }]} numberOfLines={2}>
              {favoriteGamesList.map((g) => g.full_name).join('  ·  ')}
            </Text>
          </View>
          {!visitorPreview ? (
            <Text style={[styles.inlineActionText, { color: theme.textSecondary }]}>
              {t('profile.editGames')}
            </Text>
          ) : null}
        </Pressable>

        {/* SINGLE CONSOLIDATED APP SETTINGS ROW (Widgets moved inside Settings!) */}
        {!visitorPreview ? (
          <Pressable
            onPress={() => setSettingsOpen(true)}
            style={({ pressed }) => [
              styles.edgeRow,
              { borderBottomColor: theme.separator },
              pressed && { backgroundColor: theme.backgroundElement },
            ]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.settingsRowTitle, { color: theme.text }]}>
                {t('profile.openAppSettings')}
              </Text>
              <Text style={[styles.settingsRowSub, { color: theme.textMuted }]}>
                {isDeveloper
                  ? 'Perfil · Cuentas y Logos · Equipo · Alertas · Panel Admin Dev · Privacidad'
                  : 'Perfil · Cuentas y Logos · Equipo · Alertas · Pro · Privacidad'}
              </Text>
            </View>
            <AppIcon
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={16}
              color={theme.textMuted}
            />
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Consolidated App Settings + Admin + Legal Modal */}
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

      {/* Widgets & Notifications Modal (accessible from App Settings only) */}
      <WidgetsAndNotificationsModal
        visible={widgetsModalOpen}
        onClose={() => setWidgetsModalOpen(false)}
      />

      {/* 9:16 Shareable Story Player Card Modal (#15 Idea #2) */}
      <Modal
        visible={storyCardOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setStoryCardOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.storyCardSheet, { backgroundColor: '#000000', borderColor: theme.border }]}>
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
                    <Text style={[styles.avatarInitials, { color: '#FFFFFF' }]}>
                      {nickname.slice(0, 2).toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={styles.badgesWrap}>
                  {activeBadges.map((b) => (
                    <View key={b.key} style={[styles.roleBadge, { backgroundColor: b.bg }]}>
                      <Text style={[styles.roleBadgeText, { color: b.fg }]}>{b.label}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <Text style={styles.storyNick}>{nickname}</Text>
              <Text style={styles.storySub}>
                {realName} · {countryCodeToFlag(countryCode)} {countryCode} · [{myTeam?.teamTag}] {myTeam?.teamName}
              </Text>
              <Text style={styles.storyGameLine}>
                {primaryGame.full_name} · {primaryGameStats.hasRealStats ? `K/D ${primaryGameStats.kd} · WR ${primaryGameStats.winRate}` : 'GamingHub Competitive Card'}
              </Text>

              {visibleLogoBadges.length > 0 ? (
                <View style={styles.logoStripRow}>
                  {visibleLogoBadges.map((item) => (
                    <View
                      key={item.key}
                      style={[
                        styles.accountLogoChip,
                        { backgroundColor: `${item.color}22`, borderColor: `${item.color}66` },
                      ]}>
                      <Text style={[styles.accountLogoAbbr, { color: item.color }]}>{item.abbr}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <Text style={styles.storyBrand}>GAMINGHUB · ESPORTS COMPANION</Text>
            </View>

            <View style={styles.storyActions}>
              <ActionPill label="Cerrar" variant="secondary" onPress={() => setStoryCardOpen(false)} />
              <ActionPill label="Compartir en redes" onPress={handleNativeShareCard} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Favorite Games Modal */}
      <Modal
        visible={favGamesOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setFavGamesOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: theme.backgroundCard, borderColor: theme.border },
            ]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {t('profile.favoriteGamesTitle')}
              </Text>
              <Pressable onPress={() => setFavGamesOpen(false)}>
                <Text style={{ color: theme.accentBright, fontWeight: '700' }}>
                  Listo
                </Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.favGamesList}>
              {games.map((g) => {
                const active = onboardingState.favoriteGameSlugs.includes(g.slug);
                return (
                  <Pressable
                    key={g.id}
                    onPress={() => handleToggleFavGame(g.slug)}
                    style={[
                      styles.favGameRow,
                      {
                        borderBottomColor: theme.separator,
                        backgroundColor: active ? theme.backgroundElement : 'transparent',
                      },
                    ]}>
                    <View style={styles.metaGameWrap}>
                      <View
                        style={[
                          styles.metaGameDot,
                          { backgroundColor: getGameAccentColor(g.slug) },
                        ]}
                      />
                      <Text style={{ color: theme.text, fontWeight: active ? '700' : '500' }}>
                        {g.full_name}
                      </Text>
                    </View>
                    <AppIcon
                      name={
                        active
                          ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                          : { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' }
                      }
                      size={18}
                      color={active ? theme.accent : theme.textMuted}
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Pro Paywall Modal */}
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  previewBannerText: { fontSize: 12, fontWeight: '700' },
  bannerWrap: {
    height: 176,
    width: '100%',
    position: 'relative',
    backgroundColor: '#0A0A0D',
  },
  bannerImg: { width: '100%', height: '100%' },
  bannerBottomVeil: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 88,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  bannerTopRight: {
    position: 'absolute',
    top: 12,
    right: 14,
    flexDirection: 'row',
    gap: 8,
  },
  circleActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(11,13,18,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityBlock: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    marginTop: -42,
    gap: 8,
  },
  avatarAndBadgeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  avatarFrame: {
    width: 84,
    height: 84,
    borderRadius: Radius.md,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitials: {
    fontFamily: DisplayFont.bold,
    fontSize: 32,
  },
  avatarCamDot: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  gifHintText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  badgesWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
    marginBottom: 4,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 4,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  nameBaselineRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 2,
  },
  nicknameHero: {
    fontFamily: DisplayFont.bold,
    fontSize: 38,
    lineHeight: 40,
    letterSpacing: -0.4,
  },
  realNameText: { fontSize: 14, fontWeight: '500', flexShrink: 1 },
  metaInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  metaStrong: { fontSize: 13, fontWeight: '700' },
  metaNormal: { fontSize: 13, fontWeight: '500' },
  metaSep: { fontSize: 13, fontWeight: '700' },
  metaGameWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaGameDot: { width: 7, height: 7, borderRadius: 4 },
  bioText: { fontSize: 13, lineHeight: 19, marginTop: 2 },
  logoStripRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  connectInlineBtn: { paddingVertical: 4 },
  accountLogoChip: {
    minWidth: 44,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountLogoAbbr: { fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
  statSourceStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  statSourceText: { fontSize: 11, fontWeight: '500' },
  edgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  edgeLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  edgeValue: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  edgeMutedValue: { fontSize: 13, flex: 1 },
  inlineActionText: { fontSize: 12, fontWeight: '700' },
  sectionBlock: {
    paddingTop: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: 10,
  },
  accountHairlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  topRankNum: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    width: 28,
  },
  accountPlatformName: { fontSize: 14, fontWeight: '700' },
  accountSubMeta: { fontSize: 12 },
  settingsRowTitle: { fontSize: 15, fontWeight: '700' },
  settingsRowSub: { fontSize: 12 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.84)',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  modalSheet: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    maxHeight: '78%',
    padding: Spacing.three,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  favGamesList: { paddingBottom: 16 },
  favGameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  storyCardSheet: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  storyBanner: { width: '100%', height: 150 },
  storyBody: { padding: Spacing.four, gap: 8, marginTop: -36 },
  storyTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  storyAvatar: {
    width: 72,
    height: 72,
    borderRadius: Radius.md,
    borderWidth: 3,
    borderColor: '#000000',
    backgroundColor: '#12151C',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyNick: {
    fontFamily: DisplayFont.bold,
    fontSize: 36,
    color: '#FFFFFF',
    lineHeight: 38,
  },
  storySub: { fontSize: 13, color: '#9AA1AE', fontWeight: '600' },
  storyGameLine: { fontSize: 14, color: '#FF5500', fontWeight: '700' },
  storyBrand: {
    marginTop: 12,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    color: '#676F7D',
  },
  storyActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#1E2128',
  },
});
