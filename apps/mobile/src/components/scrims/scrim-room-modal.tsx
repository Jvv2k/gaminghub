import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/athetiks/app-icon';
import {
  ActionPill,
  AthetiksCard,
  GameBadge,
} from '@/components/athetiks/ui-primitives';
import { DisplayFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/providers/i18n-provider';
import {
  gamingHubApi,
  type RosterCheckInSlot,
  type ScannedScoreboardResult,
  type ScrimHubChallenge,
} from '@/services/api';

export function ScrimRoomModal({
  challenge,
  visible,
  captainHandle,
  onClose,
  onChallengeUpdated,
}: {
  challenge: ScrimHubChallenge | null;
  visible: boolean;
  captainHandle: string;
  onClose: () => void;
  onChallengeUpdated: (updated: ScrimHubChallenge) => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();

  const [vetoBusy, setVetoBusy] = useState(false);
  const [checkinBusy, setCheckinBusy] = useState(false);
  const [fillBusy, setFillBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [copiedLobby, setCopiedLobby] = useState(false);
  const [scanResult, setScanResult] = useState<ScannedScoreboardResult | null>(null);

  const [homeScoreText, setHomeScoreText] = useState('13');
  const [awayScoreText, setAwayScoreText] = useState('9');
  const [resultMapText, setResultMapText] = useState('');

  useEffect(() => {
    setScanResult(null);
    if (challenge?.result) {
      setHomeScoreText(String(challenge.result.home_score));
      setAwayScoreText(String(challenge.result.away_score));
      setResultMapText(challenge.result.map_name);
    } else if (challenge) {
      setHomeScoreText(challenge.game_slug === 'rainbow-six-siege' ? '7' : '13');
      setAwayScoreText(challenge.game_slug === 'rainbow-six-siege' ? '5' : '9');
      setResultMapText(challenge.map_veto?.picked_maps[0]?.map ?? '');
    }
  }, [challenge?.id]);

  if (!challenge) return null;

  async function handleCopyLobby() {
    if (!challenge?.discord_channel?.lobby_code) return;
    await Clipboard.setStringAsync(challenge.discord_channel.lobby_code);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopiedLobby(true);
    setTimeout(() => setCopiedLobby(false), 1800);
  }

  async function handleShareInviteLink() {
    if (!challenge?.roster_checkin) return;
    const message = `⚔️ ¡Únete al roster para nuestra scrim de ${challenge.game_name} (${challenge.scheduled_time_label} vs ${challenge.host_team_name}) en GamingHub!\n${challenge.roster_checkin.invite_link}`;
    try {
      await Share.share({ message });
    } catch {
      await Clipboard.setStringAsync(challenge.roster_checkin.invite_link);
      Alert.alert(t('scrims.inviteLinkCta'), t('common.copied'));
    }
  }

  async function handleCheckInUpdate(
    slotNumber: number,
    status: RosterCheckInSlot['status'],
    playerHandle?: string | null,
  ) {
    if (!challenge) return;
    try {
      setCheckinBusy(true);
      const { challenge: updated } = await gamingHubApi.updateRosterCheckIn(challenge.id, {
        side: 'guest',
        slot_number: slotNumber,
        status,
        player_handle: playerHandle,
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      onChallengeUpdated(updated);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setCheckinBusy(false);
    }
  }

  async function handleRequestUrgentFill(role: string) {
    if (!challenge) return;
    try {
      setFillBusy(true);
      await gamingHubApi.createLftListing({
        kind: 'lfp',
        game_slug: challenge.game_slug,
        game_name: challenge.game_name,
        title: `URGENTE · Buscamos 1 ${role} para Scrim (${challenge.scheduled_time_label})`,
        author_handle: captainHandle,
        role_needed_or_played: role,
        rank_label: challenge.rank_requirement,
        region: challenge.region,
        availability: challenge.scheduled_time_label,
        discord_handle: `@${captainHandle.toLowerCase()}`,
        bio: `Suplente rápido para scrim BO${challenge.best_of} vs ${challenge.host_team_name}. Canal Discord listo.`,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert(t('scrims.requestFill'), t('scrims.fillPostedMsg'));
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setFillBusy(false);
    }
  }

  async function handleGuidedVeto(mapName: string) {
    if (!challenge) return;
    try {
      setVetoBusy(true);
      const { challenge: updated } = await gamingHubApi.applyMapVeto(challenge.id, {
        map_name: mapName,
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      onChallengeUpdated(updated);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setVetoBusy(false);
    }
  }

  async function handleAiScan() {
    if (!challenge) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      let base64 = 'ZGVtby1zY3JlZW5zaG90';
      let mime = 'image/jpeg';

      if (perm.granted) {
        const picked = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.6,
          base64: true,
        });
        if (!picked.canceled && picked.assets[0]?.base64) {
          base64 = picked.assets[0].base64;
          mime = picked.assets[0].mimeType || 'image/jpeg';
        } else if (picked.canceled) {
          return;
        }
      }

      setScanBusy(true);
      const { scan } = await gamingHubApi.scanScoreboard({
        image_base64: base64,
        mime_type: mime,
        game_slug: challenge.game_slug,
      });
      setScanResult(scan);
      setHomeScoreText(String(scan.rounds_won));
      setAwayScoreText(String(scan.rounds_lost));
      setResultMapText(scan.map_name);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setScanBusy(false);
    }
  }

  async function handleReportResult(source: 'auto_api' | 'ai_scan' | 'manual') {
    if (!challenge) return;
    try {
      setReportBusy(true);
      const { challenge: updated } = await gamingHubApi.reportScrimResult(challenge.id, {
        home_score: Number(homeScoreText) || 0,
        away_score: Number(awayScoreText) || 0,
        map_name: resultMapText.trim() || undefined,
        reported_by: captainHandle,
        source,
        confirm_opponent: true,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onChallengeUpdated(updated);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setReportBusy(false);
    }
  }

  const veto = challenge.map_veto;
  const checkin = challenge.roster_checkin;
  const isBanTurn = veto?.next_action === 'ban';
  const totalVetoSteps = veto?.sequence.length ?? 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        {/* Top Bar */}
        <View style={[styles.topBar, { borderBottomColor: theme.separator }]}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={[
              styles.iconBtn,
              { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
            ]}>
            <AppIcon
              name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
              size={18}
              color={theme.text}
            />
          </Pressable>
          <GameBadge name={challenge.game_name} slug={challenge.game_slug} />
          <View
            style={[
              styles.boBadge,
              { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
            ]}>
            <Text style={[styles.boText, { color: theme.accentBright }]}>
              BO{challenge.best_of}
            </Text>
          </View>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 }]}
          keyboardShouldPersistTaps="handled">
          {/* Matchup Hero */}
          <AthetiksCard highlighted style={styles.heroCard}>
            <View style={styles.rowBetween}>
              <Text style={[styles.metaLabel, { color: theme.accentBright }]}>
                {challenge.scheduled_time_label} · {challenge.region}
              </Text>
              <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                {challenge.rank_requirement}
              </Text>
            </View>

            <View style={styles.matchupRow}>
              <View style={styles.teamCol}>
                <Text style={[styles.teamName, { color: theme.text }]}>
                  {challenge.host_team_name}
                </Text>
                <Text style={[styles.reliabilityText, { color: theme.success }]}>
                  ✓ {challenge.host_reliability_pct}% {t('scrims.reliable')}
                </Text>
              </View>

              <Text style={[styles.vsScore, { color: theme.text }]}>
                {challenge.result
                  ? `${challenge.result.home_score} : ${challenge.result.away_score}`
                  : 'VS'}
              </Text>

              <View style={[styles.teamCol, { alignItems: 'flex-end' }]}>
                <Text style={[styles.teamName, { color: theme.text, textAlign: 'right' }]}>
                  {challenge.guest_team_name ?? 'TBD'}
                </Text>
                {challenge.guest_reliability_pct ? (
                  <Text style={[styles.reliabilityText, { color: theme.success }]}>
                    ✓ {challenge.guest_reliability_pct}% {t('scrims.reliable')}
                  </Text>
                ) : null}
              </View>
            </View>

            {challenge.result?.verified ? (
              <View style={[styles.verifiedBanner, { backgroundColor: theme.successSoft }]}>
                <Text style={[styles.verifiedBannerText, { color: theme.success }]}>
                  ✓ {t('scrims.verifiedBadge')} · {challenge.result.map_name}
                </Text>
              </View>
            ) : null}
          </AthetiksCard>

          {/* 1. LIVE ROSTER CHECK-IN (5/5 slots, Invite Link, Urgent Fill) */}
          {checkin ? (
            <AthetiksCard style={styles.sectionCard}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    {t('scrims.rosterCheckInTitle')}
                  </Text>
                  <Text style={[styles.subMeta, { color: theme.textMuted }]}>
                    {challenge.host_team_name}: {checkin.host_confirmed_count}/{checkin.required_players}{' '}
                    {t('scrims.rosterReady')} · {challenge.guest_team_name}:{' '}
                    {checkin.guest_confirmed_count}/{checkin.required_players}{' '}
                    {t('scrims.rosterReady')}
                  </Text>
                </View>

                {checkin.is_fully_verified ? (
                  <View style={[styles.verifiedPill, { backgroundColor: theme.successSoft }]}>
                    <Text style={[styles.verifiedPillText, { color: theme.success }]}>
                      ✓ {checkin.required_players}/{checkin.required_players}
                    </Text>
                  </View>
                ) : (
                  <Pressable
                    onPress={handleShareInviteLink}
                    style={[
                      styles.invitePill,
                      { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                    ]}>
                    <Text style={[styles.invitePillText, { color: theme.accentBright }]}>
                      + {t('scrims.inviteLinkCta')}
                    </Text>
                  </Pressable>
                )}
              </View>

              <View style={styles.slotList}>
                {checkin.guest_slots.map((slot) => {
                  const isConfirmed = slot.status === 'confirmed';
                  const isExternal = slot.status === 'external_guest';
                  const isInvited = slot.status === 'invited';
                  const needsFill = slot.status === 'empty' || slot.status === 'declined';

                  return (
                    <View
                      key={`slot-${slot.slot_number}`}
                      style={[
                        styles.slotRow,
                        {
                          backgroundColor: theme.backgroundElevated,
                          borderColor: isConfirmed
                            ? 'rgba(16, 185, 129, 0.4)'
                            : needsFill
                              ? 'rgba(255, 90, 54, 0.35)'
                              : theme.border,
                        },
                      ]}>
                      <View
                        style={[
                          styles.slotDot,
                          {
                            backgroundColor: isConfirmed
                              ? theme.success
                              : isExternal
                                ? theme.pro
                                : isInvited
                                  ? theme.accentBright
                                  : theme.textMuted,
                          },
                        ]}
                      />
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text style={[styles.slotName, { color: theme.text }]}>
                          {slot.player_handle || `Slot ${slot.slot_number} (${slot.role})`}
                          {slot.is_captain ? ' · CAP' : ''}
                        </Text>
                        <Text style={[styles.slotRole, { color: theme.textMuted }]}>
                          {slot.role} ·{' '}
                          {isConfirmed
                            ? 'Confirmado'
                            : isExternal
                              ? 'Invitado externo'
                              : isInvited
                                ? 'Invitación enviada'
                                : slot.status === 'declined'
                                  ? 'No puede asistir'
                                  : 'Sin jugador'}
                        </Text>
                      </View>

                      {isInvited ? (
                        <View style={styles.slotActionGroup}>
                          <Pressable
                            disabled={checkinBusy}
                            onPress={() => handleCheckInUpdate(slot.slot_number, 'confirmed')}
                            style={[styles.miniActionBtn, { backgroundColor: theme.successSoft }]}>
                            <Text style={[styles.miniActionText, { color: theme.success }]}>
                              ✓ {t('scrims.confirmSlot')}
                            </Text>
                          </Pressable>
                          <Pressable
                            disabled={checkinBusy}
                            onPress={() => handleCheckInUpdate(slot.slot_number, 'declined')}
                            style={[styles.miniActionBtn, { backgroundColor: theme.liveSoft }]}>
                            <Text style={[styles.miniActionText, { color: theme.live }]}>✕</Text>
                          </Pressable>
                        </View>
                      ) : needsFill ? (
                        <View style={styles.slotActionGroup}>
                          <Pressable
                            disabled={fillBusy}
                            onPress={() => handleRequestUrgentFill(slot.role)}
                            style={[styles.miniActionBtn, { backgroundColor: theme.proSoft }]}>
                            <Text style={[styles.miniActionText, { color: theme.pro }]}>
                              {t('scrims.requestFill')}
                            </Text>
                          </Pressable>
                          <Pressable
                            disabled={checkinBusy}
                            onPress={() =>
                              handleCheckInUpdate(
                                slot.slot_number,
                                'external_guest',
                                `Invitado #${slot.slot_number}`,
                              )
                            }
                            style={[
                              styles.miniActionBtn,
                              { backgroundColor: theme.backgroundCard, borderColor: theme.border, borderWidth: 1 },
                            ]}>
                            <Text style={[styles.miniActionText, { color: theme.textSecondary }]}>
                              {t('scrims.markExternal')}
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </AthetiksCard>
          ) : null}

          {/* 2. AUTOMATIC DISCORD CHANNEL */}
          {challenge.discord_channel ? (
            <AthetiksCard style={[styles.sectionCard, { borderColor: 'rgba(88, 101, 242, 0.45)' }]}>
              <View style={styles.rowBetween}>
                <View style={styles.discordTitleRow}>
                  <View style={styles.discordDot} />
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    {t('scrims.discordChannelTitle')}
                  </Text>
                </View>
                <Text style={styles.discordModeTag}>DISCORD BOT</Text>
              </View>

              <View
                style={[
                  styles.channelBox,
                  { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                ]}>
                <Text style={[styles.channelName, { color: '#8EA1FF' }]}>
                  {challenge.discord_channel.channel_name}
                </Text>
                <Text style={[styles.channelCaptains, { color: theme.textMuted }]}>
                  Capitanes: {challenge.discord_channel.auto_invited_captains.join(' · ')}
                </Text>
              </View>

              <View style={styles.rowBetween}>
                <View>
                  <Text style={[styles.tinyLabel, { color: theme.textMuted }]}>
                    {t('scrims.lobbyCode')}
                  </Text>
                  <Text style={[styles.lobbyCodeText, { color: theme.text }]}>
                    {challenge.discord_channel.lobby_code}
                  </Text>
                </View>
                <Pressable
                  onPress={handleCopyLobby}
                  style={[
                    styles.smallPill,
                    { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                  ]}>
                  <Text style={[styles.smallPillText, { color: theme.accentBright }]}>
                    {copiedLobby ? `✓ ${t('common.copied')}` : t('common.copy')}
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => WebBrowser.openBrowserAsync(challenge.discord_channel!.channel_url)}
                style={styles.discordBtn}>
                <Text style={styles.discordBtnText}>{t('scrims.openDiscord')}</Text>
                <AppIcon
                  name={{ ios: 'arrow.up.right', android: 'open_in_new', web: 'open_in_new' }}
                  size={15}
                  color="#FFFFFF"
                />
              </Pressable>
            </AthetiksCard>
          ) : null}

          {/* 3. STEP-BY-STEP GUIDED MAP VETO (Official Game Rules or GamingHub Quick) */}
          {veto ? (
            <AthetiksCard style={styles.sectionCard}>
              <View style={{ gap: 4 }}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    {t('scrims.mapVetoTitle')}
                  </Text>
                  <View
                    style={[
                      styles.modePill,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.modePillText, { color: theme.textSecondary }]}>
                      {veto.mode === 'official'
                        ? t('scrims.vetoOfficial')
                        : t('scrims.vetoQuick')}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.subMeta, { color: theme.textMuted }]}>{veto.rule_label}</Text>
              </View>

              {/* Active Step Guided Banner */}
              {!veto.is_complete && veto.next_action ? (
                <View
                  style={[
                    styles.guidedStepBanner,
                    {
                      backgroundColor: isBanTurn ? theme.liveSoft : theme.successSoft,
                      borderColor: isBanTurn ? 'rgba(239, 68, 68, 0.35)' : 'rgba(16, 185, 129, 0.35)',
                    },
                  ]}>
                  <Text
                    style={[
                      styles.guidedStepText,
                      { color: isBanTurn ? theme.live : theme.success },
                    ]}>
                    {t('scrims.vetoStep')} {Math.min(veto.current_step_index + 1, totalVetoSteps)}/
                    {totalVetoSteps} · {t('scrims.vetoTurn')} {veto.next_turn_team}:{' '}
                    {isBanTurn ? t('scrims.vetoBan').toUpperCase() : t('scrims.vetoPick').toUpperCase()}
                  </Text>
                </View>
              ) : (
                <View style={[styles.verifiedBanner, { backgroundColor: theme.successSoft }]}>
                  <Text style={[styles.verifiedBannerText, { color: theme.success }]}>
                    ✓ {t('scrims.vetoComplete')}
                  </Text>
                </View>
              )}

              {/* Picked & Banned History */}
              {(veto.picked_maps.length > 0 || veto.banned_maps.length > 0) ? (
                <View style={styles.vetoHistoryWrap}>
                  {veto.picked_maps.map((item) => (
                    <View
                      key={`pick-${item.map}`}
                      style={[styles.vetoChip, { backgroundColor: theme.successSoft }]}>
                      <Text style={[styles.vetoChipText, { color: theme.success }]}>
                        ✓ {item.map} ({item.by_team})
                      </Text>
                    </View>
                  ))}
                  {veto.banned_maps.map((item) => (
                    <View
                      key={`ban-${item.map}`}
                      style={[styles.vetoChip, { backgroundColor: theme.liveSoft }]}>
                      <Text style={[styles.vetoChipText, { color: theme.live }]}>
                        ✕ {item.map} ({item.by_team})
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Available Maps — ONLY showing the single guided action button! */}
              {!veto.is_complete && veto.available_maps.length > 0 ? (
                <View style={styles.vetoList}>
                  {veto.available_maps.map((mapName) => (
                    <View
                      key={mapName}
                      style={[
                        styles.vetoRow,
                        { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                      ]}>
                      <Text style={[styles.vetoMapName, { color: theme.text }]}>{mapName}</Text>
                      <Pressable
                        disabled={vetoBusy}
                        onPress={() => handleGuidedVeto(mapName)}
                        style={[
                          styles.vetoSingleBtn,
                          {
                            backgroundColor: isBanTurn ? theme.liveSoft : theme.successSoft,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.vetoActionText,
                            { color: isBanTurn ? theme.live : theme.success },
                          ]}>
                          {isBanTurn ? `✕ ${t('scrims.vetoBan')}` : `✓ ${t('scrims.vetoPick')}`}
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
            </AthetiksCard>
          ) : null}

          {/* 4. SCRIM RESULT: AI SCOREBOARD SCANNER + AUTO-DETECT + MANUAL */}
          <AthetiksCard style={styles.sectionCard}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {t('scrims.resultTitle')}
            </Text>

            <View style={styles.quickActionRow}>
              <Pressable
                disabled={scanBusy}
                onPress={handleAiScan}
                style={[
                  styles.aiScanBtn,
                  { backgroundColor: theme.proSoft, borderColor: theme.proBorder },
                ]}>
                {scanBusy ? (
                  <ActivityIndicator size="small" color={theme.pro} />
                ) : (
                  <AppIcon
                    name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
                    size={14}
                    color={theme.pro}
                  />
                )}
                <Text style={[styles.aiScanBtnText, { color: theme.pro }]}>
                  {scanBusy ? t('scrims.scanningAi') : t('scrims.scanAiCta')}
                </Text>
              </Pressable>

              <Pressable
                disabled={reportBusy}
                onPress={() => handleReportResult('auto_api')}
                style={[
                  styles.autoDetectBtn,
                  { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                ]}>
                <Text style={[styles.autoDetectText, { color: theme.textSecondary }]}>
                  {t('scrims.autoDetectCta')}
                </Text>
              </Pressable>
            </View>

            {scanResult ? (
              <View
                style={[
                  styles.scanSummaryBox,
                  { backgroundColor: theme.successSoft, borderColor: theme.success },
                ]}>
                <Text style={[styles.scanSummaryTitle, { color: theme.success }]}>
                  IA ({scanResult.confidence_pct}%): {scanResult.map_name} · {scanResult.rounds_won}–
                  {scanResult.rounds_lost} · K/D/A {scanResult.kills}/{scanResult.deaths}/
                  {scanResult.assists}
                </Text>
                <Text style={[styles.scanSummarySub, { color: theme.textSecondary }]}>
                  {scanResult.summary}
                </Text>
              </View>
            ) : null}

            <View style={styles.scoreInputRow}>
              <View style={styles.scoreCol}>
                <Text style={[styles.tinyLabel, { color: theme.textMuted }]} numberOfLines={1}>
                  {challenge.host_team_name}
                </Text>
                <TextInput
                  value={homeScoreText}
                  onChangeText={setHomeScoreText}
                  keyboardType="numeric"
                  style={[
                    styles.scoreInput,
                    {
                      backgroundColor: theme.backgroundElevated,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.scoreDash, { color: theme.textMuted }]}>:</Text>
              <View style={styles.scoreCol}>
                <Text style={[styles.tinyLabel, { color: theme.textMuted }]} numberOfLines={1}>
                  {challenge.guest_team_name ?? 'Rival'}
                </Text>
                <TextInput
                  value={awayScoreText}
                  onChangeText={setAwayScoreText}
                  keyboardType="numeric"
                  style={[
                    styles.scoreInput,
                    {
                      backgroundColor: theme.backgroundElevated,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                />
              </View>
            </View>

            <ActionPill
              label={t('scrims.saveResult')}
              disabled={reportBusy}
              onPress={() => handleReportResult(scanResult ? 'ai_scan' : 'manual')}
            />
          </AthetiksCard>
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  boText: { fontSize: 12, fontWeight: '800' },

  scrollContent: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 48 },
  heroCard: { padding: Spacing.three, gap: 12 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLabel: { fontSize: 11, fontWeight: '700' },
  subMeta: { fontSize: 11, fontWeight: '600' },
  matchupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  teamCol: { flex: 1, gap: 3 },
  teamName: { fontSize: 16, fontWeight: '800' },
  reliabilityText: { fontSize: 11, fontWeight: '700' },
  vsScore: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 8,
  },
  verifiedBanner: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  verifiedBannerText: { fontSize: 12, fontWeight: '800' },

  sectionCard: { padding: Spacing.three, gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  verifiedPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radius.pill },
  verifiedPillText: { fontSize: 11, fontWeight: '800' },
  invitePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  invitePillText: { fontSize: 11, fontWeight: '800' },

  slotList: { gap: 7 },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  slotDot: { width: 8, height: 8, borderRadius: 4 },
  slotName: { fontSize: 13, fontWeight: '700' },
  slotRole: { fontSize: 11 },
  slotActionGroup: { flexDirection: 'row', gap: 5 },
  miniActionBtn: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: Radius.sm },
  miniActionText: { fontSize: 11, fontWeight: '800' },

  discordTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  discordDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#5865F2' },
  discordModeTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#8EA1FF',
    letterSpacing: 0.5,
  },
  channelBox: {
    padding: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 3,
  },
  channelName: { fontSize: 13, fontWeight: '800', fontFamily: 'monospace' },
  channelCaptains: { fontSize: 11, fontWeight: '600' },
  tinyLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  lobbyCodeText: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'monospace',
    letterSpacing: 1,
  },
  smallPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  smallPillText: { fontSize: 11, fontWeight: '800' },
  discordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#5865F2',
    paddingVertical: 12,
    borderRadius: Radius.md,
  },
  discordBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  modePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  modePillText: { fontSize: 10, fontWeight: '700' },
  guidedStepBanner: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  guidedStepText: { fontSize: 12, fontWeight: '800', textAlign: 'center' },
  vetoHistoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  vetoChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: Radius.sm },
  vetoChipText: { fontSize: 11, fontWeight: '800' },
  vetoList: { gap: 8 },
  vetoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  vetoMapName: { fontSize: 13, fontWeight: '700' },
  vetoSingleBtn: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: Radius.sm },
  vetoActionText: { fontSize: 11, fontWeight: '800' },

  quickActionRow: { flexDirection: 'row', gap: 8 },
  aiScanBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  aiScanBtnText: { fontSize: 12, fontWeight: '800' },
  autoDetectBtn: {
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
    justifyContent: 'center',
  },
  autoDetectText: { fontSize: 11, fontWeight: '700' },
  scanSummaryBox: {
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 3,
  },
  scanSummaryTitle: { fontSize: 12, fontWeight: '800' },
  scanSummarySub: { fontSize: 11 },

  scoreInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  scoreCol: { flex: 1, gap: 5 },
  scoreInput: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 10,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  scoreDash: { fontSize: 24, fontWeight: '800', paddingBottom: 8 },
});
