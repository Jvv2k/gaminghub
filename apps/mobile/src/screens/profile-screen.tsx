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
import {
  ActionPill,
  AthetiksCard,
  GameBadge,
  MetricTile,
} from '@/components/athetiks/ui-primitives';
import { AppSettingsModal } from '@/components/profile/app-settings-modal';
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

const PLATFORM_META: Record<
  GamingPlatformId,
  { abbr: string; color: string; buildUrl: (handle: string) => string | null }
> = {
  riot: {
    abbr: 'RIOT',
    color: '#FF4655',
    buildUrl: (h) => `https://tracker.gg/valorant/profile/riot/${encodeURIComponent(h)}/overview`,
  },
  steam: {
    abbr: 'STEAM',
    color: '#38BDF8',
    buildUrl: (h) =>
      /^\d{15,20}$/.test(h)
        ? `https://steamcommunity.com/profiles/${encodeURIComponent(h)}`
        : `https://steamcommunity.com/id/${encodeURIComponent(h)}`,
  },
  epic: {
    abbr: 'FORTNITE',
    color: '#A855F7',
    buildUrl: (h) => `https://fortnitetracker.com/profile/all/${encodeURIComponent(h)}`,
  },
  battlenet: {
    abbr: 'BNET',
    color: '#0EA5E9',
    buildUrl: (h) =>
      `https://overwatch.blizzard.com/en-us/search/?q=${encodeURIComponent(h)}`,
  },
  xbox: {
    abbr: 'XBOX',
    color: '#22C55E',
    buildUrl: (h) => `https://www.xbox.com/play/user/${encodeURIComponent(h)}`,
  },
  playstation: {
    abbr: 'PSN',
    color: '#3B82F6',
    buildUrl: (h) => `https://psnprofiles.com/${encodeURIComponent(h)}`,
  },
  discord: {
    abbr: 'DISCORD',
    color: '#5865F2',
    buildUrl: () => null,
  },
};

function countryCodeToFlag(code?: string | null): string {
  if (!code || code.length !== 2) return '🇲🇽';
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
  const badgeStyle = useMemo(() => {
    switch (badgeKey) {
      case 'developer':
        return {
          label: `⚡ ${t('profile.badgeDeveloper')}`,
          bg: 'rgba(255, 90, 54, 0.18)',
          border: '#FF5A36',
          fg: '#FF8F78',
        };
      case 'pro_player':
        return {
          label: `✓ ${t('profile.badgeProPlayer')}`,
          bg: theme.proSoft,
          border: theme.pro,
          fg: theme.pro,
        };
      case 'pro_member':
        return {
          label: `★ ${t('profile.badgeProMember')}`,
          bg: theme.proSoft,
          border: theme.proBorder,
          fg: theme.pro,
        };
      default:
        return {
          label: t('profile.badgeCompetitive'),
          bg: theme.backgroundElevated,
          border: theme.border,
          fg: theme.textSecondary,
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

  // Unified Player Stats (from linked accounts + scrimmage stats)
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
    const msg = `🎮 ${nickname} (${realName}) ${countryCodeToFlag(countryCode)} · ${badgeStyle.label}\nJuego principal: ${primaryGame.full_name} · Equipo: ${myTeam?.teamName ?? 'Free Agent'}\nK/D ${avgKd} · Win Rate ${avgWinRate} · Mira mi setup y stats en GamingHub`;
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

  const unlockedBadges = [
    badgeKey === 'developer' ? '⚡ Fundador / Dev' : '🎮 Competidor',
    `🔥 Racha ${coachProgress?.streakDays ?? 3}d`,
    '✓ 100% Confiable',
    activeSetup ? '🎯 Creador de Setups' : null,
    linkedAccounts.length > 0 ? `🔗 ${linkedAccounts.length} Cuentas` : null,
  ].filter((x): x is string => Boolean(x));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={profileQuery.isRefetching}
            onRefresh={() => {
              if (accessToken) profileQuery.refetch();
              gamesQuery.refetch();
            }}
            tintColor={theme.accent}
          />
        }>
        {/* A. IMMERSIVE BANNER + FLOATING TOP BAR */}
        <View style={styles.bannerWrap}>
          {bannerUri ? (
            <Image source={{ uri: bannerUri }} style={styles.bannerImg} contentFit="cover" />
          ) : (
            <View style={[styles.bannerFallback, { backgroundColor: '#141720' }]}>
              <View
                style={[styles.bannerGlow, { backgroundColor: gameAccent, opacity: 0.25 }]}
              />
              <View
                style={[styles.bannerStripe, { backgroundColor: gameAccent, opacity: 0.9 }]}
              />
              <Text style={styles.bannerWatermark}>
                {(myTeam?.teamTag || nickname).toUpperCase().slice(0, 6)}
              </Text>
            </View>
          )}

          {/* Top Action Bar over Banner */}
          <View style={styles.bannerTopActions}>
            <View style={styles.bannerLeftActions}>
              <Pressable
                onPress={() => {
                  setVisitorPreview((p) => !p);
                  Haptics.selectionAsync().catch(() => {});
                }}
                style={[
                  styles.glassPill,
                  visitorPreview && { borderColor: theme.accent, backgroundColor: 'rgba(255,90,54,0.28)' },
                ]}>
                <AppIcon
                  name={{ ios: 'eye.fill', android: 'visibility', web: 'visibility' }}
                  size={13}
                  color="#FFFFFF"
                />
                <Text style={styles.glassPillText}>
                  {visitorPreview ? t('profile.exitPreview') : t('profile.visitorPreview')}
                </Text>
              </Pressable>

              <Pressable onPress={handleShareCard} style={styles.glassPill}>
                <AppIcon
                  name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
                  size={13}
                  color="#FFFFFF"
                />
                <Text style={styles.glassPillText}>{t('profile.shareCard')}</Text>
              </Pressable>
            </View>

            {!visitorPreview ? (
              <Pressable
                onPress={() => setSettingsOpen(true)}
                hitSlop={8}
                style={styles.settingsGearBtn}>
                <AppIcon
                  name={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }}
                  size={18}
                  color="#FFFFFF"
                />
              </Pressable>
            ) : null}
          </View>

          {!visitorPreview ? (
            <Pressable
              onPress={() => handlePickMedia('cover_banner')}
              style={styles.bannerEditBtn}>
              <AppIcon
                name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }}
                size={13}
                color="#FFFFFF"
              />
              <Text style={styles.bannerEditText}>{t('profile.cover')}</Text>
            </Pressable>
          ) : null}
        </View>

        {/* B–F. OVERLAPPING AVATAR + PLAYER IDENTITY HEADER */}
        <View style={styles.identitySection}>
          <View style={styles.avatarAndBadgeRow}>
            <Pressable
              disabled={visitorPreview}
              onPress={() => handlePickMedia('avatar')}
              style={[styles.avatarOuter, { borderColor: theme.background }]}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} contentFit="cover" />
              ) : (
                <View style={[styles.avatarFallback, { backgroundColor: draft.avatarPresetColor || '#FF5A36' }]}>
                  <Text style={styles.avatarInitials}>
                    {nickname.slice(0, 2).toUpperCase()}
                  </Text>
                </View>
              )}
              {!visitorPreview ? (
                <View style={[styles.avatarCamDot, { backgroundColor: theme.accent }]}>
                  <AppIcon
                    name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }}
                    size={11}
                    color="#FFFFFF"
                  />
                </View>
              ) : null}
            </Pressable>

            {/* C. BIG PROMINENT ROLE/STATUS BADGE (e.g. DESARROLLADOR / PRO VERIFICADO) */}
            <View
              style={[
                styles.bigStatusBadge,
                { backgroundColor: badgeStyle.bg, borderColor: badgeStyle.border },
              ]}>
              <Text style={[styles.bigStatusBadgeText, { color: badgeStyle.fg }]}>
                {badgeStyle.label}
              </Text>
            </View>
          </View>

          {/* B. NICKNAME + REAL NAME & SURNAME */}
          <View style={styles.nameBlock}>
            <View style={styles.nickFlagRow}>
              <Text style={[styles.nicknameText, { color: theme.text }]}>{nickname}</Text>
              {/* E. COUNTRY FLAG */}
              <View
                style={[
                  styles.flagChip,
                  { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                ]}>
                <Text style={styles.flagEmoji}>{countryCodeToFlag(countryCode)}</Text>
                <Text style={[styles.flagCode, { color: theme.textSecondary }]}>
                  {countryCode.toUpperCase()}
                </Text>
              </View>
            </View>
            {realName ? (
              <Text style={[styles.realNameText, { color: theme.textSecondary }]}>{realName}</Text>
            ) : null}
          </View>

          {/* D. TEAM TAG + F. MAIN COMPETITIVE GAME */}
          <View style={styles.teamGameRow}>
            {myTeam?.teamName ? (
              <View
                style={[
                  styles.teamChip,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <View style={[styles.teamMiniTag, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.teamMiniTagText, { color: theme.accentBright }]}>
                    {myTeam.teamTag}
                  </Text>
                </View>
                <Text style={[styles.teamChipName, { color: theme.text }]}>{myTeam.teamName}</Text>
              </View>
            ) : null}

            <GameBadge name={primaryGame.full_name} slug={primaryGame.slug} />
          </View>

          {draft.bio ? (
            <Text style={[styles.bioText, { color: theme.textSecondary }]}>{draft.bio}</Text>
          ) : null}

          {/* H. SOCIAL LINKS (X, Instagram, Discord, Twitch) */}
          <View style={styles.socialsRow}>
            {socials.x ? (
              <Pressable
                onPress={() => handleOpenSocial('x', socials.x)}
                style={[
                  styles.socialChip,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <Text style={[styles.socialIconText, { color: theme.text }]}>𝕏</Text>
                <Text style={[styles.socialHandle, { color: theme.textSecondary }]}>
                  @{socials.x.replace(/^@/, '')}
                </Text>
              </Pressable>
            ) : null}
            {socials.instagram ? (
              <Pressable
                onPress={() => handleOpenSocial('instagram', socials.instagram)}
                style={[
                  styles.socialChip,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <Text style={[styles.socialIconText, { color: '#EC4899' }]}>IG</Text>
                <Text style={[styles.socialHandle, { color: theme.textSecondary }]}>
                  @{socials.instagram.replace(/^@/, '')}
                </Text>
              </Pressable>
            ) : null}
            {socials.discord ? (
              <Pressable
                onPress={() => handleOpenSocial('discord', socials.discord)}
                style={[
                  styles.socialChip,
                  {
                    backgroundColor: 'rgba(88, 101, 242, 0.14)',
                    borderColor: 'rgba(88, 101, 242, 0.4)',
                  },
                ]}>
                <Text style={[styles.socialIconText, { color: '#8EA1FF' }]}>DSC</Text>
                <Text style={[styles.socialHandle, { color: '#C5CEFF' }]}>
                  {copiedSocial === 'discord' ? `✓ ${t('common.copied')}` : socials.discord}
                </Text>
              </Pressable>
            ) : null}
            {socials.twitch ? (
              <Pressable
                onPress={() => handleOpenSocial('twitch', socials.twitch)}
                style={[
                  styles.socialChip,
                  {
                    backgroundColor: 'rgba(145, 70, 255, 0.14)',
                    borderColor: 'rgba(145, 70, 255, 0.4)',
                  },
                ]}>
                <Text style={[styles.socialIconText, { color: '#C084FC' }]}>TTV</Text>
                <Text style={[styles.socialHandle, { color: '#D8B4FE' }]}>
                  {socials.twitch}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.bodyStack}>
          {/* G. CLICKABLE CONNECTED GAMING ACCOUNTS (opens real platform profile!) */}
          <AthetiksCard style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                {t('profile.connectedAccounts')}
              </Text>
              {!visitorPreview ? (
                <Pressable onPress={() => setSettingsOpen(true)}>
                  <Text style={[styles.linkAction, { color: theme.accentBright }]}>
                    + {t('scrims.connectAccount')}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {linkedAccounts.length === 0 ? (
              <Pressable
                onPress={() => !visitorPreview && setSettingsOpen(true)}
                style={[
                  styles.emptyConnectBar,
                  { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                ]}>
                <Text style={[styles.emptyConnectText, { color: theme.textSecondary }]}>
                  {t('profile.connectAccountsCta')}
                </Text>
                <AppIcon
                  name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                  size={14}
                  color={theme.accentBright}
                />
              </Pressable>
            ) : (
              <View style={styles.accountsList}>
                {linkedAccounts.map((acc) => {
                  const meta = PLATFORM_META[acc.platform];
                  return (
                    <Pressable
                      key={acc.platform}
                      onPress={() => handleOpenAccountProfile(acc)}
                      style={[
                        styles.accountRow,
                        { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                      ]}>
                      <View
                        style={[
                          styles.platPill,
                          { backgroundColor: `${meta.color}22`, borderColor: `${meta.color}66` },
                        ]}>
                        <Text style={[styles.platPillText, { color: meta.color }]}>
                          {meta.abbr}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.accountHandle, { color: theme.text }]}>
                          {acc.handle}
                        </Text>
                        <Text style={[styles.accountMeta, { color: theme.textMuted }]}>
                          {acc.rank_label} · K/D {acc.kd_ratio.toFixed(2)} · WR {acc.win_rate_pct}%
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
            )}
          </AthetiksCard>

          {/* 3. PLAYER STATS */}
          <View style={styles.statsSection}>
            <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
              {t('profile.statsTitle')}
            </Text>
            <View style={styles.kpiRow}>
              <MetricTile label="K/D" value={avgKd} tone="accent" />
              <MetricTile label="Win Rate" value={avgWinRate} tone="success" />
            </View>
            <View style={styles.kpiRow}>
              <MetricTile label="Confiable" value="100%" />
              <MetricTile
                label="Racha"
                value={`🔥 ${coachProgress?.streakDays ?? 3}d`}
                tone="pro"
              />
            </View>
          </View>

          {/* ACTIVE SETUP SPOTLIGHT (connects Pestaña 2!) */}
          <AthetiksCard style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                {t('profile.activeSetupTitle')}
              </Text>
              <Pressable onPress={() => router.push('/settings-hub')}>
                <Text style={[styles.linkAction, { color: theme.accentBright }]}>Setups ›</Text>
              </Pressable>
            </View>
            {activeSetup ? (
              <View
                style={[
                  styles.setupSpotlightBox,
                  { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                ]}>
                <Text style={[styles.accountHandle, { color: theme.text }]}>
                  {activeSetup.preset_title}
                </Text>
                <Text style={[styles.accountMeta, { color: theme.accentBright }]}>
                  DPI {activeSetup.mouse_dots_per_inch ?? '—'} · eDPI{' '}
                  {activeSetup.effective_dots_per_inch ?? '—'} ·{' '}
                  {activeSetup.game?.full_name ?? primaryGame.full_name}
                </Text>
                {activeSetup.peripherals_configuration?.mouse ||
                activeSetup.peripherals_configuration?.keyboard ? (
                  <Text style={[styles.accountMeta, { color: theme.textMuted }]}>
                    {[
                      activeSetup.peripherals_configuration?.mouse,
                      activeSetup.peripherals_configuration?.keyboard,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                ) : null}
              </View>
            ) : (
              <Text style={[styles.accountMeta, { color: theme.textMuted }]}>
                {t('profile.noSetupHint')}
              </Text>
            )}
          </AthetiksCard>

          {/* 4. FAVORITE GAMES */}
          <AthetiksCard style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                {t('profile.favoriteGamesTitle')} ({favoriteGamesList.length})
              </Text>
              {!visitorPreview ? (
                <Pressable onPress={() => setFavGamesOpen(true)}>
                  <Text style={[styles.linkAction, { color: theme.accentBright }]}>
                    {t('profile.editGames')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.wrapRow}>
              {favoriteGamesList.map((g) => (
                <GameBadge key={g.slug} name={g.full_name} slug={g.slug} />
              ))}
            </View>
          </AthetiksCard>

          {/* 5. BADGES SHOWCASE */}
          <AthetiksCard style={styles.card}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {t('profile.badgesTitle')}
            </Text>
            <View style={styles.wrapRow}>
              {unlockedBadges.map((b) => (
                <View
                  key={b}
                  style={[
                    styles.achievementPill,
                    { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                  ]}>
                  <Text style={[styles.achievementText, { color: theme.textSecondary }]}>{b}</Text>
                </View>
              ))}
            </View>
          </AthetiksCard>

          {/* 2. SINGLE CONSOLIDATED APP SETTINGS & LEGAL ENTRY */}
          {!visitorPreview ? (
            <Pressable
              onPress={() => setSettingsOpen(true)}
              style={[
                styles.settingsEntryCard,
                { backgroundColor: theme.backgroundCard, borderColor: theme.border },
              ]}>
              <View style={[styles.gearIconWrap, { backgroundColor: theme.backgroundElevated }]}>
                <AppIcon
                  name={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }}
                  size={17}
                  color={theme.accentBright}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.accountHandle, { color: theme.text }]}>
                  {t('profile.openAppSettings')}
                </Text>
                <Text style={[styles.accountMeta, { color: theme.textMuted }]}>
                  Editar perfil · Idioma · Cuentas · Pro · Privacidad
                </Text>
              </View>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={15}
                color={theme.textMuted}
              />
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      {/* Consolidated App Settings & Legal Modal */}
      <AppSettingsModal
        visible={settingsOpen}
        games={games}
        isPro={isPro}
        onClose={() => setSettingsOpen(false)}
        onOpenPaywall={() => setPaywallOpen(true)}
        onDeleteAccount={confirmDeleteAccount}
        deletingAccount={deleteAccountMutation.isPending}
      />

      {/* Favorite Games Editor Modal */}
      <Modal
        visible={favGamesOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setFavGamesOpen(false)}>
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
          <ScrollView contentContainerStyle={styles.favModalContent}>
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {t('profile.favoriteGamesTitle')}
              </Text>
              <Pressable onPress={() => setFavGamesOpen(false)}>
                <Text style={[styles.linkAction, { color: theme.accentBright }]}>
                  {t('common.save')}
                </Text>
              </Pressable>
            </View>
            <View style={styles.wrapRow}>
              {games.map((g) => {
                const selected = (onboardingState.favoriteGameSlugs ?? []).includes(g.slug);
                return (
                  <Pressable
                    key={g.id}
                    onPress={() => handleToggleFavGame(g.slug)}
                    style={[
                      styles.favSelectPill,
                      {
                        backgroundColor: selected ? theme.accent : theme.backgroundCard,
                        borderColor: selected ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.favSelectText,
                        { color: selected ? theme.accentContrast : theme.textSecondary },
                      ]}>
                      {selected ? '✓ ' : ''}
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

  bannerWrap: {
    height: 148,
    position: 'relative',
    overflow: 'hidden',
  },
  bannerImg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  bannerFallback: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  bannerGlow: {
    position: 'absolute',
    top: -40,
    right: -20,
    width: 260,
    height: 220,
    borderRadius: 130,
  },
  bannerStripe: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3 },
  bannerWatermark: {
    position: 'absolute',
    right: 16,
    bottom: 10,
    fontFamily: DisplayFont.bold,
    fontSize: 58,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.06)',
    letterSpacing: 4,
  },
  bannerTopActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  bannerLeftActions: { flexDirection: 'row', gap: 7 },
  glassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(12, 14, 19, 0.72)',
    borderColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  glassPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  settingsGearBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(12, 14, 19, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerEditBtn: {
    position: 'absolute',
    right: 12,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(12, 14, 19, 0.76)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  bannerEditText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },

  identitySection: {
    paddingHorizontal: Spacing.three,
    marginTop: -40,
    gap: 9,
    marginBottom: Spacing.three,
  },
  avatarAndBadgeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  avatarOuter: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 4,
    position: 'relative',
  },
  avatarImg: { width: '100%', height: '100%', borderRadius: 40 },
  avatarFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: DisplayFont.bold,
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  avatarCamDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigStatusBadge: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    marginBottom: 4,
  },
  bigStatusBadgeText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },

  nameBlock: { gap: 2 },
  nickFlagRow: { flexDirection: 'row', alignItems: 'center', gap: 9, flexWrap: 'wrap' },
  nicknameText: {
    fontFamily: DisplayFont.bold,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  flagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  flagEmoji: { fontSize: 14 },
  flagCode: { fontSize: 11, fontWeight: '800' },
  realNameText: { fontSize: 15, fontWeight: '600' },

  teamGameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  teamChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  teamMiniTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.sm },
  teamMiniTagText: { fontSize: 10, fontWeight: '900' },
  teamChipName: { fontSize: 12, fontWeight: '700', paddingRight: 4 },
  bioText: { fontSize: 13, lineHeight: 19 },

  socialsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 2 },
  socialChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  socialIconText: { fontSize: 11, fontWeight: '900' },
  socialHandle: { fontSize: 11, fontWeight: '700' },

  bodyStack: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  card: { padding: Spacing.three, gap: 10 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  linkAction: { fontSize: 12, fontWeight: '800' },
  sectionEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },

  emptyConnectBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  emptyConnectText: { fontSize: 12, fontWeight: '600', flex: 1 },
  accountsList: { gap: 8 },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  platPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    borderWidth: 1,
    minWidth: 56,
    alignItems: 'center',
  },
  platPillText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.4 },
  accountHandle: { fontSize: 13, fontWeight: '800' },
  accountMeta: { fontSize: 11, fontWeight: '600' },

  statsSection: { gap: 8 },
  kpiRow: { flexDirection: 'row', gap: 8 },

  setupSpotlightBox: {
    padding: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 3,
  },

  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  achievementPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  achievementText: { fontSize: 11, fontWeight: '700' },

  settingsEntryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  gearIconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },

  favModalContent: { padding: Spacing.four, gap: Spacing.three, paddingBottom: 48 },
  modalTitle: { fontFamily: DisplayFont.bold, fontSize: 22, fontWeight: '800' },
  favSelectPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  favSelectText: { fontSize: 12, fontWeight: '700' },
});
