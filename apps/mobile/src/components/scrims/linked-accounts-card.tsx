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
import { launchOfficialOAuthConnect, type OAuthProviderId } from '@/services/oauth-connect';
import { openExternalStreamOrApp } from '@/services/stream-links';

const FALLBACK_PROVIDERS: GamingAccountProvider[] = [
  { id: 'steam', name: 'Steam', games_label: 'Login oficial OpenID · CS2 · Dota 2 · Top 3', placeholder: 'SteamID o URL', supports_auto_stats: true, accent_color: '#38BDF8' },
  { id: 'discord', name: 'Discord', games_label: 'OAuth 2.0 · Scrims + conexiones verificadas', placeholder: '@tuusuario', supports_auto_stats: false, accent_color: '#818CF8' },
  { id: 'riot', name: 'Riot Games', games_label: 'Valorant · LoL', placeholder: 'TuRiotID#LAN', supports_auto_stats: true, accent_color: '#FF4655' },
  { id: 'epic', name: 'Epic / Fortnite', games_label: 'Fortnite · Rocket League', placeholder: 'Epic Display Name', supports_auto_stats: true, accent_color: '#C084FC' },
  { id: 'battlenet', name: 'Battle.net', games_label: 'Overwatch 2 · CoD', placeholder: 'BattleTag#1234', supports_auto_stats: true, accent_color: '#0EA5E9' },
  { id: 'xbox', name: 'Xbox Live', games_label: 'Halo · Gears · CoD', placeholder: 'Gamertag', supports_auto_stats: true, accent_color: '#4ADE80' },
  { id: 'playstation', name: 'PlayStation (PSN)', games_label: 'R6 · CoD · EA FC', placeholder: 'PSN Online ID', supports_auto_stats: false, accent_color: '#60A5FA' },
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

const PLATFORM_OFFICIAL_AUTH_URLS: Record<GamingPlatformId, string> = {
  riot: 'https://account.riotgames.com/',
  steam: 'https://steamcommunity.com/login/home/',
  epic: 'https://www.epicgames.com/account/personal',
  battlenet: 'https://account.battle.net/overview',
  xbox: 'https://www.xbox.com/play',
  playstation: 'https://my.account.sony.com/',
  discord: 'https://discord.com/app',
};

function isOAuthSupportedPlatform(
  id: GamingPlatformId,
): id is Extract<GamingPlatformId, OAuthProviderId> {
  return (
    id === 'steam' ||
    id === 'discord' ||
    id === 'battlenet' ||
    id === 'riot' ||
    id === 'epic'
  );
}

const DISCORD_CONN_TO_PLATFORM: Record<string, GamingPlatformId> = {
  steam: 'steam',
  riotgames: 'riot',
  epicgames: 'epic',
  battlenet: 'battlenet',
  xbox: 'xbox',
  playstation: 'playstation',
};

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

  async function handleStartConnection(provider: GamingAccountProvider) {
    // Steam OpenID 2.0 (live today!) + Discord/Battle.net OAuth 2.0 direct login
    if (isOAuthSupportedPlatform(provider.id)) {
      try {
        setOauthBusyId(provider.id);
        const oauthRes = await launchOfficialOAuthConnect(provider.id);

        if (oauthRes.status === 'connected' && oauthRes.handle) {
          const { telemetry } = await gamingHubApi.syncGamingAccount({
            platform: provider.id,
            handle: oauthRes.handle,
          });
          await upsertLinkedAccount({
            ...telemetry,
            rank_label: 'Verificada vía Login Oficial',
          });

          // If Discord returned verified gaming connections (Riot/Epic/Steam/Xbox/PSN/Battle.net), import all automatically!
          const importedNames: string[] = [];
          if (provider.id === 'discord' && oauthRes.importedConnections?.length) {
            for (const conn of oauthRes.importedConnections) {
              const mapped = DISCORD_CONN_TO_PLATFORM[conn.type.toLowerCase()];
              if (!mapped || !conn.name) continue;
              try {
                const sub = await gamingHubApi.syncGamingAccount({
                  platform: mapped,
                  handle: conn.name,
                });
                await upsertLinkedAccount({
                  ...sub.telemetry,
                  rank_label: 'Importada vía Discord',
                });
                importedNames.push(`${mapped.toUpperCase()}: ${conn.name}`);
              } catch {
                // Skip individual connection errors
              }
            }
          }

          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          Alert.alert(
            `${provider.name} conectada`,
            `Sesión verificada como ${oauthRes.handle}.${
              oauthRes.topGames?.length
                ? ` Juegos detectados: ${oauthRes.topGames.map((g) => g.name).join(', ')}.`
                : ''
            }${
              importedNames.length > 0
                ? `\n\nCuentas importadas automáticamente:\n• ${importedNames.join('\n• ')}`
                : ''
            }`,
          );
          return;
        }

        if (oauthRes.status === 'cancelled') {
          return;
        }

        // If OAuth client secret not yet configured on server (e.g. Discord/Battle.net),
        // fall through cleanly to verified profile linking modal
      } finally {
        setOauthBusyId(null);
      }
    }

    setConnectingProvider(provider);
    setHandleInput('');
  }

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
            Steam inicia sesión oficial por OpenID al instante; para otras plataformas confirma tu ID y elige qué logos mostrar en tu perfil.
          </Text>
        ) : null}
      </View>

      <View style={styles.list}>
        {providers.map((provider, idx) => {
          const linked = linkedMap.get(provider.id);
          const isVisibleOnProfile = visibilityMap[provider.id] !== false;
          const isBusy = oauthBusyId === provider.id;
          return (
            <View key={provider.id}>
              {idx > 0 ? <HairlineDivider /> : null}
              <View style={styles.rowWrap}>
                <View style={styles.rowTop}>
                  <View
                    style={[
                      styles.platformBadge,
                      {
                        backgroundColor: `${provider.accent_color}1C`,
                        borderColor: `${provider.accent_color}55`,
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
                      {linked
                        ? `${linked.handle} · ${linked.rank_label}`
                        : provider.id === 'steam'
                          ? 'Inicio de sesión oficial (OpenID 2.0)'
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
                          : provider.id === 'steam'
                            ? 'Iniciar sesión'
                            : t('scrims.connectAccount')}
                      </Text>
                    </Pressable>
                  )}
                </View>

                {linked ? (
                  <View style={styles.visibilityRow}>
                    <Text style={[styles.visibilityLabel, { color: theme.textSecondary }]}>
                      Mostrar logo en mi perfil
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

      {/* Connect Account Modal with KeyboardAvoidingView */}
      <Modal
        visible={Boolean(connectingProvider)}
        transparent
        animationType="fade"
        onRequestClose={() => setConnectingProvider(null)}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 12}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.backgroundCard, borderColor: theme.border },
            ]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              Conectar {connectingProvider?.name}
            </Text>
            <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
              {connectingProvider?.id === 'discord'
                ? 'Cuando agregues DISCORD_CLIENT_ID y SECRET en Cloudflare, el login OAuth 2.0 será automático (e importará Steam, Riot, Xbox, PSN y Twitch). Mientras tanto puedes vincular tu usuario aquí:'
                : `Abre tu cuenta oficial de ${connectingProvider?.name} para confirmar tu ID real y vincularla a tu perfil.`}
            </Text>

            {connectingProvider ? (
              <ActionPill
                label={`Abrir portal oficial de ${connectingProvider.name}`}
                variant="secondary"
                onPress={() =>
                  openExternalStreamOrApp(PLATFORM_OFFICIAL_AUTH_URLS[connectingProvider.id])
                }
              />
            ) : null}

            <TextInput
              value={handleInput}
              onChangeText={setHandleInput}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={connectingProvider?.placeholder ?? 'Usuario / ID'}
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
                label={syncing ? 'Vinculando...' : 'Vincular cuenta'}
                disabled={syncing || handleInput.trim().length < 2}
                onPress={handleConnectSubmit}
              />
            </View>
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
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  platformBadge: {
    width: 44,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platformBadgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  providerName: { fontSize: 13, fontWeight: '700' },
  connectedDot: { width: 7, height: 7, borderRadius: 4 },
  providerSub: { fontSize: 11 },
  actionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 11, fontWeight: '700' },
  visibilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 54,
  },
  visibilityLabel: { fontSize: 12, fontWeight: '500' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  modalCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalSub: { fontSize: 13, lineHeight: 18 },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
});
