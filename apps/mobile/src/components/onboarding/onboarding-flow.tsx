import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as Notifications from 'expo-notifications';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { PlayerAvatar, TeamCrest } from '@/components/athetiks/team-crest';
import { ActionPill, ProBadge } from '@/components/athetiks/ui-primitives';
import { LinkedAccountsCard } from '@/components/scrims/linked-accounts-card';
import { getGameCoverArtUrl } from '@/constants/game-covers';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { useOnboarding } from '@/providers/onboarding-provider';
import { gamingHubApi } from '@/services/api';
import { pickProfileMediaFromLibrary } from '@/services/profile-media';
import { openExternalStreamOrApp } from '@/services/stream-links';

type WizardStep = 'welcome' | 1 | 2 | 3 | 4 | 5 | 6;

const AVATAR_PRESET_COLORS = [
  '#FF5A36',
  '#38BDF8',
  '#10B981',
  '#F59E0B',
  '#A855F7',
  '#EF4444',
];

const BANNER_PRESETS = [
  { id: 'crimson', label: 'Valorant', color: '#331218', accent: '#FF4655' },
  { id: 'amber', label: 'CS2 Gold', color: '#2B210E', accent: '#F59E0B' },
  { id: 'cobalt', label: 'Worlds', color: '#0F2236', accent: '#38BDF8' },
  { id: 'emerald', label: 'OpTic', color: '#10281A', accent: '#22C55E' },
  { id: 'violet', label: 'Arena', color: '#221330', accent: '#A855F7' },
  { id: 'carbon', label: 'Obsidian', color: '#181B22', accent: '#FF5A36' },
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function OnboardingFlow() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { locale, setPreference } = useI18n();
  const { user, accessToken, signInWithEmail, signUpWithEmail, signInWithGoogle, signInWithApple } =
    useAuth();
  const { state, modalVisible, completeOnboarding } = useOnboarding();

  const isEn = locale === 'en';

  const [step, setStep] = useState<WizardStep>('welcome');
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Step 1: Identity & Player Card
  const [nickname, setNickname] = useState(state.profileDraft.nickname);
  const [realName, setRealName] = useState(state.profileDraft.realName);
  const [avatarColor, setAvatarColor] = useState(state.profileDraft.avatarPresetColor);
  const [bannerColor, setBannerColor] = useState(state.profileDraft.bannerPresetColor);
  const [avatarUri, setAvatarUri] = useState<string | null>(state.profileDraft.avatarUri);
  const [bannerUri, setBannerUri] = useState<string | null>(state.profileDraft.bannerUri);

  // Step 2: Favorite Games
  const [gameSearch, setGameSearch] = useState('');
  const [selectedGameSlugs, setSelectedGameSlugs] = useState<string[]>(state.favoriteGameSlugs);

  // Step 3: Teams
  const [teamSearch, setTeamSearch] = useState('');
  const [selectedOrgIds, setSelectedOrgIds] = useState<string[]>(state.followedOrgIds);

  // Step 4: Pro Players
  const [playerSearch, setPlayerSearch] = useState('');
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>(state.followedPlayerIds);

  // Step 5: Notifications
  const [notifyStart, setNotifyStart] = useState(true);
  const [notifyBefore, setNotifyBefore] = useState(true);
  const [notifyResult, setNotifyResult] = useState(false);
  const [notificationsRequested, setNotificationsRequested] = useState(false);

  // Step 6: Post-Config Socials & Gaming Accounts
  const [socialX, setSocialX] = useState(state.profileDraft.socials?.x ?? '');
  const [socialIg, setSocialIg] = useState(state.profileDraft.socials?.instagram ?? '');
  const [socialDiscord, setSocialDiscord] = useState(state.profileDraft.socials?.discord ?? '');
  const [socialTwitch, setSocialTwitch] = useState(state.profileDraft.socials?.twitch ?? '');
  const [socialYoutube, setSocialYoutube] = useState(state.profileDraft.socials?.youtube ?? '');
  const [finishing, setFinishing] = useState(false);

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
    enabled: modalVisible,
  });

  const orgsQuery = useQuery({
    queryKey: ['esports-organizations', 'onboarding'],
    queryFn: () => gamingHubApi.getOrganizations(),
    enabled: modalVisible,
  });

  const playersQuery = useQuery({
    queryKey: ['esports-players', 'onboarding'],
    queryFn: gamingHubApi.getPlayers,
    enabled: modalVisible,
  });

  const liveTeamSearchQuery = useQuery({
    queryKey: ['esports-search-onboarding-team', teamSearch.trim()],
    queryFn: () => gamingHubApi.searchEsportsCatalog(teamSearch.trim(), 'team'),
    enabled: modalVisible && step === 3 && teamSearch.trim().length >= 2,
  });

  const games = gamesQuery.data?.games ?? [];
  const organizations = orgsQuery.data?.organizations ?? [];
  const players = playersQuery.data?.players ?? [];

  const filteredGames = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    const list = q
      ? games.filter(
          (g) =>
            g.full_name.toLowerCase().includes(q) ||
            g.genre.toLowerCase().includes(q) ||
            g.slug.toLowerCase().includes(q),
        )
      : games;
    return {
      featured: list.filter((g) => g.is_featured !== false && (g.popularity_rank ?? 50) <= 16),
      more: list.filter((g) => g.is_featured === false || (g.popularity_rank ?? 50) > 16),
    };
  }, [games, gameSearch]);

  const prioritizedOrgs = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    const selectedSet = new Set(selectedGameSlugs);
    const matches = organizations.filter((org) => {
      if (!q) return true;
      return (
        org.full_name.toLowerCase().includes(q) ||
        org.short_tag.toLowerCase().includes(q) ||
        (org.region_name ?? '').toLowerCase().includes(q)
      );
    });

    return matches.sort((a, b) => {
      const aMatch = (a.rosters ?? []).some((r) => r.game?.slug && selectedSet.has(r.game.slug))
        ? 0
        : 1;
      const bMatch = (b.rosters ?? []).some((r) => r.game?.slug && selectedSet.has(r.game.slug))
        ? 0
        : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.full_name.localeCompare(b.full_name);
    });
  }, [organizations, teamSearch, selectedGameSlugs]);

  const prioritizedPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    const selectedGamesSet = new Set(selectedGameSlugs);
    const matches = players.filter((p) => {
      if (!q) return true;
      return (
        p.in_game_handle.toLowerCase().includes(q) ||
        (p.current_roster?.game?.full_name ?? '').toLowerCase().includes(q) ||
        (p.current_roster?.organization?.short_tag ?? '').toLowerCase().includes(q)
      );
    });

    return matches.sort((a, b) => {
      const aGame = a.current_roster?.game?.slug;
      const bGame = b.current_roster?.game?.slug;
      const aMatch = aGame && selectedGamesSet.has(aGame) ? 0 : 1;
      const bMatch = bGame && selectedGamesSet.has(bGame) ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.in_game_handle.localeCompare(b.in_game_handle);
    });
  }, [players, playerSearch, selectedGameSlugs]);

  function toggleSelection(list: string[], id: string, setter: (next: string[]) => void) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setter(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  async function handleEmailAuth() {
    setAuthError(null);
    if (!email.trim() || password.length < 6) {
      setAuthError(
        isEn
          ? 'Enter a valid email and a password of at least 6 characters.'
          : 'Ingresa un correo válido y una contraseña de al menos 6 caracteres.',
      );
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        const res = await signUpWithEmail(email.trim(), password);
        if (res.needsConfirmation) {
          Alert.alert(
            isEn ? 'Confirm your email' : 'Confirma tu correo',
            isEn
              ? 'We sent a confirmation link. You can finish setting up your profile right now.'
              : 'Enviamos un enlace de confirmación. Ya puedes terminar de personalizar tu perfil.',
          );
        }
      }
      if (!nickname) {
        setNickname(email.split('@')[0] ?? '');
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setStep(1);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Auth error');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleOAuth(provider: 'google' | 'apple') {
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (provider === 'google') {
        await signInWithGoogle();
      } else {
        await signInWithApple();
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setStep(1);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not sign in right now. You can continue with Email or Explore.'
            : 'No se pudo completar el acceso. Puedes continuar con Correo o Explorar.',
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handlePickImage(slot: 'avatar' | 'cover_banner') {
    try {
      const picked = await pickProfileMediaFromLibrary(slot);
      if (!picked) return;
      if (slot === 'avatar') setAvatarUri(picked.uri);
      else setBannerUri(picked.uri);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch (err) {
      Alert.alert('Media', err instanceof Error ? err.message : 'Error');
    }
  }

  async function finalizeOnboarding(requestNotifications: boolean) {
    setFinishing(true);
    try {
      if (requestNotifications && Platform.OS !== 'web') {
        try {
          const { status } = await Notifications.requestPermissionsAsync();
          if (status === 'granted' && accessToken) {
            try {
              const tokenData = await Notifications.getExpoPushTokenAsync();
              if (tokenData?.data) {
                await gamingHubApi.registerPushToken(accessToken, tokenData.data);
              }
            } catch {
              // Expo Go Android SDK 53+ remote push tokens require dev build; permission still granted
            }
          }
        } catch {
          // Graceful fallback on unsupported simulators
        }
      }

      if (accessToken && user) {
        const primaryGame = games.find((g) => g.slug === selectedGameSlugs[0]);
        const cleanNick = nickname.trim() || user.email?.split('@')[0] || 'Player';
        const cleanUsername = cleanNick
          .toLowerCase()
          .replace(/[^a-z0-9_.-]/g, '')
          .slice(0, 24);

        try {
          await gamingHubApi.getMyProfile(accessToken);
          await gamingHubApi.updateMyProfile(accessToken, {
            display_name: realName.trim() || cleanNick,
            ...(cleanUsername.length >= 3 ? { username: cleanUsername } : {}),
            ...(primaryGame && UUID_REGEX.test(primaryGame.id)
              ? { primary_game_id: primaryGame.id }
              : {}),
          });
        } catch {
          // Non-blocking profile sync
        }

        // Persist real UUID follows to backend
        const validOrgIds = selectedOrgIds.filter((id) => UUID_REGEX.test(id));
        const validPlayerIds = selectedPlayerIds.filter((id) => UUID_REGEX.test(id));

        await Promise.allSettled([
          ...validOrgIds.map((orgId) =>
            gamingHubApi.upsertFollow(accessToken, {
              target_entity_type: 'organization',
              target_entity_id: orgId,
              notify_before_match_minutes: notifyBefore ? 15 : 0,
              notify_on_match_start: notifyStart,
              notify_on_match_result: notifyResult,
              show_in_home_widget: true,
            }),
          ),
          ...validPlayerIds.map((playerId) =>
            gamingHubApi.upsertFollow(accessToken, {
              target_entity_type: 'player',
              target_entity_id: playerId,
              notify_before_match_minutes: notifyBefore ? 15 : 0,
              notify_on_match_start: notifyStart,
              notify_on_match_result: notifyResult,
              show_in_home_widget: false,
            }),
          ),
        ]);

        queryClient.invalidateQueries({ queryKey: ['my-profile'] });
        queryClient.invalidateQueries({ queryKey: ['esports-follows'] });
        queryClient.invalidateQueries({ queryKey: ['esports-matches'] });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await completeOnboarding({
        favoriteGameSlugs: selectedGameSlugs,
        followedOrgIds: selectedOrgIds,
        followedPlayerIds: selectedPlayerIds,
        profileDraft: {
          nickname: nickname.trim(),
          realName: realName.trim(),
          avatarPresetColor: avatarColor,
          bannerPresetColor: bannerColor,
          avatarUri,
          bannerUri,
          socials: {
            x: socialX.trim().replace(/^@/, ''),
            instagram: socialIg.trim().replace(/^@/, ''),
            discord: socialDiscord.trim(),
            twitch: socialTwitch.trim().replace(/^@/, ''),
            youtube: socialYoutube.trim().replace(/^@/, ''),
          },
        },
      });
    } finally {
      setFinishing(false);
    }
  }

  if (!modalVisible) return null;

  const progressPct = typeof step === 'number' ? (step / 6) * 100 : 0;

  return (
    <Modal visible={modalVisible} animationType="fade" statusBarTranslucent>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            {step === 'welcome' ? (
              <Text style={[styles.brandWordmark, { color: theme.text }]}>GAMINGHUB</Text>
            ) : (
              <Pressable
                onPress={() => setStep(step === 1 ? 'welcome' : ((step - 1) as WizardStep))}
                hitSlop={10}
                style={styles.backBtn}>
                <AppIcon
                  name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
                  size={18}
                  color={theme.text}
                />
                <Text style={[styles.backText, { color: theme.textSecondary }]}>
                  {step}/6
                </Text>
              </Pressable>
            )}

            <View style={styles.topRightCluster}>
              {/* Quick ES / EN switcher right on onboarding */}
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  void setPreference(isEn ? 'es' : 'en');
                }}
                style={[
                  styles.langPill,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <Text style={[styles.langPillText, { color: theme.text }]}>
                  {isEn ? 'EN' : 'ES'}
                </Text>
              </Pressable>

              {typeof step === 'number' && step >= 1 && step <= 6 ? (
                <Pressable
                  disabled={finishing}
                  onPress={() => {
                    if (step >= 6) {
                      void finalizeOnboarding(notificationsRequested);
                    } else {
                      setStep((step + 1) as WizardStep);
                    }
                  }}
                  hitSlop={10}>
                  <Text style={[styles.skipText, { color: theme.textMuted }]}>
                    {step === 6
                      ? isEn
                        ? 'Done'
                        : 'Finalizar'
                      : isEn
                        ? 'Skip'
                        : 'Omitir'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {typeof step === 'number' ? (
            <View style={[styles.progressTrack, { backgroundColor: theme.backgroundElevated }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: theme.accent, width: `${progressPct}%` },
                ]}
              />
            </View>
          ) : null}

          {/* STEP 0: WELCOME & REGISTER NOW */}
          {step === 'welcome' ? (
            <ScrollView
              contentContainerStyle={styles.scrollBody}
              keyboardShouldPersistTaps="handled">
              <View
                style={[
                  styles.welcomeHero,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <Image
                  source={require('@/assets/images/launch-arena-bg.jpg')}
                  style={styles.fillAbs}
                  contentFit="cover"
                />
                <View style={styles.heroScrim} />
                <View style={styles.welcomeHeroContent}>
                  <View style={[styles.livePill, { backgroundColor: theme.accentSoft }]}>
                    <View style={[styles.liveDot, { backgroundColor: theme.accent }]} />
                    <Text style={[styles.livePillText, { color: theme.accentBright }]}>
                      {isEn ? '34+ COMPETITIVE TITLES' : '34+ JUEGOS COMPETITIVOS'}
                    </Text>
                  </View>
                  <Text style={[styles.heroHeadline, { color: theme.text }]}>
                    {isEn
                      ? 'Your competitive esports arena starts here.'
                      : 'Tu centro de mando esports empieza aquí.'}
                  </Text>
                  <Text style={[styles.heroSub, { color: theme.textSecondary }]}>
                    {isEn
                      ? 'Live scores, pro sensitivity presets, scrim telemetry, and AI coaching built for players.'
                      : 'Marcadores en vivo, configuraciones pro, telemetría de scrims y Coach IA en un solo lugar.'}
                  </Text>
                </View>
              </View>

              <Text style={[styles.sectionLead, { color: theme.text }]}>
                {isEn ? 'Sign up now' : 'Regístrate ahora'}
              </Text>

              {/* iOS Native Sign in with Apple (Required by Apple Guideline 4.8 alongside Google) */}
              {Platform.OS === 'ios' ? (
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                  buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                  cornerRadius={Radius.sm}
                  style={styles.appleButton}
                  onPress={() => handleOAuth('apple')}
                />
              ) : null}

              {/* Google OAuth */}
              <Pressable
                disabled={authBusy}
                onPress={() => handleOAuth('google')}
                style={[
                  styles.oauthBtn,
                  { backgroundColor: theme.text, opacity: authBusy ? 0.6 : 1 },
                ]}>
                <Text style={[styles.oauthBtnText, { color: '#0C0E13' }]}>
                  {isEn ? 'Continue with Google' : 'Continuar con Google'}
                </Text>
              </Pressable>

              {/* Email Auth Toggle & Inline Form */}
              <Pressable
                onPress={() => setShowEmailForm((prev) => !prev)}
                style={[
                  styles.oauthBtn,
                  {
                    backgroundColor: theme.backgroundCard,
                    borderColor: showEmailForm ? theme.accentBorder : theme.border,
                    borderWidth: 1,
                  },
                ]}>
                <Text style={[styles.oauthBtnText, { color: theme.text }]}>
                  {isEn ? 'Continue with Email' : 'Continuar con Correo'}
                </Text>
              </Pressable>

              {showEmailForm ? (
                <View
                  style={[
                    styles.emailBox,
                    { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                  ]}>
                  <View style={styles.authModeRow}>
                    <Pressable onPress={() => setAuthMode('signup')} style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.authModeTab,
                          { color: authMode === 'signup' ? theme.accentBright : theme.textMuted },
                        ]}>
                        {isEn ? 'Create account' : 'Crear cuenta'}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => setAuthMode('login')} style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.authModeTab,
                          { color: authMode === 'login' ? theme.accentBright : theme.textMuted },
                        ]}>
                        {isEn ? 'Sign in' : 'Iniciar sesión'}
                      </Text>
                    </Pressable>
                  </View>

                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder={isEn ? 'Email address' : 'Correo electrónico'}
                    placeholderTextColor={theme.textMuted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder={isEn ? 'Password (min 6 chars)' : 'Contraseña (mín. 6 caracteres)'}
                    placeholderTextColor={theme.textMuted}
                    secureTextEntry
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                  <ActionPill
                    label={
                      authBusy
                        ? isEn
                          ? 'Connecting...'
                          : 'Conectando...'
                        : authMode === 'signup'
                          ? isEn
                            ? 'Create account & personalize'
                            : 'Crear cuenta y personalizar'
                          : isEn
                            ? 'Sign in & personalize'
                            : 'Entrar y personalizar'
                    }
                    disabled={authBusy}
                    onPress={handleEmailAuth}
                  />
                </View>
              ) : null}

              {/* Phone SMS Roadmap Indicator */}
              <Pressable
                onPress={() =>
                  Alert.alert(
                    isEn ? 'Phone sign-in (SMS)' : 'Acceso por teléfono (SMS)',
                    isEn
                      ? 'SMS verification is ready to activate once an SMS provider is connected. Use Google, Apple, or Email for now.'
                      : 'La verificación por SMS se activará en cuanto se conecte el proveedor SMS. Por ahora usa Google, Apple o Correo.',
                  )
                }
                style={[
                  styles.phoneRow,
                  { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                ]}>
                <Text style={[styles.phoneRowText, { color: theme.textSecondary }]}>
                  {isEn ? 'Continue with Phone number' : 'Continuar con número de teléfono'}
                </Text>
                <View style={[styles.soonTag, { backgroundColor: theme.backgroundSelected }]}>
                  <Text style={[styles.soonTagText, { color: theme.textMuted }]}>
                    {isEn ? 'SOON' : 'PRONTO'}
                  </Text>
                </View>
              </Pressable>

              {authError ? (
                <Text style={[styles.errorText, { color: theme.live }]}>{authError}</Text>
              ) : null}

              {/* Apple 5.1.1 Compliant Path: Personalize & Explore without mandatory login */}
              <View style={styles.exploreBlock}>
                <ActionPill
                  variant="primary"
                  label={
                    isEn
                      ? 'Personalize my arena first →'
                      : 'Personalizar mi app primero →'
                  }
                  onPress={() => setStep(1)}
                />
                <Pressable
                  onPress={() => completeOnboarding()}
                  style={styles.skipAllBtn}>
                  <Text style={[styles.skipAllText, { color: theme.textMuted }]}>
                    {isEn ? 'Skip setup and explore live matches' : 'Omitir por ahora y explorar'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          ) : null}

          {/* STEP 1: PLAYER CARD (AVATAR + BANNER + NICKNAME + REAL NAME) */}
          {step === 1 ? (
            <ScrollView
              contentContainerStyle={styles.scrollBody}
              keyboardShouldPersistTaps="handled">
              <Text style={[styles.stepTitle, { color: theme.text }]}>
                {isEn ? 'Create your player card' : 'Crea tu tarjeta gamer'}
              </Text>
              <Text style={[styles.stepSub, { color: theme.textSecondary }]}>
                {isEn
                  ? 'Pick your nickname, photo, and arena banner. You can change them anytime.'
                  : 'Elige tu nickname, foto y banner de arena. Puedes cambiarlos cuando quieras.'}
              </Text>

              {/* Live Player Card Preview */}
              <View
                style={[
                  styles.previewCard,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <Pressable
                  onPress={() => handlePickImage('cover_banner')}
                  style={[styles.previewBanner, { backgroundColor: bannerColor }]}>
                  {bannerUri ? (
                    <Image source={{ uri: bannerUri }} style={styles.fillAbs} contentFit="cover" />
                  ) : (
                    <Image
                      source={require('@/assets/images/launch-arena-bg.jpg')}
                      style={[styles.fillAbs, { opacity: 0.3 }]}
                      contentFit="cover"
                    />
                  )}
                  <View style={styles.bannerPill}>
                    <AppIcon
                      name={{ ios: 'photo', android: 'photo_camera', web: 'image' }}
                      size={12}
                      color="#EAEAF2"
                    />
                    <Text style={styles.bannerPillText}>
                      {isEn ? 'Banner from gallery' : 'Banner de galería'}
                    </Text>
                  </View>
                </Pressable>

                <View style={styles.previewIdentity}>
                  <Pressable
                    onPress={() => handlePickImage('avatar')}
                    style={[
                      styles.previewAvatar,
                      { backgroundColor: avatarColor, borderColor: theme.backgroundCard },
                    ]}>
                    {avatarUri ? (
                      <Image
                        source={{ uri: avatarUri }}
                        style={styles.previewAvatarImg}
                        contentFit="cover"
                      />
                    ) : (
                      <Text style={styles.previewAvatarInitial}>
                        {(nickname.trim() || 'GH').slice(0, 2).toUpperCase()}
                      </Text>
                    )}
                    <View style={[styles.camBadge, { backgroundColor: theme.accent }]}>
                      <AppIcon
                        name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }}
                        size={11}
                        color="#FFFFFF"
                      />
                    </View>
                  </Pressable>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.previewNick, { color: theme.text }]} numberOfLines={1}>
                      {nickname.trim() || (isEn ? 'YourNickname' : 'TuNickname')}
                    </Text>
                    <Text style={[styles.previewReal, { color: theme.textMuted }]} numberOfLines={1}>
                      {realName.trim() || (isEn ? 'Competitive Player' : 'Jugador Competitivo')}
                    </Text>
                  </View>
                  <ProBadge label="GIF PRO" />
                </View>
              </View>

              {/* Quick Preset Swatches so users aren't blocked hunting gallery photos */}
              <View style={styles.swatchSection}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  {isEn ? 'Quick avatar style' : 'Estilo rápido de avatar'}
                </Text>
                <View style={styles.swatchRow}>
                  {AVATAR_PRESET_COLORS.map((hex) => (
                    <Pressable
                      key={hex}
                      onPress={() => {
                        setAvatarUri(null);
                        setAvatarColor(hex);
                      }}
                      style={[
                        styles.colorCircle,
                        {
                          backgroundColor: hex,
                          borderColor: !avatarUri && avatarColor === hex ? '#FFFFFF' : 'transparent',
                        },
                      ]}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.swatchSection}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  {isEn ? 'Quick arena banner' : 'Banner rápido de arena'}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.bannerPresetRow}>
                  {BANNER_PRESETS.map((preset) => {
                    const active = !bannerUri && bannerColor === preset.color;
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => {
                          setBannerUri(null);
                          setBannerColor(preset.color);
                        }}
                        style={[
                          styles.bannerSwatch,
                          {
                            backgroundColor: preset.color,
                            borderColor: active ? preset.accent : theme.border,
                          },
                        ]}>
                        <View style={[styles.swatchDot, { backgroundColor: preset.accent }]} />
                        <Text style={[styles.bannerSwatchText, { color: theme.text }]}>
                          {preset.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.formBlock}>
                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  {isEn ? 'Nickname / Gamertag *' : 'Nickname / Gamertag *'}
                </Text>
                <TextInput
                  value={nickname}
                  onChangeText={setNickname}
                  placeholder={isEn ? 'e.g. TenZ, ShadowMX...' : 'ej. ShadowMX, Kairo...'}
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

                <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                  {isEn ? 'Real name (optional)' : 'Nombre real (opcional)'}
                </Text>
                <TextInput
                  value={realName}
                  onChangeText={setRealName}
                  placeholder={isEn ? 'Optional' : 'Opcional'}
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
            </ScrollView>
          ) : null}

          {/* STEP 2: FAVORITE GAMES (TOP 16 FEATURED + 18 EXPANDED = 34 GAMES) */}
          {step === 2 ? (
            <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
              <Text style={[styles.stepTitle, { color: theme.text }]}>
                {isEn ? 'Pick your favorite games' : 'Elige tus juegos favoritos'}
              </Text>
              <Text style={[styles.stepSub, { color: theme.textSecondary }]}>
                {isEn
                  ? `We'll tailor matches, teams, and pro setups for you (${selectedGameSlugs.length} selected).`
                  : `Personalizaremos partidos, equipos y ajustes pro según lo que juegas (${selectedGameSlugs.length} seleccionados).`}
              </Text>

              <View
                style={[
                  styles.searchBar,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <AppIcon
                  name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                  size={16}
                  color={theme.textMuted}
                />
                <TextInput
                  value={gameSearch}
                  onChangeText={setGameSearch}
                  placeholder={
                    isEn
                      ? 'Search 34+ titles (Valorant, Smash, Tekken...)'
                      : 'Buscar entre 34+ juegos (Valorant, Smash, Tekken...)'
                  }
                  placeholderTextColor={theme.textMuted}
                  style={[styles.searchInput, { color: theme.text }]}
                />
              </View>

              {gamesQuery.isLoading ? (
                <ActivityIndicator color={theme.accent} style={{ marginTop: 24 }} />
              ) : (
                <>
                  {filteredGames.featured.length > 0 ? (
                    <>
                      <Text style={[styles.groupTag, { color: theme.accentBright }]}>
                        {isEn ? 'MOST WATCHED · TOP 16' : 'MÁS VISTOS · TOP 16'}
                      </Text>
                      <View style={styles.gameGrid}>
                        {filteredGames.featured.map((game) => {
                          const selected = selectedGameSlugs.includes(game.slug);
                          const color = getGameAccentColor(game.slug);
                          const coverUrl = getGameCoverArtUrl(game.slug);
                          return (
                            <Pressable
                              key={game.slug}
                              onPress={() =>
                                toggleSelection(selectedGameSlugs, game.slug, setSelectedGameSlugs)
                              }
                              style={[
                                styles.gamePosterTile,
                                {
                                  backgroundColor: theme.backgroundCard,
                                  borderColor: selected ? theme.accent : theme.border,
                                },
                              ]}>
                              {coverUrl ? (
                                <Image
                                  source={{ uri: coverUrl }}
                                  style={styles.fillAbs}
                                  contentFit="cover"
                                  transition={180}
                                />
                              ) : (
                                <View
                                  style={[
                                    styles.fillAbs,
                                    { backgroundColor: `${color}28` },
                                  ]}
                                />
                              )}
                              <View style={styles.gamePosterScrim} />
                              {selected ? (
                                <View
                                  style={[
                                    styles.posterCheckBadge,
                                    { backgroundColor: theme.accent },
                                  ]}>
                                  <Text style={styles.posterCheckText}>✓</Text>
                                </View>
                              ) : null}
                              <Text
                                style={[styles.gamePosterTitle, { color: '#FFFFFF' }]}
                                numberOfLines={2}>
                                {game.full_name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : null}

                  {filteredGames.more.length > 0 ? (
                    <>
                      <Text style={[styles.groupTag, { color: theme.textSecondary }]}>
                        {isEn
                          ? `MORE COMPETITIVE TITLES (${filteredGames.more.length})`
                          : `MÁS JUEGOS COMPETITIVOS (${filteredGames.more.length})`}
                      </Text>
                      <View style={styles.gameGrid}>
                        {filteredGames.more.map((game) => {
                          const selected = selectedGameSlugs.includes(game.slug);
                          const color = getGameAccentColor(game.slug);
                          const coverUrl = getGameCoverArtUrl(game.slug);
                          return (
                            <Pressable
                              key={game.slug}
                              onPress={() =>
                                toggleSelection(selectedGameSlugs, game.slug, setSelectedGameSlugs)
                              }
                              style={[
                                styles.gamePosterTile,
                                {
                                  backgroundColor: theme.backgroundCard,
                                  borderColor: selected ? theme.accent : theme.border,
                                },
                              ]}>
                              {coverUrl ? (
                                <Image
                                  source={{ uri: coverUrl }}
                                  style={styles.fillAbs}
                                  contentFit="cover"
                                  transition={180}
                                />
                              ) : (
                                <View
                                  style={[
                                    styles.fillAbs,
                                    { backgroundColor: `${color}28` },
                                  ]}
                                />
                              )}
                              <View style={styles.gamePosterScrim} />
                              {selected ? (
                                <View
                                  style={[
                                    styles.posterCheckBadge,
                                    { backgroundColor: theme.accent },
                                  ]}>
                                  <Text style={styles.posterCheckText}>✓</Text>
                                </View>
                              ) : null}
                              <Text
                                style={[styles.gamePosterTitle, { color: '#FFFFFF' }]}
                                numberOfLines={2}>
                                {game.full_name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : null}
                </>
              )}
            </ScrollView>
          ) : null}

          {/* STEP 3: ESPORTS TEAMS (42+ GLOBAL ORGANIZATIONS WITH REAL LOGOS) */}
          {step === 3 ? (
            <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
              <Text style={[styles.stepTitle, { color: theme.text }]}>
                {isEn ? 'Follow esports teams' : 'Sigue a tus equipos esports'}
              </Text>
              <Text style={[styles.stepSub, { color: theme.textSecondary }]}>
                {isEn
                  ? `Sorted by your favorite games (${selectedOrgIds.length} following).`
                  : `Ordenados según tus juegos favoritos (${selectedOrgIds.length} seleccionados).`}
              </Text>

              <View
                style={[
                  styles.searchBar,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <AppIcon
                  name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                  size={16}
                  color={theme.textMuted}
                />
                <TextInput
                  value={teamSearch}
                  onChangeText={setTeamSearch}
                  placeholder={isEn ? 'Search 42+ orgs (T1, SEN, KRÜ, G2...)' : 'Buscar 42+ equipos (T1, SEN, KRÜ, G2...)'}
                  placeholderTextColor={theme.textMuted}
                  style={[styles.searchInput, { color: theme.text }]}
                />
              </View>

              {orgsQuery.isLoading ? (
                <ActivityIndicator color={theme.accent} style={{ marginTop: 24 }} />
              ) : (
                <View style={styles.entityList}>
                  {prioritizedOrgs.map((org) => {
                    const selected = selectedOrgIds.includes(org.id);
                    return (
                      <Pressable
                        key={org.id}
                        onPress={() => toggleSelection(selectedOrgIds, org.id, setSelectedOrgIds)}
                        style={[
                          styles.entityRow,
                          {
                            backgroundColor: selected ? theme.accentSoft : theme.backgroundCard,
                            borderColor: selected ? theme.accent : theme.border,
                          },
                        ]}>
                        <TeamCrest tag={org.short_tag} logoUrl={org.logo_image_address} size={40} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.entityName, { color: theme.text }]}>
                            {org.full_name}
                          </Text>
                          <Text style={[styles.entityMeta, { color: theme.textMuted }]}>
                            {org.short_tag} · {org.region_name ?? 'Global'}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.selectBadge,
                            {
                              backgroundColor: selected ? theme.accent : theme.backgroundElevated,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.selectBadgeText,
                              { color: selected ? '#FFFFFF' : theme.textSecondary },
                            ]}>
                            {selected ? (isEn ? 'Following' : 'Siguiendo') : isEn ? 'Follow' : 'Seguir'}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                  {(liveTeamSearchQuery.data?.external_results ?? []).map((ext) => {
                    const selected = selectedOrgIds.includes(ext.id);
                    return (
                      <Pressable
                        key={ext.id}
                        onPress={() => toggleSelection(selectedOrgIds, ext.id, setSelectedOrgIds)}
                        style={[
                          styles.entityRow,
                          {
                            backgroundColor: selected ? theme.accentSoft : theme.backgroundCard,
                            borderColor: selected ? theme.accent : theme.border,
                          },
                        ]}>
                        <TeamCrest tag={ext.short_tag} logoUrl={null} size={40} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.entityName, { color: theme.text }]}>
                            {ext.name}
                          </Text>
                          <Text style={[styles.entityMeta, { color: theme.textMuted }]}>
                            {ext.short_tag} · Liquipedia
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.selectBadge,
                            {
                              backgroundColor: selected ? theme.accent : theme.backgroundElevated,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.selectBadgeText,
                              { color: selected ? '#FFFFFF' : theme.textSecondary },
                            ]}>
                            {selected ? (isEn ? 'Following' : 'Siguiendo') : isEn ? 'Follow' : 'Seguir'}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          ) : null}

          {/* STEP 4: PRO PLAYERS (48+ PROS WITH REAL PORTRAITS) */}
          {step === 4 ? (
            <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
              <Text style={[styles.stepTitle, { color: theme.text }]}>
                {isEn ? 'Follow pro players' : 'Sigue jugadores profesionales'}
              </Text>
              <Text style={[styles.stepSub, { color: theme.textSecondary }]}>
                {isEn
                  ? `Track their matches and copy their sensitivity & crosshairs in Pro Settings (${selectedPlayerIds.length} selected).`
                  : `Sigue sus partidos y copia sus miras y sensibilidad en Ajustes Pro (${selectedPlayerIds.length} seleccionados).`}
              </Text>

              <View
                style={[
                  styles.searchBar,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <AppIcon
                  name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                  size={16}
                  color={theme.textMuted}
                />
                <TextInput
                  value={playerSearch}
                  onChangeText={setPlayerSearch}
                  placeholder={isEn ? 'Search 48+ pros (Faker, TenZ, donk, aspas...)' : 'Buscar 48+ pros (Faker, TenZ, donk, aspas...)'}
                  placeholderTextColor={theme.textMuted}
                  style={[styles.searchInput, { color: theme.text }]}
                />
              </View>

              {playersQuery.isLoading ? (
                <ActivityIndicator color={theme.accent} style={{ marginTop: 24 }} />
              ) : (
                <View style={styles.entityList}>
                  {prioritizedPlayers.map((player) => {
                    const selected = selectedPlayerIds.includes(player.id);
                    const gameAccent = getGameAccentColor(player.current_roster?.game?.slug);
                    return (
                      <Pressable
                        key={player.id}
                        onPress={() =>
                          toggleSelection(selectedPlayerIds, player.id, setSelectedPlayerIds)
                        }
                        style={[
                          styles.entityRow,
                          {
                            backgroundColor: selected ? theme.accentSoft : theme.backgroundCard,
                            borderColor: selected ? theme.accent : theme.border,
                          },
                        ]}>
                        <PlayerAvatar
                          handle={player.in_game_handle}
                          photoUrl={player.photo_image_address}
                          size={42}
                          accentColor={gameAccent}
                        />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.entityName, { color: theme.text }]}>
                            {player.in_game_handle}
                          </Text>
                          <Text style={[styles.entityMeta, { color: theme.textMuted }]}>
                            {player.current_roster?.organization?.short_tag ?? 'PRO'} ·{' '}
                            {player.current_roster?.game?.full_name ?? 'Esports'} ·{' '}
                            {player.primary_role ?? 'Pro'}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.selectBadge,
                            {
                              backgroundColor: selected ? theme.accent : theme.backgroundElevated,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.selectBadgeText,
                              { color: selected ? '#FFFFFF' : theme.textSecondary },
                            ]}>
                            {selected ? (isEn ? 'Following' : 'Siguiendo') : isEn ? 'Follow' : 'Seguir'}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                  {(liveTeamSearchQuery.data?.external_results ?? []).map((ext) => {
                    const selected = selectedOrgIds.includes(ext.id);
                    return (
                      <Pressable
                        key={ext.id}
                        onPress={() => toggleSelection(selectedOrgIds, ext.id, setSelectedOrgIds)}
                        style={[
                          styles.entityRow,
                          {
                            backgroundColor: selected ? theme.accentSoft : theme.backgroundCard,
                            borderColor: selected ? theme.accent : theme.border,
                          },
                        ]}>
                        <TeamCrest tag={ext.short_tag} logoUrl={null} size={40} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.entityName, { color: theme.text }]}>
                            {ext.name}
                          </Text>
                          <Text style={[styles.entityMeta, { color: theme.textMuted }]}>
                            {ext.short_tag} · Liquipedia
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.selectBadge,
                            {
                              backgroundColor: selected ? theme.accent : theme.backgroundElevated,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.selectBadgeText,
                              { color: selected ? '#FFFFFF' : theme.textSecondary },
                            ]}>
                            {selected ? (isEn ? 'Following' : 'Siguiendo') : isEn ? 'Follow' : 'Seguir'}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          ) : null}

          {/* STEP 5: CONTEXTUAL NOTIFICATIONS SOFT PROMPT */}
          {step === 5 ? (
            <ScrollView contentContainerStyle={styles.scrollBody}>
              <Text style={[styles.stepTitle, { color: theme.text }]}>
                {isEn ? 'Never miss a live map' : 'Nunca te pierdas un partido'}
              </Text>
              <Text style={[styles.stepSub, { color: theme.textSecondary }]}>
                {isEn
                  ? 'Get instant match-start alerts and final scores for the teams you follow.'
                  : 'Recibe alertas cuando empiecen tus equipos favoritos y marcadores finales al instante.'}
              </Text>

              {/* Realistic Broadcast Push Preview */}
              <View
                style={[
                  styles.pushMockup,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.accentBorder },
                ]}>
                <View style={styles.pushHeader}>
                  <View style={[styles.pushAppDot, { backgroundColor: theme.accent }]} />
                  <Text style={[styles.pushAppName, { color: theme.textSecondary }]}>
                    GAMINGHUB · {isEn ? 'now' : 'ahora'}
                  </Text>
                </View>
                <Text style={[styles.pushTitle, { color: theme.text }]}>
                  {isEn
                    ? 'LIVE · Sentinels vs G2 Esports'
                    : 'EN VIVO · Sentinels vs G2 Esports'}
                </Text>
                <Text style={[styles.pushBody, { color: theme.textSecondary }]}>
                  {isEn
                    ? 'VCT Americas Kickoff (BO3) Map 3 is starting now. Tap to open the live stream.'
                    : 'VCT Americas Kickoff (BO3) Mapa 3 acaba de empezar. Toca para ver el stream.'}
                </Text>
              </View>

              {/* Alert Type Toggles */}
              <View style={styles.alertToggleStack}>
                {[
                  {
                    label: isEn ? 'Match starts (LIVE)' : 'Inicio de partido (EN VIVO)',
                    active: notifyStart,
                    toggle: () => setNotifyStart((v) => !v),
                  },
                  {
                    label: isEn ? '15 minutes before kickoff' : '15 minutos antes del partido',
                    active: notifyBefore,
                    toggle: () => setNotifyBefore((v) => !v),
                  },
                  {
                    label: isEn ? 'Final match results' : 'Resultados finales',
                    active: notifyResult,
                    toggle: () => setNotifyResult((v) => !v),
                  },
                ].map((item) => (
                  <Pressable
                    key={item.label}
                    onPress={item.toggle}
                    style={[
                      styles.alertRow,
                      { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.entityName, { color: theme.text }]}>{item.label}</Text>
                    <View
                      style={[
                        styles.checkCircle,
                        {
                          backgroundColor: item.active ? theme.accent : 'transparent',
                          borderColor: item.active ? theme.accent : theme.textMuted,
                        },
                      ]}>
                      {item.active ? (
                        <AppIcon
                          name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                          size={12}
                          color="#FFFFFF"
                        />
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </View>

              <View style={styles.finalButtons}>
                <ActionPill
                  label={isEn ? 'Enable alerts & connect accounts' : 'Activar alertas y conectar redes'}
                  disabled={finishing}
                  onPress={() => {
                    setNotificationsRequested(true);
                    setStep(6);
                  }}
                />
                <Pressable
                  disabled={finishing}
                  onPress={() => {
                    setNotificationsRequested(false);
                    setStep(6);
                  }}
                  style={styles.skipAllBtn}>
                  <Text style={[styles.skipAllText, { color: theme.textMuted }]}>
                    {isEn ? 'Not now, continue to accounts' : 'Ahora no, continuar a redes'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          ) : null}

          {/* STEP 6: POST-CONFIGURATION ACCOUNTS & SOCIAL NETWORKS CONNECT */}
          {step === 6 ? (
            <ScrollView
              contentContainerStyle={styles.scrollBody}
              keyboardShouldPersistTaps="handled">
              <Text style={[styles.stepTitle, { color: theme.text }]}>
                {isEn ? 'Connect your accounts & socials' : 'Conecta tus cuentas y redes'}
              </Text>
              <Text style={[styles.stepSub, { color: theme.textSecondary }]}>
                {isEn
                  ? 'Link your real gaming accounts to auto-detect your Top 3 games, and add the social links you want to show on your player card.'
                  : 'Vincula tus cuentas gaming para detectar tu Top 3 de juegos y agrega tus redes sociales. Puedes cambiar o saltar en cualquier momento.'}
              </Text>

              <LinkedAccountsCard compact />

              <View
                style={[
                  styles.pushMockup,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border, gap: 10 },
                ]}>
                <Text style={[styles.entityName, { color: theme.text }]}>
                  {isEn ? 'Social networks' : 'Redes sociales (opcional)'}
                </Text>
                {[
                  { label: 'X / Twitter', value: socialX, set: setSocialX, placeholder: 'Jvv2k', url: 'https://x.com' },
                  { label: 'Instagram', value: socialIg, set: setSocialIg, placeholder: 'jvv.gg', url: 'https://instagram.com' },
                  { label: 'Discord', value: socialDiscord, set: setSocialDiscord, placeholder: '@jvv', url: 'https://discord.com/app' },
                  { label: 'Twitch', value: socialTwitch, set: setSocialTwitch, placeholder: 'tu_canal', url: 'https://twitch.tv' },
                  { label: 'YouTube', value: socialYoutube, set: setSocialYoutube, placeholder: 'tu_canal', url: 'https://youtube.com' },
                ].map((net) => (
                  <View key={net.label} style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSecondary }}>
                        {net.label}
                      </Text>
                      <Pressable onPress={() => openExternalStreamOrApp(net.url)}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: theme.accentBright }}>
                          {isEn ? 'Open app' : 'Abrir app'}
                        </Text>
                      </Pressable>
                    </View>
                    <TextInput
                      value={net.value}
                      onChangeText={net.set}
                      autoCapitalize="none"
                      placeholder={net.placeholder}
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: theme.backgroundElement,
                          borderColor: theme.border,
                          color: theme.text,
                        },
                      ]}
                    />
                  </View>
                ))}
              </View>

              <View style={styles.finalButtons}>
                <ActionPill
                  label={
                    finishing
                      ? isEn
                        ? 'Setting up your arena...'
                        : 'Preparando tu arena...'
                      : isEn
                        ? 'Finish & enter GamingHub'
                        : 'Guardar y entrar a GamingHub'
                  }
                  disabled={finishing}
                  onPress={() => finalizeOnboarding(notificationsRequested)}
                />
                <Pressable
                  disabled={finishing}
                  onPress={() => finalizeOnboarding(notificationsRequested)}
                  style={styles.skipAllBtn}>
                  <Text style={[styles.skipAllText, { color: theme.textMuted }]}>
                    {isEn ? 'Skip for now' : 'Saltar por ahora'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          ) : null}

          {/* Sticky Bottom CTA for Steps 1–4 */}
          {typeof step === 'number' && step < 5 ? (
            <View
              style={[
                styles.bottomDock,
                { backgroundColor: theme.backgroundElement, borderTopColor: theme.border },
              ]}>
              <ActionPill
                label={isEn ? 'Continue' : 'Continuar'}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setStep((step + 1) as WizardStep);
                }}
              />
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
  },
  brandWordmark: {
    fontFamily: DisplayFont.bold,
    fontSize: 15,
    letterSpacing: 3,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  topRightCluster: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  langPillText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  skipText: { fontSize: 13, fontWeight: '700' },
  progressTrack: { height: 3, width: '100%' },
  progressFill: { height: '100%' },
  scrollBody: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 40 },
  welcomeHero: {
    height: 210,
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  fillAbs: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(12, 14, 19, 0.62)',
  },
  welcomeHeroContent: { padding: Spacing.three, gap: 8 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  livePillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  heroHeadline: {
    fontFamily: DisplayFont.bold,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.5,
  },
  heroSub: { fontSize: 13, lineHeight: 19 },
  sectionLead: { fontFamily: DisplayFont.bold, fontSize: 18, letterSpacing: -0.3 },
  appleButton: { width: '100%', height: 48 },
  oauthBtn: {
    paddingVertical: 14,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  oauthBtnText: { fontSize: 14, fontWeight: '700' },
  emailBox: {
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 10,
  },
  authModeRow: { flexDirection: 'row', marginBottom: 4 },
  authModeTab: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 13,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  phoneRowText: { fontSize: 13, fontWeight: '600' },
  soonTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.xs },
  soonTagText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  errorText: { fontSize: 13, fontWeight: '600' },
  exploreBlock: { gap: 10, paddingTop: 4 },
  skipAllBtn: { alignItems: 'center', paddingVertical: 8 },
  skipAllText: { fontSize: 13, fontWeight: '600' },
  stepTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.5,
  },
  stepSub: { fontSize: 13, lineHeight: 19, marginTop: -6 },
  previewCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  previewBanner: {
    height: 112,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: 10,
  },
  bannerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(12, 14, 19, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  bannerPillText: { color: '#EAEAF2', fontSize: 11, fontWeight: '600' },
  previewIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  previewAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    marginTop: -28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewAvatarImg: { width: 54, height: 54, borderRadius: 27 },
  previewAvatarInitial: { color: '#FFFFFF', fontFamily: DisplayFont.bold, fontSize: 19 },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewNick: { fontFamily: DisplayFont.bold, fontSize: 17 },
  previewReal: { fontSize: 12 },
  swatchSection: { gap: 8 },
  swatchRow: { flexDirection: 'row', gap: 12 },
  colorCircle: { width: 34, height: 34, borderRadius: 17, borderWidth: 2 },
  bannerPresetRow: { gap: 8 },
  bannerSwatch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
  },
  swatchDot: { width: 8, height: 8, borderRadius: 4 },
  bannerSwatchText: { fontSize: 12, fontWeight: '700' },
  formBlock: { gap: 8 },
  fieldLabel: { fontSize: 12, fontWeight: '700' },
  input: {
    borderRadius: Radius.sm,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 14,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  groupTag: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  gameGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gamePosterTile: {
    width: '31.4%',
    aspectRatio: 0.75,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 8,
  },
  gamePosterScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '58%',
    backgroundColor: 'rgba(8, 10, 14, 0.72)',
  },
  posterCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterCheckText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  gamePosterTitle: { fontSize: 11, fontWeight: '800', lineHeight: 14 },
  gameTile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  gameDot: { width: 8, height: 8, borderRadius: 4 },
  gameTileText: { fontSize: 13, fontWeight: '700', flex: 1 },
  entityList: { gap: 8 },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  entityName: { fontSize: 14, fontWeight: '700' },
  entityMeta: { fontSize: 12 },
  selectBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  selectBadgeText: { fontSize: 11, fontWeight: '700' },
  pushMockup: {
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 6,
  },
  pushHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pushAppDot: { width: 8, height: 8, borderRadius: 4 },
  pushAppName: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  pushTitle: { fontFamily: DisplayFont.bold, fontSize: 15 },
  pushBody: { fontSize: 13, lineHeight: 18 },
  alertToggleStack: { gap: 8 },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finalButtons: { gap: 10, paddingTop: 6 },
  bottomDock: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
