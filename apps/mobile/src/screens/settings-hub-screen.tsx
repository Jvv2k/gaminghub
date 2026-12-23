import {
  calculateCentimetersPerFullRotation,
  calculateEffectiveDotsPerInch,
  type InputDeviceType,
} from '@gaminghub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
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
import { PresetListSkeleton } from '@/components/athetiks/editorial-skeleton';
import { PlayerAvatar, TeamCrest } from '@/components/athetiks/team-crest';
import {
  ActionPill,
  AthetiksCard,
  GameBadge,
  ProBadge,
  SectionHeader,
  UnderlineTabs,
} from '@/components/athetiks/ui-primitives';
import { SetupDetailModal } from '@/components/setups/setup-detail-modal';
import {
  PRO_COMPETITIVE_KEYBOARDS,
  PRO_COMPETITIVE_MICE,
} from '@/constants/competitive-peripherals';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { useOnboarding } from '@/providers/onboarding-provider';
import { gamingHubApi, type SettingPresetRecord } from '@/services/api';

const FREE_SETUP_LIMIT = 10;

function countryCodeToFlag(code?: string | null): string {
  if (!code || code.length !== 2) return '';
  const upper = code.toUpperCase();
  const points = [...upper].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65);
  return String.fromCodePoint(...points);
}

const VALID_POLLING_RATES = [125, 250, 500, 1000, 2000, 4000, 8000] as const;
type ValidPollingRate = (typeof VALID_POLLING_RATES)[number];

function normalizePollingRate(raw: string): ValidPollingRate {
  const num = Number(raw);
  const found = VALID_POLLING_RATES.find((v) => v === num);
  return found ?? 1000;
}

function parseResolution(raw: string): { w: number | null; h: number | null } {
  const parts = raw.toLowerCase().split('x').map((n) => Number(n.trim()));
  if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
    return { w: parts[0], h: parts[1] };
  }
  return { w: 1920, h: 1080 };
}

export function SettingsHubScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { accessToken, user } = useAuth();
  const {
    state: onboardingState,
    isDeveloper,
    addLocalSetup,
    removeLocalSetup,
    updateProfileDraft,
  } = useOnboarding();

  const [tab, setTab] = useState<'pro' | 'community'>('pro');
  const [communityFilter, setCommunityFilter] = useState<'all' | 'mine'>('all');
  const [selectedGameSlug, setSelectedGameSlug] = useState<string | undefined>(undefined);
  const [searchText, setSearchText] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<SettingPresetRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [proLimitOpen, setProLimitOpen] = useState(false);

  // Create Setup Form State
  const [formGameSlug, setFormGameSlug] = useState<string>('valorant');
  const [presetTitle, setPresetTitle] = useState('');
  const [publishPublic, setPublishPublic] = useState(true);
  const [inputDevice, setInputDevice] = useState<InputDeviceType>('mouse_and_keyboard');
  const [dpiText, setDpiText] = useState('800');
  const [sensText, setSensText] = useState('0.35');
  const [pollingHzText, setPollingHzText] = useState('4000');
  const [crosshairCode, setCrosshairCode] = useState('');
  const [resolutionText, setResolutionText] = useState('1920x1080');
  const [aspectText, setAspectText] = useState('16:9 Native');
  const [refreshHzText, setRefreshHzText] = useState('240');
  const [mouseModel, setMouseModel] = useState('');
  const [keyboardModel, setKeyboardModel] = useState('');
  const [peripheralPickerKind, setPeripheralPickerKind] = useState<'mouse' | 'keyboard' | null>(null);
  const [peripheralSearch, setPeripheralSearch] = useState('');
  const [controllerDeadzone, setControllerDeadzone] = useState('0.05');
  const [cameraFov, setCameraFov] = useState('110');

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
  });

  const proPresetsQuery = useQuery({
    queryKey: ['setups-pro', selectedGameSlug, searchText],
    queryFn: () =>
      gamingHubApi.getPublicPresets({
        scope: 'pro',
        gameSlug: selectedGameSlug,
        search: searchText,
      }),
    enabled: tab === 'pro',
  });

  const communityPresetsQuery = useQuery({
    queryKey: ['setups-community', selectedGameSlug, searchText],
    queryFn: () =>
      gamingHubApi.getPublicPresets({
        scope: 'community',
        gameSlug: selectedGameSlug,
        search: searchText,
      }),
    enabled: tab === 'community',
  });

  const myPresetsQuery = useQuery({
    queryKey: ['my-presets', user?.id],
    queryFn: () => gamingHubApi.getMyPresets(accessToken!),
    enabled: Boolean(accessToken),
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

  const activeGameForForm = useMemo(
    () => sortedGames.find((g) => g.slug === formGameSlug) ?? sortedGames[0],
    [sortedGames, formGameSlug],
  );

  // Combine cloud setups (if logged in) + local guest setups
  const myOwnedSetups = useMemo(() => {
    const cloud = myPresetsQuery.data?.presets ?? [];
    const local = onboardingState.localSetups ?? [];
    return accessToken ? cloud : local;
  }, [accessToken, myPresetsQuery.data?.presets, onboardingState.localSetups]);

  const isProMember = Boolean(myPresetsQuery.data?.quota?.is_pro) || isDeveloper;
  const usedSetupCount = accessToken
    ? (myPresetsQuery.data?.quota?.used ?? myOwnedSetups.length)
    : myOwnedSetups.length;
  const setupLimit = myPresetsQuery.data?.quota?.limit ?? FREE_SETUP_LIMIT;
  const reachedFreeLimit = !isProMember && usedSetupCount >= setupLimit;

  const liveEdpiPreview = useMemo(() => {
    const dpi = Number(dpiText);
    const sens = Number(sensText);
    if (dpi > 0 && sens > 0) {
      const edpi = calculateEffectiveDotsPerInch(dpi, sens);
      const yaw = activeGameForForm?.slug === 'counter-strike-2' ? 0.022 : 0.07;
      const cm360 = calculateCentimetersPerFullRotation(dpi, sens, yaw);
      return { edpi, cm360 };
    }
    return null;
  }, [dpiText, sensText, activeGameForForm?.slug]);

  function openCreateModal() {
    if (reachedFreeLimit) {
      setProLimitOpen(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    if (selectedGameSlug) {
      setFormGameSlug(selectedGameSlug);
    }
    setCreateOpen(true);
  }

  const createPresetMutation = useMutation({
    mutationFn: async () => {
      if (!activeGameForForm) throw new Error('Select a game first.');
      if (reachedFreeLimit) {
        setCreateOpen(false);
        setProLimitOpen(true);
        throw new Error('FREE_LIMIT');
      }

      const isKbm = inputDevice === 'mouse_and_keyboard';
      const { w, h } = parseResolution(resolutionText);
      const dpiVal = isKbm ? Number(dpiText) || 800 : null;
      const sensVal = isKbm ? Number(sensText) || 0.35 : null;
      const edpiVal =
        dpiVal && sensVal ? calculateEffectiveDotsPerInch(dpiVal, sensVal) : null;

      const peripherals: Record<string, string> = {};
      if (mouseModel.trim()) peripherals.mouse = mouseModel.trim();
      if (keyboardModel.trim()) peripherals.keyboard = keyboardModel.trim();

      if (peripherals.mouse || peripherals.keyboard) {
        updateProfileDraft({
          peripherals: {
            mouse: peripherals.mouse || onboardingState.profileDraft.peripherals?.mouse || '',
            keyboard:
              peripherals.keyboard || onboardingState.profileDraft.peripherals?.keyboard || '',
          },
        }).catch(() => {});
      }

      if (!accessToken) {
        const localRecord: SettingPresetRecord = {
          id: `local-setup-${Date.now()}`,
          preset_title: presetTitle.trim() || `${activeGameForForm.full_name} Setup`,
          preset_description: `${publishPublic ? 'Comunidad' : 'Privado'} · ${aspectText}`,
          visibility_scope: publishPublic ? 'public' : 'private',
          is_active_for_game: true,
          is_pro_verified: false,
          source_kind: 'community',
          input_device_type: inputDevice,
          mouse_dots_per_inch: dpiVal,
          in_game_sensitivity: sensVal,
          scoped_sensitivity_multiplier: 1.0,
          effective_dots_per_inch: edpiVal,
          polling_rate_hertz: normalizePollingRate(pollingHzText),
          resolution_width_pixels: w,
          resolution_height_pixels: h,
          aspect_ratio_label: aspectText.trim() || '16:9 Native',
          display_refresh_rate_hertz: Number(refreshHzText) || 240,
          frames_per_second_limit: 0,
          field_of_view_degrees: Number(cameraFov) || 103,
          crosshair_share_code: crosshairCode.trim() || null,
          controller_settings_configuration: !isKbm
            ? { controller_deadzone: Number(controllerDeadzone) || 0.05 }
            : {},
          camera_and_game_specific_configuration: activeGameForForm.supports_camera_settings
            ? { camera_fov: Number(cameraFov) || 110 }
            : { raw_input_buffer: 'On' },
          video_settings_configuration: {
            display_mode: 'Fullscreen',
            texture_quality: 'Low',
            shadows: 'Off',
            nvidia_reflex: 'On + Boost',
          },
          peripherals_configuration: peripherals,
          author_display_name: onboardingState.profileDraft.nickname || 'Tú',
          author_rank: 'Comunidad',
          author_country_code: 'MX',
          likes_count: 1,
          clones_count: 0,
          game: {
            id: activeGameForForm.id,
            slug: activeGameForForm.slug,
            full_name: activeGameForForm.full_name,
          },
          esports_player: null,
        };
        await addLocalSetup(localRecord);
        return localRecord;
      }

      const res = await gamingHubApi.createPreset(accessToken, {
        game_id: activeGameForForm.id,
        preset_title: presetTitle.trim() || `${activeGameForForm.full_name} Setup`,
        visibility_scope: publishPublic ? 'public' : 'private',
        is_active_for_game: true,
        input_device_type: inputDevice,
        mouse_dots_per_inch: dpiVal,
        in_game_sensitivity: sensVal,
        polling_rate_hertz: normalizePollingRate(pollingHzText),
        resolution_width_pixels: w,
        resolution_height_pixels: h,
        aspect_ratio_label: aspectText.trim() || '16:9 Native',
        display_refresh_rate_hertz: Number(refreshHzText) || 240,
        field_of_view_degrees: Number(cameraFov) || null,
        crosshair_share_code: crosshairCode.trim() || null,
        controller_settings_configuration: !isKbm
          ? { deadzone: Number(controllerDeadzone) || 0.05 }
          : {},
        camera_and_game_specific_configuration: activeGameForForm.supports_camera_settings
          ? { camera_fov: Number(cameraFov) || 110 }
          : {},
        video_settings_configuration: {
          display_mode: 'Fullscreen',
          texture_quality: 'Low',
          shadows: 'Off',
          nvidia_reflex: 'On + Boost',
        },
        peripherals_configuration: peripherals,
      });
      return res.preset;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-presets'] });
      queryClient.invalidateQueries({ queryKey: ['setups-community'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCreateOpen(false);
      setPresetTitle('');
      setCrosshairCode('');
      setTab('community');
      setCommunityFilter('mine');
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Error';
      if (msg === 'FREE_LIMIT' || msg.includes('10 setups')) {
        setCreateOpen(false);
        setProLimitOpen(true);
        return;
      }
      Alert.alert('Error', msg);
    },
  });

  const clonePresetMutation = useMutation({
    mutationFn: async (preset: SettingPresetRecord) => {
      if (reachedFreeLimit) {
        setSelectedPreset(null);
        setProLimitOpen(true);
        throw new Error('FREE_LIMIT');
      }
      if (!accessToken) {
        const cloned: SettingPresetRecord = {
          ...preset,
          id: `local-clone-${Date.now()}`,
          preset_title: `${preset.preset_title} (Copy)`,
          visibility_scope: 'private',
          source_kind: 'community',
          is_pro_verified: false,
          author_display_name: onboardingState.profileDraft.nickname || 'Tú',
          esports_player: null,
        };
        await addLocalSetup(cloned);
        return cloned;
      }
      const res = await gamingHubApi.clonePreset(accessToken, preset.id);
      return res.preset;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-presets'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setSelectedPreset(null);
      setTab('community');
      setCommunityFilter('mine');
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Error';
      if (msg === 'FREE_LIMIT' || msg.includes('10 setups')) {
        setSelectedPreset(null);
        setProLimitOpen(true);
        return;
      }
      Alert.alert('Error', msg);
    },
  });

  const deletePresetMutation = useMutation({
    mutationFn: async (preset: SettingPresetRecord) => {
      if (!accessToken || preset.id.startsWith('local-')) {
        await removeLocalSetup(preset.id);
        return;
      }
      await gamingHubApi.deletePreset(accessToken, preset.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-presets'] });
      queryClient.invalidateQueries({ queryKey: ['setups-community'] });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      setSelectedPreset(null);
    },
  });

  const displayedPresets = useMemo(() => {
    if (tab === 'pro') {
      return proPresetsQuery.data?.presets ?? [];
    }

    const q = searchText.trim().toLowerCase();
    const matchesFilters = (p: SettingPresetRecord) => {
      if (selectedGameSlug && p.game?.slug !== selectedGameSlug) return false;
      if (!q) return true;
      return [
        p.preset_title,
        p.author_display_name,
        p.game?.full_name,
        String(p.peripherals_configuration?.mouse ?? ''),
        String(p.peripherals_configuration?.keyboard ?? ''),
      ].some((val) => val && val.toLowerCase().includes(q));
    };

    if (communityFilter === 'mine') {
      return myOwnedSetups.filter(matchesFilters);
    }

    const blockedSet = new Set((onboardingState.blockedUsers ?? []).map((u) => u.toLowerCase()));
    const reportedSet = new Set(onboardingState.reportedItemIds ?? []);

    // All community: combine server community setups + user's local public setups
    const serverCommunity = communityPresetsQuery.data?.presets ?? [];
    const localPublic = (onboardingState.localSetups ?? [])
      .filter((s) => s.visibility_scope === 'public')
      .filter(matchesFilters);

    return [...localPublic, ...serverCommunity].filter(
      (p) =>
        !reportedSet.has(p.id) &&
        !blockedSet.has((p.author_display_name ?? '').trim().toLowerCase()),
    );
  }, [
    tab,
    proPresetsQuery.data?.presets,
    communityFilter,
    myOwnedSetups,
    communityPresetsQuery.data?.presets,
    onboardingState.localSetups,
    selectedGameSlug,
    searchText,
  ]);

  const ownedIdSet = useMemo(() => new Set(myOwnedSetups.map((p) => p.id)), [myOwnedSetups]);

  const userMatchingSetupForSelected = useMemo(() => {
    if (!selectedPreset?.game?.slug) return null;
    return myOwnedSetups.find((p) => p.game?.slug === selectedPreset.game?.slug) ?? null;
  }, [selectedPreset, myOwnedSetups]);

  const isLoading =
    (tab === 'pro' && proPresetsQuery.isLoading) ||
    (tab === 'community' && communityFilter === 'all' && communityPresetsQuery.isLoading);

  const isRefreshing =
    proPresetsQuery.isRefetching ||
    communityPresetsQuery.isRefetching ||
    myPresetsQuery.isRefetching;

  function handleRefresh() {
    proPresetsQuery.refetch();
    communityPresetsQuery.refetch();
    if (accessToken) myPresetsQuery.refetch();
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
        <SectionHeader
          title={t('settings.title')}
          subtitle={t('settings.subtitle')}
          rightSlot={
            <Pressable
              onPress={openCreateModal}
              style={[styles.createHeaderBtn, { backgroundColor: theme.accent }]}>
              <AppIcon
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                size={14}
                color={theme.accentContrast}
              />
              <Text style={[styles.createHeaderBtnText, { color: theme.accentContrast }]}>
                {t('settings.createSetup')}
              </Text>
            </Pressable>
          }
        />

        {/* 2-Tab OLED Underline Navigation: Pro | Comunidad */}
        <UnderlineTabs
          items={[
            { key: 'pro', label: t('settings.tabPro') },
            { key: 'community', label: t('settings.tabCommunity') },
          ]}
          activeKey={tab}
          onChange={(next) => {
            setTab(next);
            Haptics.selectionAsync().catch(() => {});
          }}
        />

        {/* Instant Search Bar (Flat Tonal, Zero Noisy Border) */}
        <View style={[styles.searchBox, { backgroundColor: theme.backgroundCard, borderWidth: 0 }]}>
          <AppIcon
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            size={16}
            color={theme.textMuted}
          />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder={t('settings.searchPlaceholder')}
            placeholderTextColor={theme.textMuted}
            style={[styles.searchInput, { color: theme.text }]}
          />
          {searchText.length > 0 ? (
            <Pressable onPress={() => setSearchText('')} hitSlop={8}>
              <AppIcon
                name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
                size={16}
                color={theme.textMuted}
              />
            </Pressable>
          ) : null}
        </View>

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

        {/* Community Quota Banner + Sub-Filter (Comunidad vs Mis Setups) */}
        {tab === 'community' ? (
          <View style={styles.communityControls}>
            <AthetiksCard highlighted={reachedFreeLimit} style={styles.quotaCard}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.quotaTitle, { color: theme.text }]}>
                    {isProMember
                      ? t('settings.quotaUnlimited')
                      : `${usedSetupCount} / ${setupLimit} ${t('settings.quotaLabel')}`}
                  </Text>
                  {!isProMember ? (
                    <View
                      style={[
                        styles.quotaTrack,
                        { backgroundColor: theme.backgroundElevated },
                      ]}>
                      <View
                        style={[
                          styles.quotaFill,
                          {
                            width: `${Math.min(100, (usedSetupCount / setupLimit) * 100)}%`,
                            backgroundColor: reachedFreeLimit ? theme.live : theme.accent,
                          },
                        ]}
                      />
                    </View>
                  ) : null}
                </View>

                {isProMember ? (
                  <ProBadge label="PRO ∞" />
                ) : (
                  <Pressable
                    onPress={() => setProLimitOpen(true)}
                    style={[
                      styles.upgradePill,
                      { backgroundColor: theme.proSoft, borderColor: theme.proBorder },
                    ]}>
                    <Text style={[styles.upgradePillText, { color: theme.pro }]}>
                      {t('settings.upgradeCta')}
                    </Text>
                  </Pressable>
                )}
              </View>
            </AthetiksCard>

            <View style={styles.subPillRow}>
              <Pressable
                onPress={() => setCommunityFilter('all')}
                style={[
                  styles.subPill,
                  {
                    backgroundColor:
                      communityFilter === 'all' ? theme.accentSoft : theme.backgroundCard,
                    borderColor:
                      communityFilter === 'all' ? theme.accent : theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.subPillText,
                    {
                      color:
                        communityFilter === 'all' ? theme.accentBright : theme.textSecondary,
                    },
                  ]}>
                  {t('settings.allCommunity')}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setCommunityFilter('mine')}
                style={[
                  styles.subPill,
                  {
                    backgroundColor:
                      communityFilter === 'mine' ? theme.accentSoft : theme.backgroundCard,
                    borderColor:
                      communityFilter === 'mine' ? theme.accent : theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.subPillText,
                    {
                      color:
                        communityFilter === 'mine' ? theme.accentBright : theme.textSecondary,
                    },
                  ]}>
                  {t('settings.mySetups')} ({usedSetupCount})
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Setups List */}
        {isLoading ? (
          <PresetListSkeleton rows={4} />
        ) : displayedPresets.length === 0 ? (
          <AthetiksCard style={styles.emptyCard}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {communityFilter === 'mine' && tab === 'community'
                ? t('settings.emptyMineTitle')
                : t('settings.noPresetsTitle')}
            </Text>
            <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>
              {communityFilter === 'mine' && tab === 'community'
                ? t('settings.emptyMineBody')
                : t('settings.noPresetsBody')}
            </Text>
            <ActionPill label={`+ ${t('settings.createSetup')}`} onPress={openCreateModal} />
          </AthetiksCard>
        ) : (
          <View style={styles.cardStack}>
            {displayedPresets.map((preset) => (
              <SetupSummaryCard
                key={preset.id}
                preset={preset}
                onPress={() => setSelectedPreset(preset)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Pro / Community Full Setup Detail Modal */}
      <SetupDetailModal
        preset={selectedPreset}
        visible={Boolean(selectedPreset)}
        userMatchingSetup={userMatchingSetupForSelected}
        isOwnedByUser={Boolean(selectedPreset && ownedIdSet.has(selectedPreset.id))}
        cloning={clonePresetMutation.isPending}
        onClose={() => setSelectedPreset(null)}
        onClone={(p) => clonePresetMutation.mutate(p)}
        onDelete={(p) => deletePresetMutation.mutate(p)}
      />

      {/* Create Setup Modal */}
      <Modal
        visible={createOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setCreateOpen(false)}>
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
                {t('settings.newPresetTitle')}
              </Text>
              <Pressable onPress={() => setCreateOpen(false)} hitSlop={10}>
                <Text style={[styles.cancelText, { color: theme.accentBright }]}>
                  {t('common.cancel')}
                </Text>
              </Pressable>
            </View>

            {/* Game Selector */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}>
              {sortedGames.slice(0, 12).map((g) => {
                const active = activeGameForForm?.slug === g.slug;
                return (
                  <Pressable
                    key={g.id}
                    onPress={() => setFormGameSlug(g.slug)}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: active ? theme.accent : theme.backgroundCard,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.filterText,
                        { color: active ? theme.accentContrast : theme.textSecondary },
                      ]}>
                      {g.full_name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <TextInput
              value={presetTitle}
              onChangeText={setPresetTitle}
              placeholder={t('settings.presetNamePlaceholder')}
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

            {/* Visibility: Publish to Community vs Private */}
            <View style={styles.toggleRow}>
              <Pressable
                onPress={() => setPublishPublic(true)}
                style={[
                  styles.togglePill,
                  {
                    backgroundColor: publishPublic ? theme.accentSoft : theme.backgroundCard,
                    borderColor: publishPublic ? theme.accent : theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.togglePillText,
                    { color: publishPublic ? theme.accentBright : theme.textSecondary },
                  ]}>
                  {t('settings.publishPublic')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPublishPublic(false)}
                style={[
                  styles.togglePill,
                  {
                    backgroundColor: !publishPublic ? theme.accentSoft : theme.backgroundCard,
                    borderColor: !publishPublic ? theme.accent : theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.togglePillText,
                    { color: !publishPublic ? theme.accentBright : theme.textSecondary },
                  ]}>
                  {t('settings.keepPrivate')}
                </Text>
              </Pressable>
            </View>

            {/* Input Device Toggle */}
            <View style={styles.toggleRow}>
              {(
                [
                  { key: 'mouse_and_keyboard', label: t('settings.kbm') },
                  { key: 'controller', label: t('settings.controller') },
                ] as const
              ).map((opt) => {
                const active = inputDevice === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setInputDevice(opt.key)}
                    style={[
                      styles.togglePill,
                      {
                        backgroundColor: active ? theme.backgroundSelected : theme.backgroundCard,
                        borderColor: active ? theme.accentBorder : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.togglePillText,
                        { color: active ? theme.text : theme.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {inputDevice === 'mouse_and_keyboard' ? (
              <>
                <View style={styles.twoColRow}>
                  <View style={styles.fieldCol}>
                    <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>DPI</Text>
                    <TextInput
                      value={dpiText}
                      onChangeText={setDpiText}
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
                  <View style={styles.fieldCol}>
                    <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
                      {t('settings.sensitivity')}
                    </Text>
                    <TextInput
                      value={sensText}
                      onChangeText={setSensText}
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
                  <View style={styles.fieldCol}>
                    <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Hz</Text>
                    <TextInput
                      value={pollingHzText}
                      onChangeText={setPollingHzText}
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

                {liveEdpiPreview ? (
                  <View
                    style={[
                      styles.livePreviewBar,
                      { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                    ]}>
                    <Text style={[styles.livePreviewText, { color: theme.accentBright }]}>
                      eDPI: {liveEdpiPreview.edpi} · cm/360°: {liveEdpiPreview.cm360}
                    </Text>
                  </View>
                ) : null}

                <TextInput
                  value={crosshairCode}
                  onChangeText={setCrosshairCode}
                  placeholder={t('settings.crosshairPlaceholder')}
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
              </>
            ) : (
              <View style={styles.twoColRow}>
                <View style={styles.fieldCol}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>Deadzone</Text>
                  <TextInput
                    value={controllerDeadzone}
                    onChangeText={setControllerDeadzone}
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
                <View style={styles.fieldCol}>
                  <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
                    {t('settings.cameraFov')}
                  </Text>
                  <TextInput
                    value={cameraFov}
                    onChangeText={setCameraFov}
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
            )}

            {/* Video & Graphics Inputs */}
            <Text style={[styles.formSectionHeading, { color: theme.textSecondary }]}>
              {t('settings.sectionVideo')}
            </Text>
            <View style={styles.twoColRow}>
              <View style={styles.fieldCol}>
                <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
                  {t('settings.resolution')}
                </Text>
                <TextInput
                  value={resolutionText}
                  onChangeText={setResolutionText}
                  placeholder="1920x1080"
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
              </View>
              <View style={styles.fieldCol}>
                <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
                  {t('settings.refreshRate')}
                </Text>
                <TextInput
                  value={refreshHzText}
                  onChangeText={setRefreshHzText}
                  keyboardType="numeric"
                  placeholder="240"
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
              </View>
            </View>

            <TextInput
              value={aspectText}
              onChangeText={setAspectText}
              placeholder={t('settings.aspectPlaceholder')}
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

            {/* Peripherals (ONLY Mouse & Keyboard — Interactive Competitive Picker Modal #8) */}
            <Text style={[styles.formSectionHeading, { color: theme.textSecondary }]}>
              {t('settings.sectionPeripherals')}
            </Text>
            <Pressable
              onPress={() => {
                setPeripheralSearch('');
                setPeripheralPickerKind('mouse');
              }}
              style={[
                styles.input,
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: theme.backgroundCard,
                  borderColor: mouseModel ? theme.accentBorder : theme.border,
                },
              ]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                  MOUSE COMPETITIVO
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: mouseModel ? '700' : '500',
                    color: mouseModel ? theme.text : theme.textMuted,
                  }}
                  numberOfLines={1}>
                  {mouseModel || 'Elegir mouse (Superlight 2, Viper V3 Pro, ULX...)'}
                </Text>
              </View>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={16}
                color={theme.textMuted}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                setPeripheralSearch('');
                setPeripheralPickerKind('keyboard');
              }}
              style={[
                styles.input,
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: theme.backgroundCard,
                  borderColor: keyboardModel ? theme.accentBorder : theme.border,
                },
              ]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                  TECLADO COMPETITIVO
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: keyboardModel ? '700' : '500',
                    color: keyboardModel ? theme.text : theme.textMuted,
                  }}
                  numberOfLines={1}>
                  {keyboardModel || 'Elegir teclado (Wooting 60HE+, Huntsman V3 Pro...)'}
                </Text>
              </View>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={16}
                color={theme.textMuted}
              />
            </Pressable>

            <ActionPill
              label={
                createPresetMutation.isPending ? t('common.saving') : t('settings.savePreset')
              }
              disabled={createPresetMutation.isPending}
              onPress={() => createPresetMutation.mutate()}
            />
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>

        {/* Competitive Peripherals Picker Modal (Pro Mice & Keyboards) */}
        <Modal
          visible={Boolean(peripheralPickerKind)}
          animationType="slide"
          transparent
          onRequestClose={() => setPeripheralPickerKind(null)}>
          <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'flex-end' }}
            behavior="padding">
            <View
              style={{
                maxHeight: '84%',
                backgroundColor: '#0E1015',
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                borderTopWidth: 1,
                borderColor: theme.border,
                padding: 18,
                gap: 12,
              }}>
              <View style={styles.rowBetween}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {peripheralPickerKind === 'mouse'
                    ? 'Mouse competitivos'
                    : 'Teclados competitivos'}
                </Text>
                <Pressable onPress={() => setPeripheralPickerKind(null)} hitSlop={10}>
                  <Text style={[styles.cancelText, { color: theme.accentBright }]}>Cerrar</Text>
                </Pressable>
              </View>

              <TextInput
                value={peripheralSearch}
                onChangeText={setPeripheralSearch}
                placeholder={
                  peripheralPickerKind === 'mouse'
                    ? 'Buscar o escribir modelo (ej. Superlight, Zowie, Pulsar)...'
                    : 'Buscar o escribir modelo (ej. Wooting, Huntsman, Apex Pro)...'
                }
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: '#161922',
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
              />

              {peripheralSearch.trim().length >= 2 ? (
                <Pressable
                  onPress={() => {
                    const customVal = peripheralSearch.trim();
                    if (peripheralPickerKind === 'mouse') setMouseModel(customVal);
                    else setKeyboardModel(customVal);
                    Haptics.selectionAsync().catch(() => {});
                    setPeripheralPickerKind(null);
                  }}
                  style={{
                    padding: 12,
                    borderRadius: Radius.md,
                    backgroundColor: theme.accentSoft,
                    borderWidth: 1,
                    borderColor: theme.accentBorder,
                  }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.accentBright }}>
                    + Usar "{peripheralSearch.trim()}"
                  </Text>
                </Pressable>
              ) : null}

              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingBottom: 32 }}>
                {(peripheralPickerKind === 'mouse'
                  ? PRO_COMPETITIVE_MICE
                  : PRO_COMPETITIVE_KEYBOARDS
                )
                  .filter((item) => {
                    const q = peripheralSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      item.name.toLowerCase().includes(q) ||
                      item.brand.toLowerCase().includes(q) ||
                      item.specs.toLowerCase().includes(q)
                    );
                  })
                  .map((item) => {
                    const selected =
                      (peripheralPickerKind === 'mouse' ? mouseModel : keyboardModel) === item.name;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          if (peripheralPickerKind === 'mouse') setMouseModel(item.name);
                          else setKeyboardModel(item.name);
                          Haptics.selectionAsync().catch(() => {});
                          setPeripheralPickerKind(null);
                        }}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 12,
                          borderRadius: Radius.md,
                          backgroundColor: selected ? theme.accentSoft : '#161922',
                          borderWidth: 1,
                          borderColor: selected ? theme.accent : theme.border,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>
                            {item.name}
                          </Text>
                          <Text style={{ fontSize: 11, color: theme.textMuted }}>{item.specs}</Text>
                        </View>
                        {selected ? (
                          <AppIcon
                            name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                            size={16}
                            color={theme.accentBright}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </Modal>

      {/* GamingHub Pro 10-Setup Limit Upsell Modal */}
      <Modal
        visible={proLimitOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setProLimitOpen(false)}>
        <View style={[styles.upsellBackdrop, { justifyContent: 'flex-end', paddingBottom: 24 }]}>
          <View
            style={[
              styles.upsellCard,
              {
                backgroundColor: '#0E1015',
                borderColor: '#232733',
                borderRadius: 24,
                padding: 20,
              },
            ]}>
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: '#2B303D',
                alignSelf: 'center',
                marginBottom: 4,
              }}
            />
            <ProBadge label="GAMINGHUB PRO" />
            <Text style={[styles.upsellTitle, { color: theme.text }]}>
              {t('settings.limitTitle')}
            </Text>
            <Text style={[styles.upsellBody, { color: theme.textSecondary }]}>
              {t('settings.limitBody')}
            </Text>
            <View style={styles.upsellActions}>
              <ActionPill
                label={t('common.cancel')}
                variant="secondary"
                onPress={() => setProLimitOpen(false)}
              />
              <ActionPill
                label={t('settings.limitCta')}
                variant="pro"
                onPress={() => {
                  setProLimitOpen(false);
                  router.push('/profile');
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function SetupSummaryCard({
  preset,
  onPress,
}: {
  preset: SettingPresetRecord;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  const pro = preset.esports_player;
  const org = pro?.current_roster?.organization;
  const gameAccent = getGameAccentColor(preset.game?.slug);
  const bannerAccent = pro?.banner_accent_color || gameAccent;

  const title = pro?.in_game_handle ?? preset.preset_title;
  const countryFlag = countryCodeToFlag(pro?.nationality_country_code ?? preset.author_country_code);
  const mouseName =
    (preset.peripherals_configuration?.mouse as string | undefined) ||
    (preset.peripherals_configuration?.device as string | undefined) ||
    null;
  const keyboardName = preset.peripherals_configuration?.keyboard as string | undefined;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && { opacity: 0.88 }]}>
      <AthetiksCard style={styles.setupCard}>
        {/* Top thin brand accent bar */}
        <View style={[styles.cardAccentStrip, { backgroundColor: bannerAccent }]} />

        <View style={styles.setupCardInner}>
          {/* Header: Avatar + Name + Team + Game Badge */}
          <View style={styles.cardHeaderRow}>
            <PlayerAvatar
              handle={pro?.in_game_handle ?? preset.author_display_name ?? title}
              photoUrl={pro?.photo_image_address}
              size={48}
              accentColor={bannerAccent}
            />

            <View style={{ flex: 1, gap: 3 }}>
              <View style={styles.cardNameRow}>
                <Text style={[styles.cardHandle, { color: theme.text }]} numberOfLines={1}>
                  {title}
                </Text>
                {countryFlag ? <Text style={styles.flagMini}>{countryFlag}</Text> : null}
                {pro ? (
                  <View style={[styles.miniProBadge, { backgroundColor: theme.proSoft }]}>
                    <Text style={[styles.miniProText, { color: theme.pro }]}>✓ PRO</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.cardMetaRow}>
                {org ? (
                  <View style={styles.inlineOrg}>
                    <TeamCrest
                      tag={org.short_tag}
                      logoUrl={org.logo_image_address}
                      size={18}
                    />
                    <Text style={[styles.cardSubText, { color: theme.textSecondary }]}>
                      {org.short_tag}
                    </Text>
                  </View>
                ) : preset.author_display_name ? (
                  <Text style={[styles.cardSubText, { color: theme.textSecondary }]}>
                    {preset.author_display_name}
                    {preset.author_rank ? ` · ${preset.author_rank}` : ''}
                  </Text>
                ) : null}

                {pro?.primary_role ? (
                  <Text style={[styles.cardSubText, { color: theme.textMuted }]}>
                    · {pro.primary_role}
                  </Text>
                ) : null}
              </View>
            </View>

            <GameBadge
              name={preset.game?.full_name ?? 'Esports'}
              slug={preset.game?.slug}
            />
          </View>

          {/* Telemetry Preview Strip */}
          <View
            style={[
              styles.metricsStrip,
              { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
            ]}>
            {preset.input_device_type === 'mouse_and_keyboard' ? (
              <>
                <MiniMetric label="DPI" value={preset.mouse_dots_per_inch ? String(preset.mouse_dots_per_inch) : '—'} />
                <MiniMetric
                  label="eDPI"
                  value={preset.effective_dots_per_inch ? String(preset.effective_dots_per_inch) : '—'}
                  highlight
                />
                <MiniMetric
                  label={t('settings.resolution')}
                  value={
                    preset.resolution_width_pixels
                      ? `${preset.resolution_width_pixels}×${preset.resolution_height_pixels}`
                      : '1080p'
                  }
                />
              </>
            ) : (
              <>
                <MiniMetric label="Input" value={t('settings.controller')} />
                <MiniMetric
                  label="FOV"
                  value={preset.field_of_view_degrees ? `${preset.field_of_view_degrees}°` : '110°'}
                  highlight
                />
                <MiniMetric
                  label="Hz"
                  value={preset.display_refresh_rate_hertz ? `${preset.display_refresh_rate_hertz}Hz` : '240Hz'}
                />
              </>
            )}
          </View>

          {/* Compact Mouse + Keyboard Footer */}
          {(mouseName || keyboardName) ? (
            <View style={styles.gearPreviewRow}>
              <Text style={[styles.gearPreviewText, { color: theme.textMuted }]} numberOfLines={1}>
                {[mouseName, keyboardName].filter(Boolean).join('  ·  ')}
              </Text>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={14}
                color={theme.accentBright}
              />
            </View>
          ) : null}
        </View>
      </AthetiksCard>
    </Pressable>
  );
}

function MiniMetric({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.miniMetric}>
      <Text style={[styles.miniMetricLabel, { color: theme.textMuted }]}>{label}</Text>
      <Text
        style={[
          styles.miniMetricVal,
          { color: highlight ? theme.accentBright : theme.text },
        ]}
        numberOfLines={1}>
        {value}
      </Text>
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
  createHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  createHeaderBtnText: { fontSize: 12, fontWeight: '800' },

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

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 13, padding: 0 },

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

  communityControls: { gap: 10 },
  quotaCard: { padding: 13 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  quotaTitle: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  quotaTrack: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 4 },
  quotaFill: { height: '100%', borderRadius: 3 },
  upgradePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  upgradePillText: { fontSize: 11, fontWeight: '800' },
  subPillRow: { flexDirection: 'row', gap: 8 },
  subPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  subPillText: { fontSize: 12, fontWeight: '800' },

  cardStack: { gap: Spacing.three },
  setupCard: { overflow: 'hidden', padding: 0 },
  cardAccentStrip: { height: 3, width: '100%' },
  setupCardInner: { padding: Spacing.three, gap: 11 },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardHandle: { fontSize: 16, fontWeight: '800', flexShrink: 1 },
  flagMini: { fontSize: 13 },
  miniProBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  miniProText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.4 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  inlineOrg: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardSubText: { fontSize: 12, fontWeight: '600' },

  metricsStrip: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  miniMetric: { flex: 1, alignItems: 'center', gap: 2 },
  miniMetricLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  miniMetricVal: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },

  gearPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gearPreviewText: { fontSize: 11, fontWeight: '600', flex: 1 },

  emptyCard: { padding: Spacing.four, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptyBody: { fontSize: 13, lineHeight: 19 },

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
  toggleRow: { flexDirection: 'row', gap: 8 },
  togglePill: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  togglePillText: { fontSize: 12, fontWeight: '700' },
  twoColRow: { flexDirection: 'row', gap: 8 },
  fieldCol: { flex: 1, gap: 5 },
  fieldLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  formSectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  livePreviewBar: {
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  livePreviewText: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },

  upsellBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  upsellCard: {
    width: '100%',
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.four,
    gap: 12,
  },
  upsellTitle: { fontFamily: DisplayFont.bold, fontSize: 20, fontWeight: '800' },
  upsellBody: { fontSize: 13, lineHeight: 20 },
  upsellActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
});
