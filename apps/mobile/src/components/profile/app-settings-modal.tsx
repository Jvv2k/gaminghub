import { useQuery } from '@tanstack/react-query';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Haptics from 'expo-haptics';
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
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/athetiks/app-icon';
import { showArenaAlert } from '@/components/athetiks/arena-dialog-provider';
import { PlatformLogoBadge } from '@/components/athetiks/platform-logo-badge';
import {
  ActionPill,
  AthetiksCard,
  HairlineDivider,
  ProBadge,
} from '@/components/athetiks/ui-primitives';
import { LinkedAccountsCard } from '@/components/scrims/linked-accounts-card';
import { DisplayFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n, type LanguagePreference } from '@/providers/i18n-provider';
import {
  useOnboarding,
  type ProfileStatusBadge,
} from '@/providers/onboarding-provider';
import { API_BASE_URL, gamingHubApi, type GameSummary } from '@/services/api';
import { launchOfficialOAuthConnect } from '@/services/oauth-connect';
import { openExternalStreamOrApp } from '@/services/stream-links';

const COUNTRY_OPTIONS = [
  { code: 'MX', flag: '🇲🇽' },
  { code: 'US', flag: '🇺🇸' },
  { code: 'AR', flag: '🇦🇷' },
  { code: 'CO', flag: '🇨🇴' },
  { code: 'ES', flag: '🇪🇸' },
  { code: 'CL', flag: '🇨🇱' },
  { code: 'BR', flag: '🇧🇷' },
  { code: 'PE', flag: '🇵🇪' },
];

const SOCIAL_CONFIGS = [
  { key: 'x' as const, label: 'X / Twitter', placeholder: 'Jvv2k', authUrl: 'https://x.com/home' },
  { key: 'instagram' as const, label: 'Instagram', placeholder: 'jvv.gg', authUrl: 'https://instagram.com' },
  { key: 'discord' as const, label: 'Discord', placeholder: '@jvv', authUrl: 'https://discord.com/app' },
  { key: 'twitch' as const, label: 'Twitch', placeholder: 'tu_canal', authUrl: 'https://twitch.tv' },
  { key: 'youtube' as const, label: 'YouTube', placeholder: 'tu_canal', authUrl: 'https://youtube.com' },
];

export function AppSettingsModal({
  visible,
  games,
  isPro,
  onClose,
  onOpenPaywall,
  onOpenWidgets,
  onDeleteAccount,
  deletingAccount,
}: {
  visible: boolean;
  games: GameSummary[];
  isPro: boolean;
  onClose: () => void;
  onOpenPaywall: () => void;
  onOpenWidgets: () => void;
  onDeleteAccount: () => void;
  deletingAccount: boolean;
}) {
  const theme = useTheme();
  const { t, preference, detectedLocale, setPreference } = useI18n();
  const {
    user,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signInWithApple,
    signOut,
  } = useAuth();
  const {
    state: onboardingState,
    isDeveloper,
    updateProfileDraft,
    updateMyTeam,
    toggleAccountVisibility,
    setWelcomeSoundEnabled,
    openOnboarding,
    unblockUser,
  } = useOnboarding();

  const draft = onboardingState.profileDraft;
  const visibilityMap = onboardingState.accountVisibility ?? {};

  const [nickname, setNickname] = useState(draft.nickname);
  const [realName, setRealName] = useState(draft.realName);
  const [countryCode, setCountryCode] = useState(draft.countryCode || 'MX');
  const [primaryGameSlug, setPrimaryGameSlug] = useState(draft.primaryGameSlug || 'overwatch-2');
  const [selectedBadges, setSelectedBadges] = useState<ProfileStatusBadge[]>(() => {
    const arr: ProfileStatusBadge[] = [draft.profileBadge || 'developer'];
    if (draft.secondaryBadge && draft.secondaryBadge !== draft.profileBadge) {
      arr.push(draft.secondaryBadge);
    }
    return arr;
  });
  const [bio, setBio] = useState(draft.bio || '');
  const [socials, setSocials] = useState({
    x: draft.socials?.x || '',
    instagram: draft.socials?.instagram || '',
    discord: draft.socials?.discord || '',
    twitch: draft.socials?.twitch || '',
    youtube: draft.socials?.youtube || '',
  });

  // Team search (OWWC Mexico + Liquipedia live search)
  const [teamQuery, setTeamQuery] = useState('');
  const [teamResults, setTeamResults] = useState<
    Array<{ name: string; tag: string; source: string }>
  >([]);
  const [searchingTeams, setSearchingTeams] = useState(false);

  // Beta bug / idea reporter
  const [feedbackCat, setFeedbackCat] = useState<'bug' | 'idea'>('bug');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);

  // Auth inline state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const adminQuery = useQuery({
    queryKey: ['dev-admin-overview'],
    queryFn: gamingHubApi.getAdminOverview,
    enabled: visible && isDeveloper,
  });

  useEffect(() => {
    if (visible) {
      setNickname(draft.nickname || '');
      setRealName(draft.realName || '');
      setCountryCode(draft.countryCode || 'MX');
      setPrimaryGameSlug(draft.primaryGameSlug || 'valorant');
      const arr: ProfileStatusBadge[] = [draft.profileBadge || 'competitive'];
      if (draft.secondaryBadge && draft.secondaryBadge !== draft.profileBadge) {
        arr.push(draft.secondaryBadge);
      }
      setSelectedBadges(arr);
      setBio(draft.bio || '');
      setSocials({
        x: draft.socials?.x || '',
        instagram: draft.socials?.instagram || '',
        discord: draft.socials?.discord || '',
        twitch: draft.socials?.twitch || '',
        youtube: draft.socials?.youtube || '',
      });
    }
  }, [visible]);

  function handleToggleBadge(key: ProfileStatusBadge) {
    setSelectedBadges((prev) => {
      if (prev.includes(key)) {
        if (prev.length === 1) return prev;
        return prev.filter((b) => b !== key);
      }
      if (prev.length >= 2) {
        return [prev[0]!, key];
      }
      return [...prev, key];
    });
    Haptics.selectionAsync().catch(() => {});
  }

  async function handleSearchTeams() {
    if (teamQuery.trim().length < 2) return;
    try {
      setSearchingTeams(true);
      const res = await gamingHubApi.searchEsportsCatalog(teamQuery.trim(), 'team');
      const merged = [
        ...res.teams.map((tItem) => ({
          name: tItem.full_name,
          tag: tItem.short_tag,
          source: 'Catálogo GamingHub',
        })),
        ...res.external_results.map((ext) => ({
          name: ext.name,
          tag: ext.short_tag,
          source: 'Liquipedia',
        })),
      ];
      setTeamResults(merged);
    } catch {
      setTeamResults([]);
    } finally {
      setSearchingTeams(false);
    }
  }

  async function handleSelectTeam(name: string, tag: string) {
    await updateMyTeam({
      ...onboardingState.myTeam,
      teamName: name,
      teamTag: tag.slice(0, 8).toUpperCase(),
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showArenaAlert('Equipo actualizado', `Ahora apareces con [${tag}] ${name} en tu tarjeta.`);
  }

  async function handleSaveProfile() {
    const primary = selectedBadges[0] ?? 'competitive';
    const secondary = selectedBadges[1] ?? null;
    await updateProfileDraft({
      nickname: nickname.trim() || 'Jugador',
      realName: realName.trim(),
      countryCode,
      primaryGameSlug,
      profileBadge: primary,
      secondaryBadge: secondary,
      bio: bio.trim(),
      socials: {
        x: socials.x.trim().replace(/^@/, ''),
        instagram: socials.instagram.trim().replace(/^@/, ''),
        discord: socials.discord.trim(),
        twitch: socials.twitch.trim().replace(/^@/, ''),
        youtube: socials.youtube.trim().replace(/^@/, ''),
      },
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onClose();
  }

  async function handleSendBetaFeedback() {
    if (feedbackMsg.trim().length < 4) return;
    try {
      setSendingFeedback(true);
      const res = await gamingHubApi.submitBetaFeedback({
        gamertag: nickname || 'BetaTester',
        category: feedbackCat,
        screen_name: 'settings',
        message: feedbackMsg.trim(),
      });
      setFeedbackMsg('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      showArenaAlert('Reporte Beta enviado', res.message);
      if (isDeveloper) adminQuery.refetch();
    } catch (err) {
      showArenaAlert('Error', err instanceof Error ? err.message : 'No se pudo enviar');
    } finally {
      setSendingFeedback(false);
    }
  }

  async function handleReviewClaim(claimId: string, status: 'verified' | 'rejected') {
    try {
      await gamingHubApi.reviewProClaim(claimId, status);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      adminQuery.refetch();
    } catch (err) {
      showArenaAlert('Admin', err instanceof Error ? err.message : 'Error');
    } finally {
    }
  }

  async function handleEmailAuth() {
    if (!email.trim() || password.length < 6) {
      showArenaAlert('Cuenta', 'Ingresa un correo válido y contraseña de al menos 6 caracteres.');
      return;
    }
    try {
      setAuthBusy(true);
      if (authMode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        const res = await signUpWithEmail(email.trim(), password);
        if (res.needsConfirmation) {
          showArenaAlert('Cuenta creada', 'Revisa tu correo para confirmar tu sesión.');
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      showArenaAlert('Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setAuthBusy(false);
    }
  }

  const languageOptions: Array<{ key: LanguagePreference; label: string }> = [
    { key: 'auto', label: t('profile.langAuto') },
    { key: 'es', label: t('profile.langEs') },
    { key: 'en', label: t('profile.langEn') },
  ];

  const badgeOptions: Array<{ key: ProfileStatusBadge; label: string }> = [
    ...(isDeveloper ? [{ key: 'developer' as const, label: 'Desarrollador' }] : []),
    { key: 'pro_player', label: 'Pro Player' },
    { key: 'partner', label: 'Partner' },
    { key: 'streamer', label: 'Streamer' },
    { key: 'pro_member', label: 'Pro' },
    { key: 'competitive', label: 'Competitivo' },
  ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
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
          <Text style={[styles.topTitle, { color: theme.text }]}>
            {t('profile.settingsModalTitle')}
          </Text>
          <Pressable onPress={handleSaveProfile} hitSlop={10}>
            <Text style={[styles.saveHeaderText, { color: theme.accentBright }]}>
              {t('common.save')}
            </Text>
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          {/* 1. EDIT PLAYER PROFILE + DUAL BADGES (#14) */}
          <AthetiksCard style={styles.sectionCard}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {t('profile.editProfileSection')}
            </Text>

            <View style={styles.twoCol}>
              <TextInput
                value={nickname}
                onChangeText={setNickname}
                placeholder={t('profile.nicknamePlaceholder')}
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={realName}
                onChangeText={setRealName}
                placeholder={t('profile.realNamePlaceholder')}
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1.4, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
              />
            </View>

            <Text style={[styles.subSectionLabel, { color: theme.textSecondary }]}>
              Etiquetas visibles (elige hasta 2 — incluye Streamer y Partner)
            </Text>
            <View style={styles.wrapRow}>
              {badgeOptions.map((opt) => {
                const active = selectedBadges.includes(opt.key);
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleToggleBadge(opt.key)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.backgroundElevated,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.pillText,
                        { color: active ? theme.accentBright : theme.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Country Flag Selector */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {COUNTRY_OPTIONS.map((c) => {
                const active = countryCode === c.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => setCountryCode(c.code)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.backgroundElevated,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.pillText,
                        { color: active ? theme.accentBright : theme.textSecondary },
                      ]}>
                      {c.flag} {c.code}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Primary Competitive Game */}
            <Text style={[styles.subSectionLabel, { color: theme.textSecondary }]}>
              Juego principal (define tus stats K/D y Winrate)
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {games.slice(0, 14).map((g) => {
                const active = primaryGameSlug === g.slug;
                return (
                  <Pressable
                    key={g.id}
                    onPress={() => setPrimaryGameSlug(g.slug)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.accent : theme.backgroundElevated,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.pillText,
                        { color: active ? theme.accentContrast : theme.textSecondary },
                      ]}>
                      {g.full_name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <TextInput
              value={bio}
              onChangeText={setBio}
              multiline
              placeholder={t('profile.bio')}
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { minHeight: 62, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
            />

            <ActionPill label={t('profile.saveChanges')} onPress={handleSaveProfile} />
          </AthetiksCard>

          {/* 1.5 TEAM SELECTOR WITH OWWC MEXICO + LIVE LIQUIPEDIA SEARCH (#7/#8) */}
          <AthetiksCard style={styles.sectionCard}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Mi Equipo Esports ({onboardingState.myTeam?.teamName})
            </Text>
            <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
              Busca cualquier equipo en nuestro catálogo o directo en Liquipedia (ej. OWWC Mexico, KRÜ, Six Karma).
            </Text>

            <View style={styles.wrapRow}>
              {[
                { name: 'OWWC Mexico', tag: 'OWWC MX' },
                { name: 'Sentinels', tag: 'SEN' },
                { name: 'KRÜ Esports', tag: 'KRU' },
                { name: 'Estral Esports', tag: 'EST' },
              ].map((quick) => (
                <Pressable
                  key={quick.tag}
                  onPress={() => handleSelectTeam(quick.name, quick.tag)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor:
                        onboardingState.myTeam?.teamName === quick.name
                          ? theme.accentSoft
                          : theme.backgroundElevated,
                      borderColor:
                        onboardingState.myTeam?.teamName === quick.name
                          ? theme.accent
                          : theme.border,
                    },
                  ]}>
                  <Text style={[styles.pillText, { color: theme.text }]}>{quick.name}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.twoCol}>
              <TextInput
                value={teamQuery}
                onChangeText={setTeamQuery}
                placeholder="Buscar equipo en Liquipedia..."
                placeholderTextColor={theme.textMuted}
                onSubmitEditing={handleSearchTeams}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
              />
              <ActionPill
                label={searchingTeams ? '...' : 'Buscar'}
                variant="secondary"
                onPress={handleSearchTeams}
              />
            </View>

            {teamResults.map((item) => (
              <Pressable
                key={`${item.name}-${item.tag}`}
                onPress={() => handleSelectTeam(item.name, item.tag)}
                style={[styles.settingsRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowLabel, { color: theme.text }]}>{item.name}</Text>
                  <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                    [{item.tag}] · {item.source}
                  </Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.accentBright }}>
                  Elegir
                </Text>
              </Pressable>
            ))}
          </AthetiksCard>

          {/* 2. SOCIAL NETWORKS WITH DIRECT LINK + VISIBILITY SWITCHES (#10, #13) */}
          <AthetiksCard style={styles.sectionCard}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Redes Sociales y Visibilidad en Perfil
            </Text>
            {SOCIAL_CONFIGS.map((sc) => {
              const visKey = `social:${sc.key}`;
              const isVisible = visibilityMap[visKey] !== false;
              const supportsLiveOAuth =
                sc.key === 'twitch' || sc.key === 'discord' || sc.key === 'youtube';
              return (
                <View key={sc.key} style={styles.socialEditRow}>
                  <View style={styles.rowBetween}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <PlatformLogoBadge id={sc.key} size={30} />
                      <Text style={[styles.rowLabel, { color: theme.text }]}>{sc.label}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      {supportsLiveOAuth ? (
                        <Pressable
                          onPress={async () => {
                            const oauthRes = await launchOfficialOAuthConnect(sc.key);
                            if (oauthRes.status === 'connected' && oauthRes.handle) {
                              const cleanedHandle = oauthRes.handle.replace(/^@/, '');
                              const nextSocials = { ...socials, [sc.key]: cleanedHandle };
                              setSocials(nextSocials);
                              await updateProfileDraft({ socials: nextSocials });
                              Haptics.notificationAsync(
                                Haptics.NotificationFeedbackType.Success,
                              ).catch(() => {});
                              showArenaAlert(
                                `${sc.label} conectado`,
                                `Vinculado como ${oauthRes.handle} y guardado en tu perfil.`,
                              );
                              return;
                            }
                            if (oauthRes.status === 'cancelled') return;
                            showArenaAlert(
                              sc.label,
                              'No se pudo completar el inicio de sesión oficial. También puedes escribir tu usuario abajo.',
                            );
                          }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.accentBright }}>
                            Iniciar sesión
                          </Text>
                        </Pressable>
                      ) : (
                        <Pressable onPress={() => openExternalStreamOrApp(sc.authUrl)}>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted }}>
                            Abrir ↗
                          </Text>
                        </Pressable>
                      )}
                      <Switch
                        value={isVisible}
                        onValueChange={() => toggleAccountVisibility(visKey)}
                        trackColor={{ false: theme.border, true: theme.accent }}
                      />
                    </View>
                  </View>
                  <TextInput
                    value={socials[sc.key]}
                    onChangeText={(val) => setSocials((prev) => ({ ...prev, [sc.key]: val }))}
                    autoCapitalize="none"
                    placeholder={sc.placeholder}
                    placeholderTextColor={theme.textMuted}
                    style={[styles.input, { backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
                  />
                </View>
              );
            })}
            <ActionPill label="Guardar redes" variant="secondary" onPress={handleSaveProfile} />
          </AthetiksCard>

          {/* 3. LINKED GAMING ACCOUNTS (with official link + logo visibility switch) */}
          <LinkedAccountsCard compact />

          {/* 4. APP PREFERENCES + WIDGETS/NOTIFICATIONS (#9 moved here from Profile) */}
          <AthetiksCard style={styles.sectionCard}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {t('profile.appSettings')}
            </Text>

            <Pressable onPress={onOpenWidgets} style={styles.settingsRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowLabel, { color: theme.text }]}>
                  Alertas de partidos y Widgets
                </Text>
                <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                  Anti-Spoiler, alertas 15m antes y vista previa de widget
                </Text>
              </View>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={14}
                color={theme.textMuted}
              />
            </Pressable>

            <HairlineDivider />

            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowLabel, { color: theme.text }]}>
                  {t('profile.languageTitle')}
                </Text>
                <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                  {t('profile.detected')}: {detectedLocale === 'es' ? 'Español' : 'English'}
                </Text>
              </View>
            </View>

            <View style={styles.twoCol}>
              {languageOptions.map((opt) => {
                const active = preference === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => {
                      setPreference(opt.key);
                      Haptics.selectionAsync().catch(() => {});
                    }}
                    style={[
                      styles.langBtn,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.backgroundElevated,
                        borderColor: active ? theme.accent : theme.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.pillText,
                        { color: active ? theme.accentBright : theme.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <HairlineDivider />

            <View style={styles.rowBetween}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>
                {t('profile.welcomeSoundLabel')}
              </Text>
              <Switch
                value={onboardingState.welcomeSoundEnabled}
                onValueChange={(val) => setWelcomeSoundEnabled(val)}
                trackColor={{ false: theme.border, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            <HairlineDivider />

            <Pressable
              onPress={() => {
                onClose();
                openOnboarding();
              }}
              style={styles.settingsRow}>
              <Text style={[styles.rowLabel, { color: theme.accentBright }]}>
                {t('profile.reopenOnboarding')}
              </Text>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={14}
                color={theme.accentBright}
              />
            </Pressable>
          </AthetiksCard>

          {/* 5. GAMINGHUB PRO / DEVELOPER ALL-ACCESS (#6) */}
          <AthetiksCard highlighted style={styles.sectionCard}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                {isDeveloper ? 'Acceso Total Desarrollador' : t('profile.proBannerTitle')}
              </Text>
              <ProBadge label={isDeveloper ? 'DEV PRO' : isPro ? 'PRO ACTIVO' : 'PRO'} />
            </View>
            <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
              {isDeveloper
                ? 'Todos los beneficios Pro activos de por vida: setups ilimitados, Coach IA ilimitado y foto de perfil + banner en GIF animado.'
                : t('profile.proBannerSubtitle')}
            </Text>
            {!isDeveloper ? (
              <ActionPill
                label={t('profile.managePro')}
                variant="pro"
                onPress={() => {
                  onClose();
                  onOpenPaywall();
                }}
              />
            ) : null}
          </AthetiksCard>

          {/* 5.2 SECRET DEVELOPER ADMIN PANEL (#15 Idea #1) */}
          {isDeveloper ? (
            <AthetiksCard style={styles.sectionCard}>
              <View style={styles.rowBetween}>
                <Text style={[styles.sectionTitle, { color: theme.accentBright }]}>
                  Panel Admin Desarrollador
                </Text>
                <Pressable onPress={() => adminQuery.refetch()}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSecondary }}>
                    Actualizar
                  </Text>
                </Pressable>
              </View>
              {adminQuery.isLoading ? (
                <ActivityIndicator color={theme.accent} />
              ) : (
                <>
                  <Text style={[styles.rowLabel, { color: theme.text }]}>
                    Beta Testers registrados: {adminQuery.data?.total_beta_testers ?? 0} /{' '}
                    {adminQuery.data?.founder_cap ?? 14}
                  </Text>
                  <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                    Solicitudes Pro Player ({adminQuery.data?.pending_pro_claims.length ?? 0}) ·
                    Reportes Beta ({adminQuery.data?.recent_feedback.length ?? 0})
                  </Text>
                  {(adminQuery.data?.pending_pro_claims ?? []).slice(0, 5).map((c) => (
                    <View
                      key={c.id}
                      style={[
                        styles.adminItemBox,
                        { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                      ]}>
                      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
                        {c.target_player_handle} · {c.status.toUpperCase()}
                      </Text>
                      <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                        Código {c.verification_code} · {c.proof_url}
                      </Text>
                      {c.status === 'pending' ? (
                        <View style={styles.twoCol}>
                          <ActionPill
                            label="Aprobar"
                            onPress={() => handleReviewClaim(c.id, 'verified')}
                          />
                          <ActionPill
                            label="Rechazar"
                            variant="danger"
                            onPress={() => handleReviewClaim(c.id, 'rejected')}
                          />
                        </View>
                      ) : null}
                    </View>
                  ))}
                </>
              )}
            </AthetiksCard>
          ) : null}

          {/* 5.4 1-TAP BETA BUG & IDEA REPORTER (#15 Idea #4) */}
          <AthetiksCard style={styles.sectionCard}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Reportar bug o idea (Beta Cerrada)
            </Text>
            <View style={styles.twoCol}>
              <Pressable
                onPress={() => setFeedbackCat('bug')}
                style={[
                  styles.langBtn,
                  {
                    backgroundColor: feedbackCat === 'bug' ? theme.accentSoft : theme.backgroundElevated,
                    borderColor: feedbackCat === 'bug' ? theme.accent : theme.border,
                  },
                ]}>
                <Text style={[styles.pillText, { color: theme.text }]}>Reportar Bug</Text>
              </Pressable>
              <Pressable
                onPress={() => setFeedbackCat('idea')}
                style={[
                  styles.langBtn,
                  {
                    backgroundColor: feedbackCat === 'idea' ? theme.accentSoft : theme.backgroundElevated,
                    borderColor: feedbackCat === 'idea' ? theme.accent : theme.border,
                  },
                ]}>
                <Text style={[styles.pillText, { color: theme.text }]}>Sugerir Idea</Text>
              </Pressable>
            </View>
            <TextInput
              value={feedbackMsg}
              onChangeText={setFeedbackMsg}
              multiline
              placeholder="Cuéntanos qué pantalla falló o qué mejorarías..."
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { minHeight: 62, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
            />
            <ActionPill
              label={sendingFeedback ? 'Enviando...' : 'Enviar reporte Beta'}
              variant="secondary"
              disabled={sendingFeedback || feedbackMsg.trim().length < 4}
              onPress={handleSendBetaFeedback}
            />
          </AthetiksCard>

          {/* 5.5 CLOUD ACCOUNT AUTH (if Guest) */}
          {!user ? (
            <AthetiksCard style={styles.sectionCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                {authMode === 'login' ? t('profile.loginTab') : t('profile.signupTab')}
              </Text>
              <View style={styles.twoCol}>
                <Pressable
                  onPress={() => setAuthMode('login')}
                  style={[
                    styles.langBtn,
                    {
                      backgroundColor:
                        authMode === 'login' ? theme.accentSoft : theme.backgroundElevated,
                      borderColor: authMode === 'login' ? theme.accent : theme.border,
                    },
                  ]}>
                  <Text style={[styles.pillText, { color: theme.text }]}>
                    {t('profile.loginTab')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setAuthMode('signup')}
                  style={[
                    styles.langBtn,
                    {
                      backgroundColor:
                        authMode === 'signup' ? theme.accentSoft : theme.backgroundElevated,
                      borderColor: authMode === 'signup' ? theme.accent : theme.border,
                    },
                  ]}>
                  <Text style={[styles.pillText, { color: theme.text }]}>
                    {t('profile.signupTab')}
                  </Text>
                </Pressable>
              </View>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder={t('profile.emailPlaceholder')}
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder={t('profile.passwordPlaceholder')}
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
              />
              <ActionPill
                label={authBusy ? t('profile.connecting') : t('profile.continue')}
                disabled={authBusy}
                onPress={handleEmailAuth}
              />
              <View style={{ gap: 10 }}>
                <ActionPill
                  label="Continuar con Google"
                  variant="secondary"
                  onPress={() => signInWithGoogle().catch((e) => showArenaAlert('Google', String(e)))}
                />
                {Platform.OS === 'ios' ? (
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                    buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                    cornerRadius={Radius.sm}
                    style={{ width: '100%', height: 44 }}
                    onPress={() => signInWithApple().catch((e) => showArenaAlert('Apple', String(e)))}
                  />
                ) : null}
              </View>
            </AthetiksCard>
          ) : null}

          {/* 5.6 BLOCKED USERS MANAGEMENT */}
          {(onboardingState.blockedUsers ?? []).length > 0 ? (
            <AthetiksCard style={styles.sectionCard}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Usuarios bloqueados ({onboardingState.blockedUsers.length})
              </Text>
              {onboardingState.blockedUsers.map((handle) => (
                <View key={handle} style={styles.settingsRow}>
                  <Text style={[styles.rowLabel, { color: theme.textSecondary }]}>@{handle}</Text>
                  <Pressable onPress={() => unblockUser(handle)}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: theme.accentBright }}>
                      Desbloquear
                    </Text>
                  </Pressable>
                </View>
              ))}
            </AthetiksCard>
          ) : null}

          {/* 6. LEGAL & ACCOUNT ACTIONS */}
          <AthetiksCard style={styles.sectionCard}>
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/legal/privacy`)}
              style={styles.settingsRow}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>
                {t('profile.privacy')}
              </Text>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={14}
                color={theme.textMuted}
              />
            </Pressable>
            <HairlineDivider />
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/legal/terms`)}
              style={styles.settingsRow}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>
                {t('profile.terms')}
              </Text>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={14}
                color={theme.textMuted}
              />
            </Pressable>
            <HairlineDivider />
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/legal/account-deletion`)}
              style={styles.settingsRow}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>
                Eliminar cuenta
              </Text>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={14}
                color={theme.textMuted}
              />
            </Pressable>
          </AthetiksCard>

          {user ? (
            <View style={{ gap: 10 }}>
              <ActionPill
                label={t('profile.signOut')}
                variant="secondary"
                onPress={async () => {
                  await signOut();
                  onClose();
                }}
              />
              <ActionPill
                label={deletingAccount ? '...' : t('profile.deleteAccount')}
                variant="danger"
                disabled={deletingAccount}
                onPress={onDeleteAccount}
              />
            </View>
          ) : null}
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
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { fontFamily: DisplayFont.bold, fontSize: 18, letterSpacing: 0.4 },
  saveHeaderText: { fontSize: 14, fontWeight: '800' },
  scrollContent: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 140 },
  sectionCard: { padding: Spacing.three, gap: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  subSectionLabel: { fontSize: 12, fontWeight: '600' },
  twoCol: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipRow: { gap: 8, paddingVertical: 2 },
  input: {
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  pillText: { fontSize: 12, fontWeight: '700' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowLabel: { fontSize: 14, fontWeight: '600' },
  rowSub: { fontSize: 12, lineHeight: 17 },
  langBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 10,
  },
  socialEditRow: { gap: 6 },
  adminItemBox: {
    padding: 10,
    borderRadius: Radius.sm,
    borderWidth: 1,
    gap: 6,
  },
});
