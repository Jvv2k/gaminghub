import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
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

const DEFAULT_EDITORIAL_BANNER = require('../../assets/images/profile-banner-editorial.jpg');

const PLATFORM_META: Record<
  GamingPlatformId,
  { label: string; color: string; buildUrl: (handle: string) => string | null }
> = {
  riot: {
    label: 'Riot',
    color: '#FF4655',
    buildUrl: (h) => `https://tracker.gg/valorant/profile/riot/${encodeURIComponent(h)}/overview`,
  },
  steam: {
    label: 'Steam',
    color: '#38BDF8',
    buildUrl: (h) =>
      /^\d{15,20}$/.test(h)
        ? `https://steamcommunity.com/profiles/${encodeURIComponent(h)}`
        : `https://steamcommunity.com/id/${encodeURIComponent(h)}`,
  },
  epic: {
    label: 'Epic / Fortnite',
    color: '#A855F7',
    buildUrl: (h) => `https://fortnitetracker.com/profile/all/${encodeURIComponent(h)}`,
  },
  battlenet: {
    label: 'Battle.net',
    color: '#0EA5E9',
    buildUrl: (h) =>
      `https://overwatch.blizzard.com/en-us/search/?q=${encodeURIComponent(h)}`,
  },
  xbox: {
    label: 'Xbox',
    color: '#30D158',
    buildUrl: (h) => `https://www.xbox.com/play/user/${encodeURIComponent(h)}`,
  },
  playstation: {
    label: 'PSN',
    color: '#3B82F6',
    buildUrl: (h) => `https://psnprofiles.com/${encodeURIComponent(h)}`,
  },
  discord: {
    label: 'Discord',
    color: '#5865F2',
    buildUrl: () => null,
  },
};

function countryCodeToFlag(code?: string | null): string {
  if (!code || code.length !== 2) return 'MX';
  const upper = code.toUpperCase();
  return String.fromCodePoint(...[...upper].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function ProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { user, accessToken, signOut } = useAuth();
  const {
    state: onboardingState,
    updateProfileDraft,
    updateFavoriteGames,
  } = useOnboarding();

  const [visitorPreview, setVisitorPreview] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [widgetsModalOpen, setWidgetsModalOpen] = useState(false);
  const [favGamesOpen, setFavGamesOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [copiedSocial, setCopiedSocial] = useState<string | null>(null);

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
  const isPro = Boolean(profileQuery.data?.entitlements.has_active_pro_membership);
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
      if (user && accessToken) {
        const picked = await pickProfileMediaFromLibrary(slot);
        if (!picked) return;
        if (picked.mediaFormat === 'animated_media' && !isPro) {
          setPaywallOpen(true);
          return;
        }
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
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: slot === 'avatar' ? [1, 1] : [16, 7],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        await updateProfileDraft(
          slot === 'avatar'
            ? { avatarUri: result.assets[0].uri }
            : { bannerUri: result.assets[0].uri },
        );
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } catch (err) {
      Alert.alert('Media', err instanceof Error ? err.message : 'Error');
    }
  }

  const nickname = draft.nickname || profile?.username || 'Jvv';
  const realName = draft.realName || profile?.display_name || 'Javier Rodríguez';
  const countryCode = draft.countryCode || 'MX';
  const primaryGame =
    games.find((g) => g.slug === draft.primaryGameSlug) ??
    games.find((g) => g.slug === 'valorant') ?? {
      id: 'game-valorant',
      slug: 'valorant',
      full_name: 'Valorant',
    };
  const gameAccent = getGameAccentColor(primaryGame.slug);

  const avatarUri = profile?.avatar_image_address || draft.avatarUri;
  const bannerUri = profile?.cover_banner_image_address || draft.bannerUri;

  const badgeKey: ProfileStatusBadge = draft.profileBadge || 'developer';
  const badgeConfig = useMemo(() => {
    switch (badgeKey) {
      case 'developer':
        return {
          label: t('profile.badgeDeveloper'),
          bg: theme.accent,
          fg: '#000000',
          icon: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' } as const,
        };
      case 'pro_player':
        return {
          label: t('profile.badgeProPlayer'),
          bg: theme.text,
          fg: '#000000',
          icon: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' } as const,
        };
      case 'pro_member':
        return {
          label: t('profile.badgeProMember'),
          bg: theme.pro,
          fg: '#000000',
          icon: { ios: 'star.fill', android: 'star', web: 'star' } as const,
        };
      default:
        return {
          label: t('profile.badgeCompetitive'),
          bg: theme.backgroundElevated,
          fg: theme.text,
          icon: { ios: 'shield.fill', android: 'shield', web: 'shield' } as const,
        };
    }
  }, [badgeKey, theme, t]);

  const linkedAccounts = onboardingState.linkedAccounts ?? [];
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

  const avgKd = useMemo(() => {
    const statAccounts = linkedAccounts.filter((a) => a.platform !== 'discord');
    if (statAccounts.length > 0) {
      const avg = statAccounts.reduce((acc, a) => acc + a.kd_ratio, 0) / statAccounts.length;
      return avg.toFixed(2);
    }
    if (statsQuery.data?.summary?.average_kill_death_assist_ratio) {
      return String(statsQuery.data.summary.average_kill_death_assist_ratio);
    }
    return '1.32';
  }, [linkedAccounts, statsQuery.data?.summary]);

  const avgWinRate = useMemo(() => {
    const statAccounts = linkedAccounts.filter((a) => a.platform !== 'discord');
    if (statAccounts.length > 0) {
      const avg = statAccounts.reduce((acc, a) => acc + a.win_rate_pct, 0) / statAccounts.length;
      return `${Math.round(avg)}%`;
    }
    if (statsQuery.data?.summary?.win_rate_percentage !== undefined) {
      return `${statsQuery.data.summary.win_rate_percentage}%`;
    }
    return '61%';
  }, [linkedAccounts, statsQuery.data?.summary]);

  const socials = draft.socials ?? { x: '', instagram: '', discord: '', twitch: '' };

  async function handleOpenAccountProfile(account: LinkedAccountTelemetry) {
    const meta = PLATFORM_META[account.platform];
    const url = meta.buildUrl(account.handle);
    if (url) {
      await WebBrowser.openBrowserAsync(url);
      return;
    }
    await Clipboard.setStringAsync(account.handle);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Alert.alert('Discord', `${account.handle} · ${t('common.copied')}`);
  }

  async function handleOpenSocial(kind: 'x' | 'instagram' | 'discord' | 'twitch', handle: string) {
    if (!handle.trim()) return;
    if (kind === 'discord') {
      await Clipboard.setStringAsync(handle);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCopiedSocial('discord');
      setTimeout(() => setCopiedSocial(null), 1600);
      return;
    }
    const clean = handle.trim().replace(/^@/, '');
    const url =
      kind === 'x'
        ? `https://x.com/${encodeURIComponent(clean)}`
        : kind === 'instagram'
          ? `https://instagram.com/${encodeURIComponent(clean)}`
          : `https://twitch.tv/${encodeURIComponent(clean)}`;
    await WebBrowser.openBrowserAsync(url);
  }

  async function handleShareCard() {
    const msg = `${nickname} (${realName}) ${countryCodeToFlag(countryCode)} · ${badgeConfig.label}\n${primaryGame.full_name} · ${myTeam?.teamName ?? 'Free Agent'}\nK/D ${avgKd} · WR ${avgWinRate} · GamingHub`;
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
    { label: 'K/D', value: avgKd, tone: 'neutral' as const },
    { label: 'Win Rate', value: avgWinRate, tone: 'accent' as const },
    { label: 'Confiable', value: '100%', tone: 'success' as const },
    { label: 'Racha', value: `${coachProgress?.streakDays ?? 3}d`, tone: 'neutral' as const },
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
        {/* A. FULL-BLEED EDITORIAL ATMOSPHERIC BANNER (Option 3 + Option 1 minimal circular icon controls) */}
        <Pressable
          onPress={() => !visitorPreview && handlePickMedia('cover_banner')}
          style={styles.bannerWrap}>
          <Image
            source={bannerUri ? { uri: bannerUri } : DEFAULT_EDITORIAL_BANNER}
            style={styles.bannerImg}
            contentFit="cover"
          />
          {/* Subtle bottom darken veil into pure OLED #000000 */}
          <View style={styles.bannerBottomVeil} />

          {/* Top-right 3 Clean Circular Icon Actions (Zero floating text capsules) */}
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
              onPress={handleShareCard}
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

        {/* B-F, H. CLEAN EDITORIAL IDENTITY BLOCK (Zero Pill Soup, Zero Raw Emojis) */}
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
                  <AppIcon
                    name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }}
                    size={11}
                    color="#FFFFFF"
                  />
                </View>
              ) : null}
            </Pressable>

            {/* C. Prominent Crisp Rectangular Role/Pro Badge */}
            <View style={[styles.roleBadge, { backgroundColor: badgeConfig.bg }]}>
              <AppIcon name={badgeConfig.icon} size={14} color={badgeConfig.fg} />
              <Text style={[styles.roleBadgeText, { color: badgeConfig.fg }]}>
                {badgeConfig.label}
              </Text>
            </View>
          </View>

          {/* B. Barlow Condensed 40px Nickname + Real Name & Surname */}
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

          {/* D, E, F. Inline Metadata Line: Flag/Country · Team · Primary Game */}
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

          {/* H. Clean Inline Clickable Social Links (Zero Capsule Soup) */}
          <View style={styles.socialsInlineRow}>
            {socials.x ? (
              <Pressable
                onPress={() => handleOpenSocial('x', socials.x)}
                style={styles.socialLinkBtn}>
                <Text style={[styles.socialNetLabel, { color: theme.textMuted }]}>X</Text>
                <Text style={[styles.socialHandleText, { color: theme.text }]}>
                  @{socials.x.replace(/^@/, '')}
                </Text>
              </Pressable>
            ) : null}
            {socials.instagram ? (
              <Pressable
                onPress={() => handleOpenSocial('instagram', socials.instagram)}
                style={styles.socialLinkBtn}>
                <Text style={[styles.socialNetLabel, { color: theme.textMuted }]}>IG</Text>
                <Text style={[styles.socialHandleText, { color: theme.text }]}>
                  @{socials.instagram.replace(/^@/, '')}
                </Text>
              </Pressable>
            ) : null}
            {socials.discord ? (
              <Pressable
                onPress={() => handleOpenSocial('discord', socials.discord)}
                style={styles.socialLinkBtn}>
                <Text style={[styles.socialNetLabel, { color: theme.textMuted }]}>Discord</Text>
                <Text style={[styles.socialHandleText, { color: theme.text }]}>
                  {copiedSocial === 'discord' ? t('common.copied') : socials.discord}
                </Text>
              </Pressable>
            ) : null}
            {socials.twitch ? (
              <Pressable
                onPress={() => handleOpenSocial('twitch', socials.twitch)}
                style={styles.socialLinkBtn}>
                <Text style={[styles.socialNetLabel, { color: theme.textMuted }]}>Twitch</Text>
                <Text style={[styles.socialHandleText, { color: theme.text }]}>
                  {socials.twitch.replace(/^@/, '')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* 3. HORIZONTAL DIVIDER-SEPARATED STAT STRIP (Option 1 OLED + Option 3 Barlow Condensed) */}
        <StatStrip items={statItems} />

        {/* ACTIVE SETUP EDGE-TO-EDGE ROW */}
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

        {/* G. CONNECTED GAMING ACCOUNTS (Edge-to-Edge Hairline List, opens real profiles) */}
        <View style={[styles.sectionBlock, { borderBottomColor: theme.separator }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.edgeLabel, { color: theme.textSecondary }]}>
              {t('profile.connectedAccounts')}
            </Text>
            {!visitorPreview ? (
              <Pressable onPress={() => setSettingsOpen(true)} hitSlop={8}>
                <Text style={[styles.inlineActionText, { color: theme.accentBright }]}>
                  + {t('scrims.connectAccount')}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {linkedAccounts.length === 0 ? (
            <Pressable
              onPress={() => !visitorPreview && setSettingsOpen(true)}
              style={({ pressed }) => [
                styles.accountHairlineRow,
                { borderTopColor: theme.separator },
                pressed && { backgroundColor: theme.backgroundElement },
              ]}>
              <Text style={[styles.edgeMutedValue, { color: theme.textSecondary }]}>
                {t('profile.connectAccountsCta')}
              </Text>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={16}
                color={theme.textMuted}
              />
            </Pressable>
          ) : (
            linkedAccounts.map((acc) => {
              const meta = PLATFORM_META[acc.platform];
              return (
                <Pressable
                  key={acc.platform}
                  onPress={() => handleOpenAccountProfile(acc)}
                  style={({ pressed }) => [
                    styles.accountHairlineRow,
                    { borderTopColor: theme.separator },
                    pressed && { backgroundColor: theme.backgroundElement },
                  ]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.accountNameLine}>
                      <View style={[styles.platformDot, { backgroundColor: meta.color }]} />
                      <Text style={[styles.accountPlatformName, { color: theme.text }]}>
                        {meta.label}
                      </Text>
                      <Text style={[styles.accountHandleMono, { color: theme.textSecondary }]}>
                        {acc.handle}
                      </Text>
                    </View>
                    <Text style={[styles.accountSubMeta, { color: theme.textMuted }]}>
                      {acc.rank_label} · K/D {acc.kd_ratio.toFixed(2)} · WR {acc.win_rate_pct}%
                    </Text>
                  </View>
                  <AppIcon
                    name={{ ios: 'arrow.up.right', android: 'open_in_new', web: 'open_in_new' }}
                    size={16}
                    color={theme.textSecondary}
                  />
                </Pressable>
              );
            })
          )}
        </View>

        {/* 4. FAVORITE GAMES EDGE-TO-EDGE ROW */}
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

        {/* WIDGETS & MATCH NOTIFICATIONS HUB ROW */}
        {!visitorPreview ? (
          <Pressable
            onPress={() => setWidgetsModalOpen(true)}
            style={({ pressed }) => [
              styles.edgeRow,
              { borderBottomColor: theme.separator },
              pressed && { backgroundColor: theme.backgroundElement },
            ]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.settingsRowTitle, { color: theme.text }]}>
                Widgets y Notificaciones
              </Text>
              <Text style={[styles.settingsRowSub, { color: theme.textMuted }]}>
                {`Widget ${onboardingState.notificationPrefs.widgetSize} · ${onboardingState.notificationPrefs.antiSpoilerMode ? 'Anti-Spoiler activo' : 'Alertas en vivo activas'}`}
              </Text>
            </View>
            <AppIcon
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={16}
              color={theme.textMuted}
            />
          </Pressable>
        ) : null}

        {/* 2. SINGLE CONSOLIDATED APP SETTINGS & LEGAL ROW */}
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
                {`${t('profile.languageTitle')} · ${t('profile.connectedAccounts')} · Pro · ${t('profile.privacy')}`}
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

      {/* Consolidated App Settings + Account + Legal Modal */}
      <AppSettingsModal
        visible={settingsOpen}
        games={games}
        isPro={isPro}
        onClose={() => setSettingsOpen(false)}
        onOpenPaywall={() => {
          setSettingsOpen(false);
          setPaywallOpen(true);
        }}
        onDeleteAccount={confirmDeleteAccount}
        deletingAccount={deleteAccountMutation.isPending}
      />

      {/* Widgets & Match Notifications Hub Modal */}
      <WidgetsAndNotificationsModal
        visible={widgetsModalOpen}
        onClose={() => setWidgetsModalOpen(false)}
      />

      {/* Favorite Games Quick Editor Modal */}
      <Modal
        visible={favGamesOpen}
        animationType="slide"
        onRequestClose={() => setFavGamesOpen(false)}>
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
          <ScrollView contentContainerStyle={styles.favModalContent}>
            <View style={styles.favModalTop}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {t('profile.favoriteGamesTitle')}
              </Text>
              <Pressable onPress={() => setFavGamesOpen(false)}>
                <Text style={[styles.inlineActionText, { color: theme.accentBright }]}>
                  {t('common.cancel')}
                </Text>
              </Pressable>
            </View>
            <View style={styles.wrapRow}>
              {games.map((g) => {
                const selected = onboardingState.favoriteGameSlugs.includes(g.slug);
                return (
                  <Pressable
                    key={g.id}
                    onPress={() => handleToggleFavGame(g.slug)}
                    style={[
                      styles.favSelectBtn,
                      {
                        backgroundColor: selected ? theme.text : theme.backgroundCard,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.favSelectText,
                        { color: selected ? '#000000' : theme.textSecondary },
                      ]}>
                      {g.full_name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <ActionPill label={t('common.save')} onPress={() => setFavGamesOpen(false)} />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* GamingHub Pro Paywall Modal */}
      <ProPaywallModal
        visible={paywallOpen}
        isProActive={isPro}
        isToggling={toggleProMutation.isPending}
        onClose={() => setPaywallOpen(false)}
        onToggleSandboxPro={() => {
          if (!accessToken) {
            Alert.alert('GamingHub Pro', 'Inicia sesión en Configuración para activar GamingHub Pro.');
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
    borderBottomWidth: 1,
  },
  previewBannerText: { fontSize: 12, fontWeight: '700' },

  bannerWrap: {
    width: '100%',
    height: 168,
    position: 'relative',
    backgroundColor: '#0A0B0E',
    overflow: 'hidden',
  },
  bannerImg: { width: '100%', height: '100%' },
  bannerBottomVeil: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 76,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  bannerTopRight: {
    position: 'absolute',
    top: 12,
    right: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  identityBlock: {
    paddingHorizontal: Spacing.three,
    paddingBottom: 18,
    gap: 8,
  },
  avatarAndBadgeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: -38,
    marginBottom: 4,
  },
  avatarFrame: {
    width: 78,
    height: 78,
    borderRadius: Radius.md,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarImg: {
    width: 70,
    height: 70,
    borderRadius: Radius.xs,
  },
  avatarInitials: {
    fontFamily: DisplayFont.bold,
    fontSize: 32,
  },
  avatarCamDot: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.xs,
  },
  roleBadgeText: {
    fontFamily: DisplayFont.bold,
    fontSize: 13,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },

  nameBaselineRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    flexWrap: 'wrap',
  },
  nicknameHero: {
    fontFamily: DisplayFont.bold,
    fontSize: 40,
    lineHeight: 42,
    letterSpacing: -0.4,
    textTransform: 'uppercase',
  },
  realNameText: {
    fontSize: 15,
    fontWeight: '500',
  },

  metaInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaStrong: { fontSize: 13, fontWeight: '600' },
  metaNormal: { fontSize: 13, fontWeight: '500' },
  metaSep: { fontSize: 13 },
  metaGameWrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaGameDot: { width: 6, height: 6, borderRadius: 3 },

  bioText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 2,
  },

  socialsInlineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginTop: 4,
  },
  socialLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  socialNetLabel: { fontSize: 12, fontWeight: '600' },
  socialHandleText: { fontSize: 13, fontWeight: '600' },

  edgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 15,
    borderBottomWidth: 1,
    gap: 12,
  },
  edgeLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  edgeValue: {
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  edgeMutedValue: {
    fontSize: 14,
    fontWeight: '400',
  },

  sectionBlock: {
    borderBottomWidth: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: 16,
    paddingBottom: 10,
  },
  inlineActionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  accountHairlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 13,
    borderTopWidth: 1,
    gap: 12,
  },
  accountNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  platformDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  accountPlatformName: { fontSize: 14, fontWeight: '600' },
  accountHandleMono: { fontSize: 13, fontWeight: '500' },
  accountSubMeta: { fontSize: 12, paddingLeft: 14, fontVariant: ['tabular-nums'] },

  settingsRowTitle: { fontSize: 15, fontWeight: '500' },
  settingsRowSub: { fontSize: 12 },

  favModalContent: { padding: Spacing.four, gap: Spacing.three, paddingBottom: 48 },
  favModalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 28,
    textTransform: 'uppercase',
  },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  favSelectBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  favSelectText: { fontSize: 13, fontWeight: '600' },
});
