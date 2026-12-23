import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/athetiks/app-icon';
import { showArenaAlert } from '@/components/athetiks/arena-dialog-provider';
import { ActionPill, UnderlineTabs } from '@/components/athetiks/ui-primitives';
import { DisplayFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useOnboarding } from '@/providers/onboarding-provider';
import {
  buildMatchNotificationContent,
  triggerLocalMatchNotification,
  type TestNotificationKind,
} from '@/services/notifications';
import {
  DEMO_BR_WIDGET_SNAPSHOT,
  DEMO_H2H_WIDGET_SNAPSHOT,
  MatchWidgetCard,
  type WidgetFormatMode,
  type WidgetSizeMode,
} from '@/widgets/home-widget-preview';

export function WidgetsAndNotificationsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { state, updateNotificationPrefs } = useOnboarding();
  const prefs = state.notificationPrefs;

  const [testing, setTesting] = useState(false);
  const [lastSentBanner, setLastSentBanner] = useState<string | null>(null);
  const [notifPreviewKind, setNotifPreviewKind] = useState<TestNotificationKind>('live_h2h');

  const activeFormat: WidgetFormatMode = prefs.widgetFormat ?? 'head_to_head';
  const activeSize: WidgetSizeMode = prefs.widgetSize ?? '4x2';
  const activeSnapshot =
    activeFormat === 'battle_royale' ? DEMO_BR_WIDGET_SNAPSHOT : DEMO_H2H_WIDGET_SNAPSHOT;

  const previewNotification = buildMatchNotificationContent(
    activeFormat === 'battle_royale' && notifPreviewKind === 'live_h2h'
      ? 'live_br'
      : notifPreviewKind,
    prefs.antiSpoilerMode,
  );

  async function handleTestNotification() {
    try {
      setTesting(true);
      const kind: TestNotificationKind =
        activeFormat === 'battle_royale' && notifPreviewKind === 'live_h2h'
          ? 'live_br'
          : notifPreviewKind;
      const res = await triggerLocalMatchNotification(kind, prefs.antiSpoilerMode);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (res.delivered) {
        setLastSentBanner(`Notificación enviada: ${res.title}`);
        setTimeout(() => setLastSentBanner(null), 3500);
      } else {
        showArenaAlert(res.title, `${res.body}\n\nActiva los permisos de notificación en los ajustes de tu teléfono para verlas en la barra de estado.`);
      }
    } catch (err) {
      showArenaAlert('Notificaciones', err instanceof Error ? err.message : 'Error');
    } finally {
      setTesting(false);
    }
  }

  function handleFormatChange(next: WidgetFormatMode) {
    updateNotificationPrefs({ widgetFormat: next }).catch(() => {});
    setNotifPreviewKind(next === 'battle_royale' ? 'live_br' : 'live_h2h');
    Haptics.selectionAsync().catch(() => {});
  }

  function handleSizeChange(next: WidgetSizeMode) {
    updateNotificationPrefs({ widgetSize: next }).catch(() => {});
    Haptics.selectionAsync().catch(() => {});
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        {/* Top Broadcast Bar */}
        <View style={[styles.topBar, { borderBottomColor: theme.separator }]}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={[styles.backBtn, { backgroundColor: theme.backgroundCard }]}>
            <AppIcon
              name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
              size={18}
              color={theme.text}
            />
          </Pressable>
          <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
            WIDGETS Y NOTIFICACIONES
          </Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* SECTION 1: INTERACTIVE WIDGET PREVIEWER */}
          <View style={styles.sectionPad}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                WIDGET DE PANTALLA DE INICIO
              </Text>
              <View style={styles.sizeToggleRow}>
                {(['2x2', '4x2'] as const).map((sz) => {
                  const active = activeSize === sz;
                  return (
                    <Pressable
                      key={sz}
                      onPress={() => handleSizeChange(sz)}
                      style={[
                        styles.sizeBtn,
                        {
                          backgroundColor: active ? theme.text : theme.backgroundCard,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.sizeBtnText,
                          { color: active ? '#000000' : theme.textSecondary },
                        ]}>
                        {sz}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <UnderlineTabs
              items={[
                { key: 'head_to_head', label: 'A vs B' },
                { key: 'battle_royale', label: 'Battle Royale' },
              ]}
              activeKey={activeFormat}
              onChange={handleFormatChange}
            />

            {/* Simulated OLED Home Screen Stage */}
            <View style={[styles.widgetStage, { backgroundColor: theme.backgroundElement }]}>
              <MatchWidgetCard
                snapshot={activeSnapshot}
                size={activeSize}
                antiSpoiler={prefs.antiSpoilerMode}
              />
            </View>
          </View>

          {/* SECTION 2: LOCK SCREEN NOTIFICATION PREVIEW */}
          <View style={[styles.sectionPad, { borderTopWidth: 1, borderTopColor: theme.separator }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                VISTA EN PANTALLA DE BLOQUEO
              </Text>
              <View style={styles.sizeToggleRow}>
                {(
                  [
                    { key: activeFormat === 'battle_royale' ? 'live_br' : 'live_h2h', label: 'En vivo' },
                    { key: 'prematch', label: '15m' },
                    { key: 'final', label: 'Final' },
                  ] as Array<{ key: TestNotificationKind; label: string }>
                ).map((item) => {
                  const active = notifPreviewKind === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => {
                        setNotifPreviewKind(item.key);
                        Haptics.selectionAsync().catch(() => {});
                      }}
                      style={[
                        styles.sizeBtn,
                        {
                          backgroundColor: active ? theme.backgroundElevated : 'transparent',
                        },
                      ]}>
                      <Text
                        style={[
                          styles.sizeBtnText,
                          { color: active ? theme.text : theme.textMuted },
                        ]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.lockNotifCard, { backgroundColor: theme.backgroundCard }]}>
              <View style={[styles.notifAppIcon, { backgroundColor: theme.accent }]}>
                <Text style={styles.notifAppIconText}>GH</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.notifAppName, { color: theme.textSecondary }]}>
                    GAMINGHUB
                  </Text>
                  <Text style={[styles.notifTime, { color: theme.textMuted }]}>ahora</Text>
                </View>
                <Text style={[styles.notifTitle, { color: theme.text }]}>
                  {previewNotification.title}
                </Text>
                <Text style={[styles.notifBody, { color: theme.textSecondary }]}>
                  {previewNotification.body}
                </Text>
              </View>
            </View>
          </View>

          {/* SECTION 3: EDGE-TO-EDGE HAIRLINE ALERT TOGGLES */}
          <View style={[styles.alertsSection, { borderTopColor: theme.separator }]}>
            <Text style={[styles.alertsHeader, { color: theme.textSecondary }]}>
              ALERTAS DE PARTIDOS
            </Text>

            <ToggleHairlineRow
              title="15 min antes del partido"
              subtitle="Equipos, jugadores y ligas que sigues"
              value={prefs.preMatch15m}
              onValueChange={(v) => updateNotificationPrefs({ preMatch15m: v })}
            />
            <ToggleHairlineRow
              title="Inicio y cambio de mapa"
              subtitle="Valorant, CS2, Rainbow Six, LoL, Gears"
              value={prefs.matchStartAndMaps}
              onValueChange={(v) => updateNotificationPrefs({ matchStartAndMaps: v })}
            />
            <ToggleHairlineRow
              title="Battle Royale · Partida y Top 5"
              subtitle="Fortnite FNCS, Apex ALGS, PUBG, Free Fire"
              value={prefs.battleRoyaleUpdates}
              onValueChange={(v) => updateNotificationPrefs({ battleRoyaleUpdates: v })}
            />
            <ToggleHairlineRow
              title="Resultado final"
              subtitle="Marcador final y jugador MVP"
              value={prefs.finalResults}
              onValueChange={(v) => updateNotificationPrefs({ finalResults: v })}
            />
            <ToggleHairlineRow
              title="Modo Anti-Spoiler"
              subtitle="Ocultar marcador y Top 3 hasta abrir GamingHub"
              value={prefs.antiSpoilerMode}
              onValueChange={(v) => updateNotificationPrefs({ antiSpoilerMode: v })}
              highlightAccent
            />
          </View>

          {/* TEST LIVE NATIVE NOTIFICATION CTA */}
          <View style={styles.ctaWrap}>
            {lastSentBanner ? (
              <View style={[styles.sentConfirmBar, { backgroundColor: theme.successSoft }]}>
                <AppIcon
                  name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
                  size={16}
                  color={theme.success}
                />
                <Text style={[styles.sentConfirmText, { color: theme.success }]} numberOfLines={1}>
                  {lastSentBanner}
                </Text>
              </View>
            ) : null}

            <ActionPill
              label={testing ? 'Enviando...' : 'Probar notificación ahora'}
              disabled={testing}
              onPress={handleTestNotification}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function ToggleHairlineRow({
  title,
  subtitle,
  value,
  onValueChange,
  highlightAccent = false,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  highlightAccent?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.toggleRow, { borderTopColor: theme.separator }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={[
            styles.toggleTitle,
            { color: highlightAccent && value ? theme.accentBright : theme.text },
          ]}>
          {title}
        </Text>
        <Text style={[styles.toggleSubtitle, { color: theme.textMuted }]}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={(next) => {
          Haptics.selectionAsync().catch(() => {});
          onValueChange(next);
        }}
        trackColor={{ false: theme.backgroundElevated, true: theme.accent }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    flex: 1,
    textAlign: 'center',
  },

  scrollContent: { paddingBottom: 48 },
  sectionPad: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  sizeToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sizeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.xs,
  },
  sizeBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },

  widgetStage: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  lockNotifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: Radius.lg,
  },
  notifAppIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  notifAppIconText: {
    color: '#000000',
    fontFamily: DisplayFont.bold,
    fontSize: 15,
  },
  notifAppName: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  notifTime: { fontSize: 11 },
  notifTitle: { fontSize: 14, fontWeight: '700' },
  notifBody: { fontSize: 12, lineHeight: 17 },

  alertsSection: {
    borderTopWidth: 1,
    marginTop: 4,
  },
  alertsHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingHorizontal: Spacing.three,
    paddingTop: 16,
    paddingBottom: 10,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 13,
    borderTopWidth: 1,
    gap: 12,
  },
  toggleTitle: { fontSize: 14, fontWeight: '600' },
  toggleSubtitle: { fontSize: 12 },

  ctaWrap: {
    paddingHorizontal: Spacing.three,
    paddingTop: 20,
    gap: 10,
  },
  sentConfirmBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.sm,
  },
  sentConfirmText: { fontSize: 12, fontWeight: '700', flex: 1 },
});
