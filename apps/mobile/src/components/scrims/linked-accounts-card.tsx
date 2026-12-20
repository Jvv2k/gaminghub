import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  ActionPill,
  AthetiksCard,
  HairlineDivider,
} from '@/components/athetiks/ui-primitives';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/providers/i18n-provider';
import { useOnboarding } from '@/providers/onboarding-provider';
import {
  gamingHubApi,
  type GamingAccountProvider,
  type GamingPlatformId,
} from '@/services/api';

const FALLBACK_PROVIDERS: GamingAccountProvider[] = [
  { id: 'riot', name: 'Riot Games', games_label: 'Valorant · LoL', placeholder: 'TuRiotID#LAN', supports_auto_stats: true, accent_color: '#FF4655' },
  { id: 'steam', name: 'Steam', games_label: 'CS2 · Dota 2', placeholder: 'SteamID o URL', supports_auto_stats: true, accent_color: '#38BDF8' },
  { id: 'epic', name: 'Epic / Fortnite', games_label: 'Fortnite · RL', placeholder: 'Epic Display Name', supports_auto_stats: true, accent_color: '#A855F7' },
  { id: 'battlenet', name: 'Battle.net', games_label: 'CoD · Overwatch 2', placeholder: 'BattleTag#1234', supports_auto_stats: true, accent_color: '#0EA5E9' },
  { id: 'xbox', name: 'Xbox Live', games_label: 'CoD · Gears · Halo', placeholder: 'Gamertag', supports_auto_stats: true, accent_color: '#22C55E' },
  { id: 'playstation', name: 'PlayStation (PSN)', games_label: 'R6 · CoD · EA FC', placeholder: 'PSN Online ID', supports_auto_stats: false, accent_color: '#3B82F6' },
  { id: 'discord', name: 'Discord', games_label: 'Canales Scrims', placeholder: '@tuusuario', supports_auto_stats: false, accent_color: '#5865F2' },
];

const PLATFORM_ABBR: Record<GamingPlatformId, string> = {
  riot: 'RIOT',
  steam: 'STM',
  epic: 'EPIC',
  battlenet: 'BNET',
  xbox: 'XBX',
  playstation: 'PSN',
  discord: 'DSC',
};

export function LinkedAccountsCard({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const { t } = useI18n();
  const { state, upsertLinkedAccount, unlinkGamingAccount } = useOnboarding();

  const [connectingProvider, setConnectingProvider] = useState<GamingAccountProvider | null>(null);
  const [handleInput, setHandleInput] = useState('');
  const [syncing, setSyncing] = useState(false);

  const providersQuery = useQuery({
    queryKey: ['gaming-account-providers'],
    queryFn: gamingHubApi.getAccountProviders,
    staleTime: 60_000,
  });

  const providers = providersQuery.data?.providers ?? FALLBACK_PROVIDERS;
  const linkedMap = new Map((state.linkedAccounts ?? []).map((a) => [a.platform, a]));

  async function handleConnectSubmit() {
    if (!connectingProvider || handleInput.trim().length < 2) return;
    try {
      setSyncing(true);
      const { telemetry } = await gamingHubApi.syncGamingAccount({
        platform: connectingProvider.id,
        handle: handleInput.trim(),
      });
      await upsertLinkedAccount(telemetry);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setConnectingProvider(null);
      setHandleInput('');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setSyncing(false);
    }
  }

  return (
    <AthetiksCard style={styles.card}>
      <View style={styles.headerBlock}>
        <Text style={[styles.title, { color: theme.text }]}>
          {t('scrims.linkedAccountsTitle')}
        </Text>
        {!compact ? (
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {t('scrims.linkedAccountsSubtitle')}
          </Text>
        ) : null}
      </View>

      <View style={styles.list}>
        {providers.map((provider, idx) => {
          const linked = linkedMap.get(provider.id);
          return (
            <View key={provider.id}>
              {idx > 0 ? <HairlineDivider /> : null}
              <View style={styles.rowWrap}>
                <View style={styles.rowTop}>
                  <View
                    style={[
                      styles.platformBadge,
                      {
                        backgroundColor: `${provider.accent_color}22`,
                        borderColor: `${provider.accent_color}66`,
                      },
                    ]}>
                    <Text style={[styles.platformBadgeText, { color: provider.accent_color }]}>
                      {PLATFORM_ABBR[provider.id]}
                    </Text>
                  </View>

                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.nameRow}>
                      <Text style={[styles.providerName, { color: theme.text }]}>
                        {provider.name}
                      </Text>
                      {linked ? (
                        <View style={[styles.connectedDot, { backgroundColor: theme.success }]} />
                      ) : null}
                    </View>
                    <Text style={[styles.providerSub, { color: theme.textMuted }]} numberOfLines={1}>
                      {linked ? `${linked.handle} · ${linked.rank_label}` : provider.games_label}
                    </Text>
                  </View>

                  {linked ? (
                    <Pressable
                      onPress={() => {
                        unlinkGamingAccount(provider.id).catch(() => {});
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      }}
                      style={[
                        styles.actionBtn,
                        { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                      ]}>
                      <Text style={[styles.actionBtnText, { color: theme.textSecondary }]}>
                        {t('scrims.disconnect')}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => {
                        setConnectingProvider(provider);
                        setHandleInput('');
                      }}
                      style={[
                        styles.actionBtn,
                        { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                      ]}>
                      <Text style={[styles.actionBtnText, { color: theme.accentBright }]}>
                        {t('scrims.connectAccount')}
                      </Text>
                    </Pressable>
                  )}
                </View>

                {/* Synced In-Game Stats Strip when connected */}
                {linked && provider.id !== 'discord' ? (
                  <View
                    style={[
                      styles.statsStrip,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <MiniStat label="K/D" value={linked.kd_ratio.toFixed(2)} />
                    <MiniStat label="WIN RATE" value={`${linked.win_rate_pct}%`} accent />
                    <MiniStat label={linked.top_stat_label} value={linked.top_stat_value} />
                    <MiniStat label="MATCHES" value={String(linked.matches_played)} />
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      {/* Connect Account Modal */}
      <Modal
        visible={Boolean(connectingProvider)}
        transparent
        animationType="fade"
        onRequestClose={() => setConnectingProvider(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.backgroundCard, borderColor: theme.border },
            ]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {t('scrims.connectAccount')} · {connectingProvider?.name}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {connectingProvider?.games_label}
            </Text>
            <TextInput
              value={handleInput}
              onChangeText={setHandleInput}
              autoCapitalize="none"
              placeholder={connectingProvider?.placeholder}
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.backgroundElevated,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
            />
            <View style={styles.modalActions}>
              <ActionPill
                label={t('common.cancel')}
                variant="secondary"
                onPress={() => setConnectingProvider(null)}
              />
              <ActionPill
                label={syncing ? t('scrims.syncing') : t('scrims.connectAccount')}
                disabled={syncing || handleInput.trim().length < 2}
                onPress={handleConnectSubmit}
              />
            </View>
          </View>
        </View>
      </Modal>
    </AthetiksCard>
  );
}

function MiniStat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.miniStat}>
      <Text style={[styles.miniStatVal, { color: accent ? theme.accentBright : theme.text }]}>
        {value}
      </Text>
      <Text style={[styles.miniStatLabel, { color: theme.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, gap: Spacing.two },
  headerBlock: { gap: 4 },
  title: { fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  subtitle: { fontSize: 12, lineHeight: 17 },
  list: { gap: 2 },
  rowWrap: { paddingVertical: 10, gap: 8 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  platformBadge: {
    width: 42,
    height: 34,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platformBadgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  providerName: { fontSize: 13, fontWeight: '800' },
  connectedDot: { width: 7, height: 7, borderRadius: 4 },
  providerSub: { fontSize: 11, fontWeight: '600' },
  actionBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 11, fontWeight: '800' },

  statsStrip: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  miniStat: { flex: 1, alignItems: 'center', gap: 2 },
  miniStatVal: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  miniStatLabel: { fontSize: 9, fontWeight: '700', textTransform: 'uppercase' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  modalCard: {
    width: '100%',
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.four,
    gap: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
});
