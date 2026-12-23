import {
  calculateCentimetersPerFullRotation,
  calculateEffectiveDotsPerInch,
} from '@gaminghub/shared';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/athetiks/app-icon';
import { showArenaAlert } from '@/components/athetiks/arena-dialog-provider';
import { PlayerAvatar, TeamCrest } from '@/components/athetiks/team-crest';
import {
  ActionPill,
  AthetiksCard,
  GameBadge,
  HairlineDivider,
} from '@/components/athetiks/ui-primitives';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { useOnboarding } from '@/providers/onboarding-provider';
import {
  gamingHubApi,
  resolveApiMediaUrl,
  type SettingPresetRecord,
} from '@/services/api';

const GAME_YAW_TABLE: Array<{ slug: string; label: string; yaw: number }> = [
  { slug: 'valorant', label: 'Valorant', yaw: 0.07 },
  { slug: 'counter-strike-2', label: 'CS2', yaw: 0.022 },
  { slug: 'fortnite', label: 'Fortnite', yaw: 0.005555 },
  { slug: 'rainbow-six-siege', label: 'R6 Siege', yaw: 0.00573 },
  { slug: 'apex-legends', label: 'Apex', yaw: 0.022 },
  { slug: 'overwatch-2', label: 'OW2', yaw: 0.0066 },
];

function getYawForGame(slug?: string | null): number {
  if (!slug) return 0.07;
  const found = GAME_YAW_TABLE.find((g) => g.slug === slug);
  return found?.yaw ?? 0.022;
}

function countryCodeToFlag(code?: string | null): string {
  if (!code || code.length !== 2) return '🌍';
  const upper = code.toUpperCase();
  const points = [...upper].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65);
  return String.fromCodePoint(...points);
}

function formatSettingKey(key: string): string {
  return key
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function SetupDetailModal({
  preset,
  visible,
  userMatchingSetup,
  isOwnedByUser = false,
  cloning = false,
  onClose,
  onClone,
  onDelete,
}: {
  preset: SettingPresetRecord | null;
  visible: boolean;
  userMatchingSetup?: SettingPresetRecord | null;
  isOwnedByUser?: boolean;
  cloning?: boolean;
  onClose: () => void;
  onClone?: (preset: SettingPresetRecord) => void;
  onDelete?: (preset: SettingPresetRecord) => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  const { accessToken } = useAuth();
  const { state: onboardingState, blockUser, markItemReported } = useOnboarding();

  const [copiedCode, setCopiedCode] = useState(false);
  const [targetConvSlug, setTargetConvSlug] = useState<string>('counter-strike-2');
  const [claimOpen, setClaimOpen] = useState(false);
  const [claimPlatform, setClaimPlatform] = useState<'x' | 'twitch' | 'liquipedia' | 'instagram'>('x');
  const [claimProofUrl, setClaimProofUrl] = useState('');
  const [claimChallenge, setClaimChallenge] = useState<{
    id: string;
    code: string;
    proofUrl: string;
  } | null>(null);
  const [claimSubmitting, setClaimSubmitting] = useState(false);

  const dpi = preset?.mouse_dots_per_inch ?? null;
  const sens = preset?.in_game_sensitivity ?? null;
  const isFpsKbm =
    preset?.input_device_type === 'mouse_and_keyboard' &&
    Boolean(dpi && sens) &&
    preset.game?.slug !== 'league-of-legends' &&
    preset.game?.slug !== 'dota-2';

  const edpi = useMemo(() => {
    if (!dpi || !sens) return preset?.effective_dots_per_inch ?? null;
    if (preset?.game?.slug === 'league-of-legends') return dpi;
    return calculateEffectiveDotsPerInch(dpi, sens);
  }, [dpi, sens, preset?.effective_dots_per_inch, preset?.game?.slug]);

  const cm360 = useMemo(() => {
    if (!isFpsKbm || !dpi || !sens) return null;
    return calculateCentimetersPerFullRotation(dpi, sens, getYawForGame(preset?.game?.slug));
  }, [isFpsKbm, dpi, sens, preset?.game?.slug]);

  const convertedSensitivity = useMemo(() => {
    if (!isFpsKbm || !dpi || !sens) return null;
    const sourceYaw = getYawForGame(preset?.game?.slug);
    const targetYaw = getYawForGame(targetConvSlug);
    const converted = (sens * sourceYaw) / targetYaw;
    return Number(converted.toFixed(targetYaw < 0.01 ? 2 : 3));
  }, [isFpsKbm, dpi, sens, preset?.game?.slug, targetConvSlug]);

  if (!preset) return null;

  const pro = preset.esports_player;
  const org = pro?.current_roster?.organization;
  const gameAccent = getGameAccentColor(preset.game?.slug);
  const bannerAccent = pro?.banner_accent_color || gameAccent;
  const bannerUri = resolveApiMediaUrl(pro?.banner_image_address);

  const displayName = pro?.in_game_handle ?? preset.author_display_name ?? preset.preset_title;
  const countryCode = pro?.nationality_country_code ?? preset.author_country_code ?? null;
  const roleLabel = pro?.primary_role ?? preset.author_rank ?? null;

  const videoEntries = Object.entries(preset.video_settings_configuration ?? {});
  const controllerEntries = Object.entries(preset.controller_settings_configuration ?? {});
  const cameraEntries = Object.entries(preset.camera_and_game_specific_configuration ?? {});

  const mouseName =
    (preset.peripherals_configuration?.mouse as string | undefined) ||
    (preset.peripherals_configuration?.device as string | undefined) ||
    null;
  const mouseSpecs = preset.peripherals_configuration?.mouse_specs as string | undefined;
  const keyboardName = preset.peripherals_configuration?.keyboard as string | undefined;
  const keyboardSpecs = preset.peripherals_configuration?.keyboard_specs as string | undefined;

  const userEdpi =
    userMatchingSetup?.effective_dots_per_inch ??
    (userMatchingSetup?.mouse_dots_per_inch && userMatchingSetup?.in_game_sensitivity
      ? calculateEffectiveDotsPerInch(
          userMatchingSetup.mouse_dots_per_inch,
          userMatchingSetup.in_game_sensitivity,
        )
      : null);

  async function handleCopyCrosshair() {
    if (!preset?.crosshair_share_code) return;
    await Clipboard.setStringAsync(preset.crosshair_share_code);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  async function handleStartSecureClaim() {
    if (!pro || !claimProofUrl.trim()) return;
    const normalizedUrl = /^https?:\/\//i.test(claimProofUrl.trim())
      ? claimProofUrl.trim()
      : `https://${claimProofUrl.trim()}`;
    try {
      setClaimSubmitting(true);
      const res = await gamingHubApi.startProClaim({
        requester_gamertag: onboardingState.profileDraft.nickname || 'Jugador',
        target_player_handle: pro.in_game_handle,
        target_team_name: org?.full_name,
        proof_platform: claimPlatform,
        proof_url: normalizedUrl,
      });
      setClaimChallenge({
        id: res.claim.id,
        code: res.claim.verification_code,
        proofUrl: res.claim.proof_url,
      });
      await Clipboard.setStringAsync(res.claim.verification_code);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      Alert.alert(
        'Verificación segura',
        err instanceof Error ? err.message : 'Ingresa un enlace HTTPS válido de tu perfil oficial.',
      );
    } finally {
      setClaimSubmitting(false);
    }
  }

  async function handleVerifyClaimBio() {
    if (!claimChallenge) return;
    try {
      setClaimSubmitting(true);
      const res = await gamingHubApi.verifyProClaimBio(
        claimChallenge.id,
        claimChallenge.proofUrl,
        claimChallenge.code,
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setClaimOpen(false);
      setClaimChallenge(null);
      setClaimProofUrl('');
      Alert.alert(res.verified ? 'Perfil Pro Verificado' : 'Solicitud en revisión segura', res.message);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'No se pudo verificar la bio.');
    } finally {
      setClaimSubmitting(false);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Immersive Pro Banner + Top Bar */}
          <View style={[styles.bannerBox, { backgroundColor: '#13161D' }]}>
            {bannerUri ? (
              <Image source={{ uri: bannerUri }} style={styles.bannerImage} contentFit="cover" />
            ) : (
              <>
                <View
                  style={[
                    styles.bannerAccentGlow,
                    { backgroundColor: bannerAccent, opacity: 0.24 },
                  ]}
                />
                <View
                  style={[
                    styles.bannerAccentStripe,
                    { backgroundColor: bannerAccent, opacity: 0.85 },
                  ]}
                />
                {org?.short_tag ? (
                  <Text style={styles.bannerWatermark}>{org.short_tag}</Text>
                ) : null}
              </>
            )}

            <View style={styles.bannerTopBar}>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                style={[styles.overlayBtn, { backgroundColor: 'rgba(12, 14, 19, 0.78)' }]}>
                <AppIcon
                  name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
                  size={18}
                  color="#FFFFFF"
                />
              </Pressable>

              <GameBadge
                name={preset.game?.full_name ?? 'Esports'}
                slug={preset.game?.slug}
              />
            </View>
          </View>

          {/* Overlapping Avatar + Pro Identity Header */}
          <View style={styles.profileHeader}>
            <View style={styles.avatarRow}>
              <View style={[styles.avatarRing, { borderColor: theme.background }]}>
                <PlayerAvatar
                  handle={displayName}
                  photoUrl={pro?.photo_image_address}
                  size={74}
                  accentColor={bannerAccent}
                />
              </View>

              <View style={styles.headerBadgesRight}>
                {pro ? (
                  <View
                    style={[
                      styles.verifiedPill,
                      { backgroundColor: theme.proSoft, borderColor: theme.proBorder },
                    ]}>
                    <AppIcon
                      name={{ ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' }}
                      size={13}
                      color={theme.pro}
                    />
                    <Text style={[styles.verifiedText, { color: theme.pro }]}>
                      {t('settings.verifiedPro')}
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.verifiedPill,
                      { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                    ]}>
                    <Text style={[styles.verifiedText, { color: theme.accentBright }]}>
                      {t('settings.communityBadge')}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.identityBlock}>
              <View style={styles.handleRow}>
                <Text style={[styles.handleTitle, { color: theme.text }]}>{displayName}</Text>
                {countryCode ? (
                  <View
                    style={[
                      styles.countryChip,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <Text style={styles.countryFlag}>{countryCodeToFlag(countryCode)}</Text>
                    <Text style={[styles.countryCode, { color: theme.textSecondary }]}>
                      {countryCode.toUpperCase()}
                    </Text>
                  </View>
                ) : null}
              </View>

              {pro?.full_legal_name ? (
                <Text style={[styles.realName, { color: theme.textSecondary }]}>
                  {pro.full_legal_name}
                </Text>
              ) : null}

              {/* Team + Role Row */}
              <View style={styles.teamRoleRow}>
                {org ? (
                  <View
                    style={[
                      styles.teamChip,
                      { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                    ]}>
                    <TeamCrest
                      tag={org.short_tag}
                      logoUrl={org.logo_image_address}
                      size={22}
                    />
                    <Text style={[styles.teamChipText, { color: theme.text }]}>
                      {org.full_name}
                    </Text>
                  </View>
                ) : null}

                {roleLabel ? (
                  <View
                    style={[
                      styles.roleChip,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.roleChipText, { color: theme.accentBright }]}>
                      {roleLabel}
                    </Text>
                  </View>
                ) : null}
              </View>

              {preset.preset_description ? (
                <Text style={[styles.description, { color: theme.textSecondary }]}>
                  {preset.preset_description}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.bodyStack}>
            {/* Compare vs User's own setup */}
            {userEdpi && edpi && !isOwnedByUser ? (
              <AthetiksCard highlighted style={styles.compareCard}>
                <Text style={[styles.compareEyebrow, { color: theme.accentBright }]}>
                  {t('settings.compareTitle')}
                </Text>
                <View style={styles.compareGrid}>
                  <View style={styles.compareCol}>
                    <Text style={[styles.compareLabel, { color: theme.textMuted }]}>Tu eDPI</Text>
                    <Text style={[styles.compareVal, { color: theme.text }]}>{userEdpi}</Text>
                  </View>
                  <View style={styles.compareCol}>
                    <Text style={[styles.compareLabel, { color: theme.textMuted }]}>
                      {displayName}
                    </Text>
                    <Text style={[styles.compareVal, { color: theme.accentBright }]}>{edpi}</Text>
                  </View>
                  <View style={styles.compareCol}>
                    <Text style={[styles.compareLabel, { color: theme.textMuted }]}>Delta</Text>
                    <Text
                      style={[
                        styles.compareVal,
                        { color: edpi >= userEdpi ? theme.success : theme.pro },
                      ]}>
                      {edpi >= userEdpi ? '+' : ''}
                      {Math.round(((edpi - userEdpi) / userEdpi) * 100)}%
                    </Text>
                  </View>
                </View>
              </AthetiksCard>
            ) : null}

            {/* SECTION 1: MOUSE & SENSITIVITY (or CONTROLLER) */}
            {preset.input_device_type === 'mouse_and_keyboard' ? (
              <AthetiksCard style={styles.sectionCard}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  {t('settings.sectionMouseSens')}
                </Text>
                <View style={styles.kpiGrid}>
                  <KpiBox label="DPI" value={dpi ? String(dpi) : '—'} />
                  <KpiBox label={t('settings.sensitivity')} value={sens ? String(sens) : '—'} />
                  <KpiBox label="eDPI" value={edpi ? String(edpi) : '—'} accent />
                  {cm360 ? <KpiBox label="cm/360°" value={`${cm360}`} /> : null}
                  {preset.polling_rate_hertz ? (
                    <KpiBox
                      label={t('settings.pollingRate')}
                      value={`${preset.polling_rate_hertz}Hz`}
                    />
                  ) : null}
                  {preset.scoped_sensitivity_multiplier ? (
                    <KpiBox
                      label={t('settings.scopedSens')}
                      value={String(preset.scoped_sensitivity_multiplier)}
                    />
                  ) : null}
                </View>

                {/* 1-Tap Sensitivity Converter */}
                {isFpsKbm && convertedSensitivity !== null ? (
                  <View
                    style={[
                      styles.converterBox,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.converterTitle, { color: theme.text }]}>
                      {t('settings.converterTitle')}
                    </Text>
                    <Text style={[styles.converterSub, { color: theme.textMuted }]}>
                      {t('settings.converterSubtitle')}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.convChipRow}>
                      {GAME_YAW_TABLE.filter((g) => g.slug !== preset.game?.slug).map((g) => {
                        const active = targetConvSlug === g.slug;
                        return (
                          <Pressable
                            key={g.slug}
                            onPress={() => {
                              setTargetConvSlug(g.slug);
                              Haptics.selectionAsync().catch(() => {});
                            }}
                            style={[
                              styles.convChip,
                              {
                                backgroundColor: active
                                  ? theme.accentSoft
                                  : theme.backgroundCard,
                                borderColor: active ? theme.accent : theme.border,
                              },
                            ]}>
                            <Text
                              style={[
                                styles.convChipText,
                                { color: active ? theme.accentBright : theme.textSecondary },
                              ]}>
                              {g.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                    <View style={styles.convResultRow}>
                      <Text style={[styles.convResultLabel, { color: theme.textSecondary }]}>
                        {GAME_YAW_TABLE.find((g) => g.slug === targetConvSlug)?.label} ({dpi} DPI)
                      </Text>
                      <Text style={[styles.convResultVal, { color: theme.accentBright }]}>
                        {convertedSensitivity}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </AthetiksCard>
            ) : (
              <AthetiksCard style={styles.sectionCard}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  {t('settings.sectionController')}
                </Text>
                <View style={styles.kvGrid}>
                  {controllerEntries.map(([k, v]) => (
                    <KvRow key={k} label={formatSettingKey(k)} value={String(v)} />
                  ))}
                </View>
              </AthetiksCard>
            )}

            {/* SECTION 2: CROSSHAIR & CAMERA / GAME SETTINGS */}
            {preset.crosshair_share_code ? (
              <AthetiksCard style={styles.sectionCard}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    {t('settings.sectionCrosshair')}
                  </Text>
                  <Pressable
                    onPress={handleCopyCrosshair}
                    style={[
                      styles.copyBtn,
                      {
                        backgroundColor: copiedCode ? theme.successSoft : theme.accentSoft,
                        borderColor: copiedCode ? theme.success : theme.accentBorder,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.copyBtnText,
                        { color: copiedCode ? theme.success : theme.accentBright },
                      ]}>
                      {copiedCode ? `✓ ${t('common.copied')}` : t('common.copy')}
                    </Text>
                  </Pressable>
                </View>
                <View
                  style={[
                    styles.codeBox,
                    { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                  ]}>
                  <Text
                    style={[styles.codeText, { color: theme.textSecondary }]}
                    selectable
                    numberOfLines={2}>
                    {preset.crosshair_share_code}
                  </Text>
                </View>
              </AthetiksCard>
            ) : null}

            {cameraEntries.length > 0 ? (
              <AthetiksCard style={styles.sectionCard}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  {t('settings.sectionCamera')}
                </Text>
                <View style={styles.kvGrid}>
                  {cameraEntries.map(([k, v]) => (
                    <KvRow key={k} label={formatSettingKey(k)} value={String(v)} />
                  ))}
                </View>
              </AthetiksCard>
            ) : null}

            {/* SECTION 3: VIDEO & GRAPHICS */}
            {(preset.resolution_width_pixels || videoEntries.length > 0) ? (
              <AthetiksCard style={styles.sectionCard}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  {t('settings.sectionVideo')}
                </Text>
                <View style={styles.kpiGrid}>
                  {preset.resolution_width_pixels && preset.resolution_height_pixels ? (
                    <KpiBox
                      half
                      label={t('settings.resolution')}
                      value={`${preset.resolution_width_pixels}×${preset.resolution_height_pixels}`}
                    />
                  ) : null}
                  {preset.aspect_ratio_label ? (
                    <KpiBox half label={t('settings.aspectRatio')} value={preset.aspect_ratio_label} />
                  ) : null}
                  {preset.display_refresh_rate_hertz ? (
                    <KpiBox
                      half
                      label={t('settings.refreshRate')}
                      value={`${preset.display_refresh_rate_hertz}Hz`}
                      accent
                    />
                  ) : null}
                  {preset.field_of_view_degrees ? (
                    <KpiBox half label="FOV" value={`${preset.field_of_view_degrees}°`} />
                  ) : null}
                </View>
                {videoEntries.length > 0 ? (
                  <>
                    <HairlineDivider />
                    <View style={styles.kvGrid}>
                      {videoEntries.map(([k, v]) => (
                        <KvRow key={k} label={formatSettingKey(k)} value={String(v)} />
                      ))}
                    </View>
                  </>
                ) : null}
              </AthetiksCard>
            ) : null}

            {/* SECTION 4: PERIPHERALS (ONLY MOUSE & KEYBOARD) */}
            {(mouseName || keyboardName) ? (
              <AthetiksCard style={styles.sectionCard}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  {t('settings.sectionPeripherals')}
                </Text>
                {mouseName ? (
                  <View
                    style={[
                      styles.gearRow,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <View style={[styles.gearIconWrap, { backgroundColor: theme.accentSoft }]}>
                      <AppIcon
                        name={{ ios: 'computermouse.fill', android: 'mouse', web: 'mouse' }}
                        size={16}
                        color={theme.accentBright}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.gearLabel, { color: theme.textMuted }]}>
                        {t('settings.mouseLabel')}
                      </Text>
                      <Text style={[styles.gearName, { color: theme.text }]}>{mouseName}</Text>
                      {mouseSpecs ? (
                        <Text style={[styles.gearSpecs, { color: theme.textSecondary }]}>
                          {mouseSpecs}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}

                {keyboardName ? (
                  <View
                    style={[
                      styles.gearRow,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <View style={[styles.gearIconWrap, { backgroundColor: theme.proSoft }]}>
                      <AppIcon
                        name={{ ios: 'keyboard.fill', android: 'keyboard', web: 'keyboard' }}
                        size={16}
                        color={theme.pro}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.gearLabel, { color: theme.textMuted }]}>
                        {t('settings.keyboardLabel')}
                      </Text>
                      <Text style={[styles.gearName, { color: theme.text }]}>{keyboardName}</Text>
                      {keyboardSpecs ? (
                        <Text style={[styles.gearSpecs, { color: theme.textSecondary }]}>
                          {keyboardSpecs}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </AthetiksCard>
            ) : null}

            {/* Primary Actions */}
            {isOwnedByUser && onDelete ? (
              <ActionPill
                label={t('common.delete')}
                variant="danger"
                onPress={() => onDelete(preset)}
              />
            ) : onClone ? (
              <View style={{ gap: 10 }}>
                <ActionPill
                  label={cloning ? t('settings.cloning') : t('settings.clone')}
                  disabled={cloning}
                  onPress={() => onClone(preset)}
                />
                {!pro ? (
                  <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20, paddingTop: 4 }}>
                    <Pressable
                      onPress={() => {
                        showArenaAlert(
                          'Reportar setup',
                          `¿Deseas reportar "${preset.preset_title}" por contenido ofensivo o spam? Revisamos todos los reportes en menos de 24 horas.`,
                          [
                            { text: t('common.cancel'), style: 'cancel' },
                            {
                              text: t('common.report'),
                              style: 'destructive',
                              onPress: async () => {
                                await markItemReported(preset.id);
                                if (accessToken) {
                                  gamingHubApi
                                    .reportContent(accessToken, {
                                      reported_entity_type: 'setting_preset',
                                      reported_entity_id: preset.id,
                                      reason_category: 'inappropriate_media',
                                    })
                                    .catch(() => {});
                                }
                                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                                onClose();
                              },
                            },
                          ],
                        );
                      }}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>
                        Reportar contenido
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        const author = preset.author_display_name || displayName;
                        showArenaAlert(
                          `Bloquear a ${author}`,
                          'Ocultaremos de inmediato todos los setups y publicaciones de este usuario en tu feed.',
                          [
                            { text: t('common.cancel'), style: 'cancel' },
                            {
                              text: 'Bloquear',
                              style: 'destructive',
                              onPress: async () => {
                                await blockUser(author);
                                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                                onClose();
                              },
                            },
                          ],
                        );
                      }}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: theme.live }}>
                        Bloquear usuario
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Pro Player Profile Claim CTA (attracts pros to create their own banner!) */}
            {pro ? (
              <View
                style={[
                  styles.claimCard,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.proBorder },
                ]}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.claimTitle, { color: theme.pro }]}>
                    {t('settings.claimBannerTitle')}
                  </Text>
                  <Text style={[styles.claimSubtitle, { color: theme.textSecondary }]}>
                    {t('settings.claimBannerSubtitle')}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setClaimOpen(true)}
                  style={[
                    styles.claimBtn,
                    { backgroundColor: theme.proSoft, borderColor: theme.proBorder },
                  ]}>
                  <Text style={[styles.claimBtnText, { color: theme.pro }]}>
                    {t('settings.claimCta')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </ScrollView>

        {/* Anti-Impersonation 2-Step Pro Verification Modal */}
        <Modal
          visible={claimOpen}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setClaimOpen(false)}>
          <KeyboardAvoidingView
            style={[styles.claimModalBackdrop, { justifyContent: 'flex-end', paddingBottom: 24 }]}
            behavior="padding"
            keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
            <View
              style={[
                styles.claimModalCard,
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
              <Text style={[styles.claimModalTitle, { color: theme.text }]}>
                Verificación Pro Segura · {pro?.in_game_handle}
              </Text>

              {!claimChallenge ? (
                <>
                  <Text style={[styles.claimSubtitle, { color: theme.textSecondary }]}>
                    Para evitar suplantaciones, generaremos un código único que deberás colocar
                    temporalmente en la bio de tu cuenta oficial (X, Twitch, Liquipedia o Instagram).
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {(['x', 'twitch', 'liquipedia', 'instagram'] as const).map((plat) => {
                      const active = claimPlatform === plat;
                      return (
                        <Pressable
                          key={plat}
                          onPress={() => setClaimPlatform(plat)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 6,
                            backgroundColor: active ? theme.accent : theme.backgroundElevated,
                          }}>
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: active ? '#FFFFFF' : theme.textSecondary,
                            }}>
                            {plat === 'x'
                              ? 'X / Twitter'
                              : plat === 'twitch'
                                ? 'Twitch'
                                : plat === 'liquipedia'
                                  ? 'Liquipedia'
                                  : 'Instagram'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <TextInput
                    value={claimProofUrl}
                    onChangeText={setClaimProofUrl}
                    autoCapitalize="none"
                    keyboardType="url"
                    placeholder={
                      claimPlatform === 'twitch'
                        ? 'https://twitch.tv/tu_canal'
                        : claimPlatform === 'liquipedia'
                          ? 'https://liquipedia.net/...'
                          : claimPlatform === 'instagram'
                            ? 'https://instagram.com/tu_usuario'
                            : 'https://x.com/tu_usuario'
                    }
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.claimInput,
                      {
                        backgroundColor: theme.backgroundElevated,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                  <View style={styles.claimModalActions}>
                    <ActionPill
                      label={t('common.cancel')}
                      variant="secondary"
                      onPress={() => setClaimOpen(false)}
                    />
                    <ActionPill
                      label={claimSubmitting ? 'Generando...' : 'Generar código seguro'}
                      variant="pro"
                      disabled={claimSubmitting || !claimProofUrl.trim()}
                      onPress={handleStartSecureClaim}
                    />
                  </View>
                </>
              ) : (
                <>
                  <Text style={[styles.claimSubtitle, { color: theme.textSecondary }]}>
                    Paso 2: pega este código temporalmente en tu bio oficial (ya fue copiado al
                    portapapeles) y presiona verificar. Si no se detecta al instante, pasa a
                    revisión manual del desarrollador.
                  </Text>
                  <Pressable
                    onPress={() => Clipboard.setStringAsync(claimChallenge.code)}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      backgroundColor: theme.backgroundElevated,
                      alignItems: 'center',
                    }}>
                    <Text
                      style={{
                        fontSize: 22,
                        fontWeight: '800',
                        letterSpacing: 2,
                        color: theme.accent,
                      }}>
                      {claimChallenge.code}
                    </Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                      Toca para volver a copiar
                    </Text>
                  </Pressable>
                  <View style={styles.claimModalActions}>
                    <ActionPill
                      label="Cerrar"
                      variant="secondary"
                      onPress={() => {
                        setClaimOpen(false);
                        setClaimChallenge(null);
                      }}
                    />
                    <ActionPill
                      label={claimSubmitting ? 'Verificando...' : 'Verificar bio ahora'}
                      variant="pro"
                      disabled={claimSubmitting}
                      onPress={handleVerifyClaimBio}
                    />
                  </View>
                </>
              )}
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

function KpiBox({
  label,
  value,
  accent = false,
  half = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
  half?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.kpiBox,
        half && styles.kpiBoxHalf,
        { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
      ]}>
      <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>{label}</Text>
      <Text
        style={[styles.kpiValue, { color: accent ? theme.accentBright : theme.text }]}
        numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function KvRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.kvRow, { borderBottomColor: theme.separator }]}>
      <Text style={[styles.kvLabel, { color: theme.textMuted }]}>{label}</Text>
      <Text style={[styles.kvValue, { color: theme.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 48 },

  bannerBox: {
    height: 126,
    position: 'relative',
    overflow: 'hidden',
  },
  bannerImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  bannerAccentGlow: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 240,
    height: 200,
    borderRadius: 120,
  },
  bannerAccentStripe: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  bannerWatermark: {
    position: 'absolute',
    right: 16,
    bottom: 8,
    fontFamily: DisplayFont.bold,
    fontSize: 54,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.06)',
    letterSpacing: 3,
  },
  bannerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  overlayBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },

  profileHeader: {
    paddingHorizontal: Spacing.three,
    marginTop: -36,
    gap: 10,
    marginBottom: Spacing.three,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  avatarRing: {
    borderWidth: 4,
    borderRadius: 42,
  },
  headerBadgesRight: { paddingBottom: 4 },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  verifiedText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },

  identityBlock: { gap: 6 },
  handleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  handleTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  countryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  countryFlag: { fontSize: 13 },
  countryCode: { fontSize: 11, fontWeight: '800' },
  realName: { fontSize: 13, fontWeight: '600' },

  teamRoleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 },
  teamChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  teamChipText: { fontSize: 12, fontWeight: '700' },
  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  roleChipText: { fontSize: 12, fontWeight: '700' },
  description: { fontSize: 13, lineHeight: 19, marginTop: 2 },

  bodyStack: { paddingHorizontal: Spacing.three, gap: Spacing.three },
  sectionCard: { padding: Spacing.three, gap: Spacing.two },
  sectionTitle: { fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  compareCard: { padding: Spacing.three, gap: 8 },
  compareEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' },
  compareGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  compareCol: { alignItems: 'center', flex: 1, gap: 2 },
  compareLabel: { fontSize: 11, fontWeight: '600' },
  compareVal: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiBox: {
    width: '31%',
    minWidth: 96,
    flexGrow: 1,
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 3,
  },
  kpiBoxHalf: {
    width: '47%',
  },
  kpiLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  kpiValue: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },

  converterBox: {
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 8,
    marginTop: 4,
  },
  converterTitle: { fontSize: 13, fontWeight: '800' },
  converterSub: { fontSize: 11 },
  convChipRow: { gap: 6 },
  convChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  convChipText: { fontSize: 11, fontWeight: '700' },
  convResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  convResultLabel: { fontSize: 12, fontWeight: '700' },
  convResultVal: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },

  copyBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  copyBtnText: { fontSize: 11, fontWeight: '800' },
  codeBox: {
    padding: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  codeText: { fontSize: 12, fontFamily: 'monospace' },

  kvGrid: { gap: 2 },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  kvLabel: { fontSize: 12, fontWeight: '600', flex: 1 },
  kvValue: { fontSize: 12, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },

  gearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  gearIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearLabel: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  gearName: { fontSize: 14, fontWeight: '800' },
  gearSpecs: { fontSize: 11, fontWeight: '600' },

  claimCard: {
    padding: 14,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 10,
  },
  claimTitle: { fontSize: 13, fontWeight: '800' },
  claimSubtitle: { fontSize: 12, lineHeight: 17 },
  claimBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  claimBtnText: { fontSize: 12, fontWeight: '800' },

  claimModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  claimModalCard: {
    width: '100%',
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.four,
    gap: 12,
  },
  claimModalTitle: { fontSize: 16, fontWeight: '800' },
  claimInput: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  claimModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
});
