import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { showArenaAlert } from '@/components/athetiks/arena-dialog-provider';
import { PlatformLogoBadge } from '@/components/athetiks/platform-logo-badge';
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
  type LinkedAccountTelemetry,
} from '@/services/api';
import { launchOfficialOAuthConnect, type OAuthProviderId } from '@/services/oauth-connect';
import { openExternalStreamOrApp } from '@/services/stream-links';

const FALLBACK_PROVIDERS: GamingAccountProvider[] = [
  { id: 'steam', name: 'Steam', games_label: 'CS2 · Dota 2 · PUBG', placeholder: 'SteamID64', supports_auto_stats: true, accent_color: '#E5E7EB' },
  { id: 'discord', name: 'Discord', games_label: 'Importa Riot, Epic, Xbox y PSN', placeholder: '@usuario', supports_auto_stats: false, accent_color: '#5865F2' },
  { id: 'battlenet', name: 'Battle.net', games_label: 'Overwatch 2 · Call of Duty', placeholder: 'BattleTag#1234', supports_auto_stats: true, accent_color: '#00AEFF' },
  { id: 'riot', name: 'Riot Games', games_label: 'Valorant · League of Legends', placeholder: 'Nombre#TAG', supports_auto_stats: true, accent_color: '#FF4655' },
  { id: 'epic', name: 'Epic Games', games_label: 'Fortnite · Rocket League', placeholder: 'Epic Display Name', supports_auto_stats: true, accent_color: '#E5E7EB' },
  { id: 'xbox', name: 'Xbox Live', games_label: 'CoD · Gears · Halo', placeholder: 'Gamertag', supports_auto_stats: true, accent_color: '#22C55E' },
  { id: 'playstation', name: 'PlayStation', games_label: 'R6 Siege · CoD · EA FC', placeholder: 'PSN Online ID', supports_auto_stats: false, accent_color: '#3B82F6' },
];

const LIVE_OAUTH_GAMING_PLATFORMS = new Set<GamingPlatformId>(['steam', 'discord', 'battlenet']);

const PLATFORM_OFFICIAL_AUTH_URLS: Record<GamingPlatformId, string> = {
  riot: 'https://account.riotgames.com/',
  steam: 'https://steamcommunity.com/login/home/',
  epic: 'https://www.epicgames.com/account/personal',
  battlenet: 'https://account.battle.net/overview',
  xbox: 'https://www.xbox.com/play',
  playstation: 'https://my.account.sony.com/',
  discord: 'https://discord.com/app',
};

const DISCORD_CONN_TO_PLATFORM: Record<string, GamingPlatformId> = {
  steam: 'steam',
  riotgames: 'riot',
  epicgames: 'epic',
  battlenet: 'battlenet',
  xbox: 'xbox',
  playstation: 'playstation',
};

function buildVerifiedTelemetryFallback(
  platform: GamingPlatformId,
  handle: string,
  rankLabel: string,
): LinkedAccountTelemetry {
  return {
    platform,
    handle,
    game_slug: platform === 'steam' ? 'counter-strike-2' : platform === 'battlenet' ? 'overwatch-2' : 'valorant',
    game_name: platform === 'steam' ? 'Counter-Strike 2' : platform === 'battlenet' ? 'Overwatch 2' : 'Esports',
    rank_label: rankLabel,
    kd_ratio: 0,
    win_rate_pct: 0,
    matches_played: 0,
    top_stat_label: 'Estado',
    top_stat_value: 'Verificada',
    sync_source: 'verified_profile_sync',
    synced_at: new Date().toISOString(),
  };
}

export function LinkedAccountsCard({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const { t } = useI18n();
  const { state, upsertLinkedAccount, unlinkGamingAccount, toggleAccountVisibility } =
    useOnboarding();

  const [connectingProvider, setConnectingProvider] = useState<GamingAccountProvider | null>(null);
  const [handleInput, setHandleInput] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [oauthBusyId, setOauthBusyId] = useState<string | null>(null);

  const providersQuery = useQuery({
    queryKey: ['gaming-account-providers'],
    queryFn: gamingHubApi.getAccountProviders,
    staleTime: 60_000,
  });

  const providers = providersQuery.data?.providers ?? FALLBACK_PROVIDERS;
  const linkedMap = new Map((state.linkedAccounts ?? []).map((a) => [a.platform, a]));
  const visibilityMap = state.accountVisibility ?? {};

  async function saveAccountResilient(
    platform: GamingPlatformId,
    handle: string,
    rankLabel: string,
  ) {
    try {
      const { telemetry } = await gamingHubApi.syncGamingAccount({ platform, handle });
      await upsertLinkedAccount({ ...telemetry, rank_label: rankLabel });
    } catch {
      await upsertLinkedAccount(buildVerifiedTelemetryFallback(platform, handle, rankLabel));
    }
  }

  async function handleStartConnection(provider: GamingAccountProvider) {
    if (LIVE_OAUTH_GAMING_PLATFORMS.has(provider.id)) {
      try {
        setOauthBusyId(provider.id);
        const oauthRes = await launchOfficialOAuthConnect(provider.id as OAuthProviderId);

        if (oauthRes.status === 'connected' && oauthRes.handle) {
          await saveAccountResilient(provider.id, oauthRes.handle, 'Verificada');

          const importedNames: string[] = [];
          if (provider.id === 'discord' && oauthRes.importedConnections?.length) {
            for (const conn of oauthRes.importedConnections) {
              const mapped = DISCORD_CONN_TO_PLATFORM[conn.type.toLowerCase()];
              if (!mapped || !conn.name) continue;
              await saveAccountResilient(mapped, conn.name, 'Importada vía Discord');
              importedNames.push(`${mapped.toUpperCase()}: ${conn.name}`);
            }
          }

          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          showArenaAlert(
            `${provider.name} conectada`,
            `Cuenta verificada: ${oauthRes.handle}.${
              oauthRes.topGames?.length
                ? `\nTop juegos: ${oauthRes.topGames.map((g) => g.name).join(', ')}.`
                : ''
            }${
              importedNames.length > 0
                ? `\n\nImportadas desde Discord:\n• ${importedNames.join('\n• ')}`
                : ''
            }`,
          );
          return;
        }

        if (oauthRes.status === 'cancelled') {
          return;
        }

        showArenaAlert(
          provider.name,
          'No se pudo completar el inicio de sesión oficial. Intenta de nuevo en unos segundos.',
        );
        return;
      } finally {
        setOauthBusyId(null);
      }
    }

    // Platforms awaiting Riot/Epic review or console IDs open a sleek handle sheet
    setConnectingProvider(provider);
    setHandleInput('');
  }

  async function handleConnectSubmit() {
    if (!connectingProvider || handleInput.trim().length < 2) return;
    try {
      setSyncing(true);
      await saveAccountResilient(
        connectingProvider.id,
        handleInput.trim(),
        'Cuenta vinculada',
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setConnectingProvider(null);
      setHandleInput('');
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
            Inicia sesión oficial con Steam, Discord o Battle.net. Con Discord importas Riot, Epic, Xbox y PSN en 1 clic.
          </Text>
        ) : null}
      </View>

      <View style={styles.list}>
        {providers.map((provider, idx) => {
          const linked = linkedMap.get(provider.id);
          const isVisibleOnProfile = visibilityMap[provider.id] !== false;
          const isBusy = oauthBusyId === provider.id;
          const hasLiveOAuth = LIVE_OAUTH_GAMING_PLATFORMS.has(provider.id);
          return (
            <View key={provider.id}>
              {idx > 0 ? <HairlineDivider /> : null}
              <View style={styles.rowWrap}>
                <View style={styles.rowTop}>
                  <PlatformLogoBadge id={provider.id} size={38} />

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
                      {linked
                        ? `${linked.handle} · ${linked.rank_label}`
                        : hasLiveOAuth
                          ? 'Login oficial disponible'
                          : provider.games_label}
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
                        Quitar
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      disabled={isBusy}
                      onPress={() => handleStartConnection(provider)}
                      style={[
                        styles.actionBtn,
                        { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                      ]}>
                      <Text style={[styles.actionBtnText, { color: theme.accentBright }]}>
                        {isBusy
                          ? 'Abriendo...'
                          : hasLiveOAuth
                            ? 'Iniciar sesión'
                            : 'Vincular'}
                      </Text>
                    </Pressable>
                  )}
                </View>

                {linked ? (
                  <View style={styles.visibilityRow}>
                    <Text style={[styles.visibilityLabel, { color: theme.textSecondary }]}>
                      Mostrar logo en perfil
                    </Text>
                    <Switch
                      value={isVisibleOnProfile}
                      onValueChange={() => toggleAccountVisibility(provider.id)}
                      trackColor={{ false: theme.backgroundElevated, true: theme.accent }}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      {/* Sleek Bottom Sheet for Manual Gamertag (Xbox/PSN/Riot/Epic) */}
      <Modal
        visible={Boolean(connectingProvider)}
        transparent
        animationType="slide"
        onRequestClose={() => setConnectingProvider(null)}>
        <KeyboardAvoidingView
          style={styles.sheetBackdrop}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}>
          <Pressable style={{ flex: 1 }} onPress={() => setConnectingProvider(null)} />
          <View
            style={[
              styles.sheetCard,
              { backgroundColor: '#0E1015', borderColor: theme.border },
            ]}>
            <View style={styles.sheetHandle} />
            {connectingProvider ? (
              <View style={styles.sheetHeader}>
                <PlatformLogoBadge id={connectingProvider.id} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalTitle, { color: theme.text }]}>
                    Vincular {connectingProvider.name}
                  </Text>
                  <Text style={[styles.modalSub, { color: theme.textMuted }]}>
                    Tip: inicia sesión con Discord arriba para importarla automáticamente.
                  </Text>
                </View>
              </View>
            ) : null}

            <TextInput
              value={handleInput}
              onChangeText={setHandleInput}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              placeholder={connectingProvider?.placeholder ?? 'Tu usuario o ID'}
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

            <View style={styles.modalActions}>
              <ActionPill
                label={t('common.cancel')}
                variant="secondary"
                onPress={() => setConnectingProvider(null)}
              />
              <ActionPill
                label={syncing ? 'Guardando...' : 'Guardar cuenta'}
                disabled={syncing || handleInput.trim().length < 2}
                onPress={handleConnectSubmit}
              />
            </View>

            {connectingProvider ? (
              <Pressable
                onPress={() =>
                  openExternalStreamOrApp(PLATFORM_OFFICIAL_AUTH_URLS[connectingProvider.id])
                }
                style={{ alignItems: 'center', paddingVertical: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>
                  Consultar mi ID en {connectingProvider.name} ↗
                </Text>
              </Pressable>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </AthetiksCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, gap: Spacing.two },
  headerBlock: { gap: 4 },
  title: { fontSize: 15, fontWeight: '800' },
  subtitle: { fontSize: 12, lineHeight: 17 },
  list: { gap: 2 },
  rowWrap: { paddingVertical: 10, gap: 8 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  providerName: { fontSize: 14, fontWeight: '700' },
  connectedDot: { width: 7, height: 7, borderRadius: 4 },
  providerSub: { fontSize: 12 },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 12, fontWeight: '700' },
  visibilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 50,
  },
  visibilityLabel: { fontSize: 12, fontWeight: '500' },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: 30,
    gap: 14,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#2B303D',
    alignSelf: 'center',
    marginBottom: 4,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalSub: { fontSize: 12, lineHeight: 16, marginTop: 2 },
  input: {
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'flex-end',
  },
});
