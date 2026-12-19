import {
  calculateCentimetersPerFullRotation,
  calculateEffectiveDotsPerInch,
  type InputDeviceType,
} from '@gaminghub/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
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
import { PresetListSkeleton } from '@/components/athetiks/editorial-skeleton';
import { PlayerAvatar } from '@/components/athetiks/team-crest';
import {
  ActionPill,
  AthetiksCard,
  GameBadge,
  MetricTile,
  SectionHeader,
} from '@/components/athetiks/ui-primitives';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { gamingHubApi, type SettingPresetRecord } from '@/services/api';

function formatConfigLabel(key: string): string {
  return key
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatConfigEntries(config: Record<string, unknown>): Array<[string, string]> {
  return Object.entries(config)
    .slice(0, 4)
    .map(([key, value]) => [formatConfigLabel(key), String(value)]);
}

export function SettingsHubScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { accessToken, user } = useAuth();

  const [tab, setTab] = useState<'pro' | 'mine'>('pro');
  const [selectedGameId, setSelectedGameId] = useState<string | undefined>(undefined);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [formGameId, setFormGameId] = useState<string>('');
  const [presetTitle, setPresetTitle] = useState('');
  const [inputDevice, setInputDevice] = useState<InputDeviceType>('mouse_and_keyboard');
  const [dpiText, setDpiText] = useState('800');
  const [sensText, setSensText] = useState('0.35');
  const [crosshairCode, setCrosshairCode] = useState('');
  const [mouseModel, setMouseModel] = useState('');
  const [controllerDeadzone, setControllerDeadzone] = useState('0.05');
  const [cameraFov, setCameraFov] = useState('110');

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
  });

  const publicPresetsQuery = useQuery({
    queryKey: ['public-presets', selectedGameId],
    queryFn: () => gamingHubApi.getPublicPresets(selectedGameId),
  });

  const myPresetsQuery = useQuery({
    queryKey: ['my-presets', user?.id, selectedGameId],
    queryFn: () => gamingHubApi.getMyPresets(accessToken!, selectedGameId),
    enabled: Boolean(accessToken),
  });

  const games = gamesQuery.data?.games ?? [];
  const activeGameForForm = useMemo(
    () => games.find((g) => g.id === formGameId) ?? games[0],
    [games, formGameId],
  );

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

  const createPresetMutation = useMutation({
    mutationFn: () => {
      if (!accessToken || !activeGameForForm) {
        throw new Error(t('settings.emptyMineBody'));
      }
      const isKbm = inputDevice === 'mouse_and_keyboard';
      return gamingHubApi.createPreset(accessToken, {
        game_id: activeGameForForm.id,
        preset_title: presetTitle.trim() || `${activeGameForForm.full_name} Setup`,
        visibility_scope: 'private',
        is_active_for_game: true,
        input_device_type: inputDevice,
        mouse_dots_per_inch: isKbm ? Number(dpiText) : null,
        in_game_sensitivity: isKbm ? Number(sensText) : null,
        field_of_view_degrees: Number(cameraFov) || null,
        crosshair_share_code: crosshairCode.trim() || null,
        controller_settings_configuration: !isKbm
          ? { deadzone: Number(controllerDeadzone) || 0.05 }
          : {},
        camera_and_game_specific_configuration: activeGameForForm.supports_camera_settings
          ? { camera_fov: Number(cameraFov) || 110 }
          : {},
        video_settings_configuration: {},
        peripherals_configuration: mouseModel.trim() ? { device: mouseModel.trim() } : {},
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-presets'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCreateOpen(false);
      setPresetTitle('');
      setCrosshairCode('');
      setTab('mine');
    },
    onError: (err) => {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    },
  });

  const clonePresetMutation = useMutation({
    mutationFn: (presetId: string) => gamingHubApi.clonePreset(accessToken!, presetId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-presets'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setTab('mine');
    },
    onError: (err) => {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    },
  });

  const deletePresetMutation = useMutation({
    mutationFn: (presetId: string) => gamingHubApi.deletePreset(accessToken!, presetId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-presets'] });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    },
  });

  const reportPresetMutation = useMutation({
    mutationFn: (presetId: string) =>
      gamingHubApi.reportContent(accessToken!, {
        reported_entity_type: 'setting_preset',
        reported_entity_id: presetId,
        reason_category: 'inappropriate_media',
      }),
    onSuccess: () => {
      Alert.alert(t('common.report'), 'OK');
    },
    onError: (err) => {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    },
  });

  async function handleCopyCrosshair(preset: SettingPresetRecord) {
    if (!preset.crosshair_share_code) return;
    await Clipboard.setStringAsync(preset.crosshair_share_code);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setCopiedId(preset.id);
    setTimeout(() => setCopiedId((prev) => (prev === preset.id ? null : prev)), 2000);
  }

  const activeList =
    tab === 'pro' ? (publicPresetsQuery.data?.presets ?? []) : (myPresetsQuery.data?.presets ?? []);
  const isListLoading = tab === 'pro' ? publicPresetsQuery.isLoading : myPresetsQuery.isLoading;
  const isRefreshing = publicPresetsQuery.isRefetching || myPresetsQuery.isRefetching;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              publicPresetsQuery.refetch();
              if (accessToken) myPresetsQuery.refetch();
            }}
            tintColor={theme.accent}
          />
        }>
        <SectionHeader
          title={t('settings.title')}
          subtitle={t('settings.subtitle')}
          rightSlot={
            <Pressable
              onPress={() => {
                if (!accessToken) {
                  Alert.alert(t('common.signIn'), t('settings.emptyMineBody'));
                  return;
                }
                if (!formGameId && games[0]) setFormGameId(games[0].id);
                setCreateOpen(true);
              }}
              style={[styles.headerAction, { backgroundColor: theme.accent }]}>
              <AppIcon
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                size={14}
                color={theme.accentContrast}
              />
              <Text style={[styles.headerActionText, { color: theme.accentContrast }]}>
                {t('common.new')}
              </Text>
            </Pressable>
          }
        />

        {/* Arena Segmented Tabs */}
        <View
          style={[
            styles.segmentBar,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          <Pressable
            onPress={() => setTab('pro')}
            style={[
              styles.segmentItem,
              tab === 'pro' && {
                backgroundColor: theme.backgroundSelected,
                borderColor: theme.accentBorder,
                borderWidth: 1,
              },
            ]}>
            <Text style={[styles.segmentLabel, { color: tab === 'pro' ? theme.text : theme.textMuted }]}>
              {t('settings.tabPro')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('mine')}
            style={[
              styles.segmentItem,
              tab === 'mine' && {
                backgroundColor: theme.backgroundSelected,
                borderColor: theme.accentBorder,
                borderWidth: 1,
              },
            ]}>
            <Text
              style={[styles.segmentLabel, { color: tab === 'mine' ? theme.text : theme.textMuted }]}>
              {t('settings.tabMine')} ({myPresetsQuery.data?.presets.length ?? 0})
            </Text>
          </Pressable>
        </View>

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

        {tab === 'mine' && !accessToken ? (
          <AthetiksCard highlighted>
            <Text style={[styles.rowPrimary, { color: theme.text }]}>
              {t('settings.emptyMineTitle')}
            </Text>
            <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
              {t('settings.emptyMineBody')}
            </Text>
            <ActionPill label={t('common.signInPrompt')} onPress={() => router.push('/profile')} />
          </AthetiksCard>
        ) : isListLoading ? (
          <PresetListSkeleton rows={3} />
        ) : activeList.length === 0 ? (
          <AthetiksCard>
            <Text style={[styles.rowPrimary, { color: theme.text }]}>
              {t('settings.noPresetsTitle')}
            </Text>
            <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
              {t('settings.noPresetsBody')}
            </Text>
          </AthetiksCard>
        ) : (
          <View style={styles.presetStack}>
            {activeList.map((preset) => {
              const gameColor = getGameAccentColor(preset.game?.slug);
              const controllerEntries = formatConfigEntries(
                Object.keys(preset.controller_settings_configuration ?? {}).length > 0
                  ? preset.controller_settings_configuration
                  : preset.camera_and_game_specific_configuration,
              );
              const isKbm = preset.input_device_type === 'mouse_and_keyboard';
              const orgTag = preset.esports_player?.current_roster?.organization?.short_tag;

              return (
                <AthetiksCard key={preset.id} style={styles.presetCard}>
                  {/* Top identity bar: real pro portrait + game badge + device pill */}
                  <View style={styles.presetHeaderRow}>
                    <View style={styles.proCluster}>
                      {preset.esports_player ? (
                        <PlayerAvatar
                          handle={preset.esports_player.in_game_handle}
                          photoUrl={preset.esports_player.photo_image_address}
                          size={40}
                          accentColor={gameColor}
                        />
                      ) : null}
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={styles.inlineRow}>
                          {preset.esports_player ? (
                            <Text style={[styles.proHandle, { color: theme.text }]}>
                              {preset.esports_player.in_game_handle}
                            </Text>
                          ) : null}
                          {orgTag ? (
                            <View
                              style={[
                                styles.orgMiniPill,
                                { backgroundColor: theme.backgroundElevated },
                              ]}>
                              <Text style={[styles.orgMiniText, { color: theme.textSecondary }]}>
                                {orgTag}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={[styles.presetTitle, { color: theme.text }]} numberOfLines={1}>
                          {preset.preset_title}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.badgeStrip}>
                    <GameBadge
                      name={preset.game?.full_name ?? 'Esports'}
                      slug={preset.game?.slug}
                    />
                    <View
                      style={[
                        styles.deviceBadge,
                        { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                      ]}>
                      <Text style={[styles.deviceBadgeText, { color: theme.textMuted }]}>
                        {isKbm ? 'KBM' : t('settings.controller')}
                      </Text>
                    </View>
                  </View>

                  {/* Symmetric Telemetry Metric Grid */}
                  {preset.effective_dots_per_inch ? (
                    <View style={styles.metricRow}>
                      <View
                        style={[
                          styles.metricCell,
                          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                        ]}>
                        <Text style={[styles.metricVal, { color: theme.text }]}>
                          {preset.mouse_dots_per_inch}
                        </Text>
                        <Text style={[styles.metricKey, { color: theme.textMuted }]}>DPI</Text>
                      </View>
                      <View
                        style={[
                          styles.metricCell,
                          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                        ]}>
                        <Text style={[styles.metricVal, { color: theme.text }]}>
                          {preset.in_game_sensitivity}
                        </Text>
                        <Text style={[styles.metricKey, { color: theme.textMuted }]}>Sens</Text>
                      </View>
                      <View
                        style={[
                          styles.metricCell,
                          {
                            backgroundColor: theme.accentSoft,
                            borderColor: theme.accentBorder,
                          },
                        ]}>
                        <Text style={[styles.metricVal, { color: theme.accentBright }]}>
                          {preset.effective_dots_per_inch}
                        </Text>
                        <Text style={[styles.metricKey, { color: theme.accentBright }]}>eDPI</Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.metricGridTwoCol}>
                      {controllerEntries.map(([key, value]) => (
                        <View
                          key={key}
                          style={[
                            styles.metricCellHalf,
                            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                          ]}>
                          <Text style={[styles.metricValSmall, { color: theme.text }]} numberOfLines={1}>
                            {value}
                          </Text>
                          <Text style={[styles.metricKey, { color: theme.textMuted }]} numberOfLines={1}>
                            {key}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Terminal-style Crosshair Share Code Bar */}
                  {preset.crosshair_share_code ? (
                    <Pressable
                      onPress={() => handleCopyCrosshair(preset)}
                      style={[
                        styles.crosshairBar,
                        { backgroundColor: theme.backgroundLowest, borderColor: theme.border },
                      ]}>
                      <Text
                        selectable
                        style={[styles.crosshairText, { color: theme.textSecondary }]}
                        numberOfLines={1}>
                        {preset.crosshair_share_code}
                      </Text>
                      <View
                        style={[
                          styles.copyChip,
                          {
                            backgroundColor:
                              copiedId === preset.id ? theme.successSoft : theme.accentSoft,
                          },
                        ]}>
                        <AppIcon
                          name={{ ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' }}
                          size={12}
                          color={copiedId === preset.id ? theme.success : theme.accentBright}
                        />
                        <Text
                          style={[
                            styles.copyText,
                            {
                              color: copiedId === preset.id ? theme.success : theme.accentBright,
                            },
                          ]}>
                          {copiedId === preset.id ? t('common.copied') : t('common.copy')}
                        </Text>
                      </View>
                    </Pressable>
                  ) : null}

                  <View style={styles.footerActions}>
                    {tab === 'pro' ? (
                      <>
                        <Pressable
                          onPress={() => {
                            if (!accessToken) {
                              Alert.alert(t('common.signIn'), t('settings.emptyMineBody'));
                              return;
                            }
                            reportPresetMutation.mutate(preset.id);
                          }}>
                          <Text style={[styles.subtleAction, { color: theme.textMuted }]}>
                            {t('common.report')}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            if (!accessToken) {
                              Alert.alert(t('common.signIn'), t('settings.emptyMineBody'));
                              return;
                            }
                            clonePresetMutation.mutate(preset.id);
                          }}
                          style={[
                            styles.cloneButton,
                            { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                          ]}>
                          <Text style={[styles.primaryLink, { color: theme.text }]}>
                            {clonePresetMutation.isPending
                              ? t('settings.cloning')
                              : t('settings.clone')}
                          </Text>
                        </Pressable>
                      </>
                    ) : (
                      <Pressable onPress={() => deletePresetMutation.mutate(preset.id)}>
                        <Text style={[styles.subtleAction, { color: theme.live }]}>
                          {t('common.delete')}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </AthetiksCard>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Arena Dark Preset Composer Modal */}
      <Modal
        visible={createOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setCreateOpen(false)}>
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
                  {t('settings.newPresetTitle')}
                </Text>
                <Pressable onPress={() => setCreateOpen(false)} hitSlop={12}>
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
                  const selected = activeGameForForm?.id === game.id;
                  return (
                    <Pressable
                      key={game.id}
                      onPress={() => {
                        setFormGameId(game.id);
                        setInputDevice(
                          game.supports_controller_input && !game.supports_crosshair_codes
                            ? 'controller'
                            : 'mouse_and_keyboard',
                        );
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

              <View style={styles.twoCol}>
                {(['mouse_and_keyboard', 'controller'] as const).map((mode) => (
                  <Pressable
                    key={mode}
                    onPress={() => setInputDevice(mode)}
                    style={[
                      styles.modeBtn,
                      {
                        backgroundColor:
                          inputDevice === mode ? theme.accent : theme.backgroundCard,
                        borderColor: inputDevice === mode ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.filterText,
                        {
                          color: inputDevice === mode ? theme.accentContrast : theme.textSecondary,
                        },
                      ]}>
                      {mode === 'mouse_and_keyboard' ? t('settings.kbm') : t('settings.controller')}
                    </Text>
                  </Pressable>
                ))}
              </View>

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

              {inputDevice === 'mouse_and_keyboard' ? (
                <>
                  <View style={styles.twoCol}>
                    <View style={{ flex: 1, gap: 6 }}>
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
                    <View style={{ flex: 1, gap: 6 }}>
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
                  </View>

                  {liveEdpiPreview ? (
                    <View style={styles.twoCol}>
                      <MetricTile label="eDPI" value={String(liveEdpiPreview.edpi)} tone="accent" />
                      <MetricTile
                        label="cm / 360°"
                        value={`${liveEdpiPreview.cm360} cm`}
                        tone="success"
                      />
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
                <View style={styles.twoCol}>
                  <View style={{ flex: 1, gap: 6 }}>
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
                  <View style={{ flex: 1, gap: 6 }}>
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

              <TextInput
                value={mouseModel}
                onChangeText={setMouseModel}
                placeholder={t('settings.peripheralPlaceholder')}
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

              <ActionPill
                label={
                  createPresetMutation.isPending ? t('common.saving') : t('settings.savePreset')
                }
                disabled={createPresetMutation.isPending}
                onPress={() => createPresetMutation.mutate()}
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
  presetStack: { gap: Spacing.twoHalf },
  presetCard: { gap: 12 },
  presetHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  proCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  proHandle: { fontFamily: DisplayFont.bold, fontSize: 15, letterSpacing: -0.2 },
  orgMiniPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.xs },
  orgMiniText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  presetTitle: { fontSize: 13, fontWeight: '600', opacity: 0.85 },
  badgeStrip: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  deviceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.xs,
    borderWidth: 1,
  },
  deviceBadgeText: { fontSize: 11, fontWeight: '700' },
  metricRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  metricCell: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    borderWidth: 1,
    gap: 2,
  },
  metricGridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  metricCellHalf: {
    width: '48.5%',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
    gap: 2,
  },
  metricVal: {
    fontFamily: DisplayFont.bold,
    fontSize: 19,
    fontVariant: ['tabular-nums'],
  },
  metricValSmall: {
    fontFamily: DisplayFont.bold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  metricKey: { fontSize: 11, fontWeight: '600' },
  crosshairBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  crosshairText: { flex: 1, fontSize: 11, fontFamily: 'monospace' },
  copyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.xs,
  },
  copyText: { fontSize: 11, fontWeight: '700' },
  footerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  cloneButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  subtleAction: { fontSize: 12, fontWeight: '600' },
  primaryLink: { fontSize: 12, fontWeight: '700' },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowPrimary: { fontSize: 15, fontWeight: '700' },
  bodyMuted: { fontSize: 13, lineHeight: 19 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    maxHeight: '90%',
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
    paddingVertical: 12,
    fontSize: 14,
  },
});
