import * as AppleAuthentication from 'expo-apple-authentication';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  Alert,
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
import { API_BASE_URL, type GameSummary } from '@/services/api';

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

export function AppSettingsModal({
  visible,
  games,
  isPro,
  onClose,
  onOpenPaywall,
  onDeleteAccount,
  deletingAccount,
}: {
  visible: boolean;
  games: GameSummary[];
  isPro: boolean;
  onClose: () => void;
  onOpenPaywall: () => void;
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
    updateProfileDraft,
    setWelcomeSoundEnabled,
    openOnboarding,
    unblockUser,
  } = useOnboarding();

  const draft = onboardingState.profileDraft;

  const [nickname, setNickname] = useState(draft.nickname);
  const [realName, setRealName] = useState(draft.realName);
  const [countryCode, setCountryCode] = useState(draft.countryCode || 'MX');
  const [primaryGameSlug, setPrimaryGameSlug] = useState(draft.primaryGameSlug || 'valorant');
  const [badge, setBadge] = useState<ProfileStatusBadge>(draft.profileBadge || 'developer');
  const [bio, setBio] = useState(draft.bio || '');
  const [xHandle, setXHandle] = useState(draft.socials?.x || '');
  const [igHandle, setIgHandle] = useState(draft.socials?.instagram || '');
  const [discordHandle, setDiscordHandle] = useState(draft.socials?.discord || '');
  const [twitchHandle, setTwitchHandle] = useState(draft.socials?.twitch || '');

  // Auth inline state (for guest users)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setNickname(draft.nickname || 'Jvv');
      setRealName(draft.realName || 'Javier Rodríguez');
      setCountryCode(draft.countryCode || 'MX');
      setPrimaryGameSlug(draft.primaryGameSlug || 'valorant');
      setBadge(draft.profileBadge || 'developer');
      setBio(draft.bio || '');
      setXHandle(draft.socials?.x || '');
      setIgHandle(draft.socials?.instagram || '');
      setDiscordHandle(draft.socials?.discord || '');
      setTwitchHandle(draft.socials?.twitch || '');
    }
  }, [visible]);

  async function handleSaveProfile() {
    await updateProfileDraft({
      nickname: nickname.trim() || 'Jvv',
      realName: realName.trim(),
      countryCode,
      primaryGameSlug,
      profileBadge: badge,
      bio: bio.trim(),
      socials: {
        x: xHandle.trim().replace(/^@/, ''),
        instagram: igHandle.trim().replace(/^@/, ''),
        discord: discordHandle.trim(),
        twitch: twitchHandle.trim().replace(/^@/, ''),
      },
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onClose();
  }

  async function handleEmailAuth() {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Auth', 'Ingresa un correo válido y contraseña de al menos 6 caracteres.');
      return;
    }
    try {
      setAuthBusy(true);
      if (authMode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        const res = await signUpWithEmail(email.trim(), password);
        if (res.needsConfirmation) {
          Alert.alert('Cuenta creada', 'Revisa tu correo para confirmar tu sesión.');
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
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
    { key: 'developer', label: `⚡ ${t('profile.badgeDeveloper')}` },
    { key: 'pro_player', label: `✓ ${t('profile.badgeProPlayer')}` },
    { key: 'pro_member', label: `★ ${t('profile.badgeProMember')}` },
    { key: 'competitive', label: t('profile.badgeCompetitive') },
  ];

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
          <Text style={[styles.topTitle, { color: theme.text }]}>
            {t('profile.settingsModalTitle')}
          </Text>
          <Pressable onPress={handleSaveProfile} hitSlop={10}>
            <Text style={[styles.saveHeaderText, { color: theme.accentBright }]}>
              {t('common.save')}
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* 1. EDIT PLAYER PROFILE */}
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

            {/* Badge Selector */}
            <View style={styles.wrapRow}>
              {badgeOptions.map((opt) => {
                const active = badge === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setBadge(opt.key)}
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

            {/* Main Competitive Game */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {games.slice(0, 10).map((g) => {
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

            {/* Social Handles */}
            <View style={styles.twoCol}>
              <TextInput
                value={xHandle}
                onChangeText={setXHandle}
                autoCapitalize="none"
                placeholder="X / Twitter (ej. Jvv2k)"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={igHandle}
                onChangeText={setIgHandle}
                autoCapitalize="none"
                placeholder="Instagram"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <View style={styles.twoCol}>
              <TextInput
                value={discordHandle}
                onChangeText={setDiscordHandle}
                autoCapitalize="none"
                placeholder="Discord (@usuario)"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={twitchHandle}
                onChangeText={setTwitchHandle}
                autoCapitalize="none"
                placeholder="Twitch"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
              />
            </View>

            <TextInput
              value={bio}
              onChangeText={setBio}
              multiline
              placeholder={t('profile.bio')}
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { minHeight: 66, backgroundColor: theme.backgroundElevated, borderColor: theme.border, color: theme.text }]}
            />

            <ActionPill label={t('profile.saveChanges')} onPress={handleSaveProfile} />
          </AthetiksCard>

          {/* 2. LINKED GAMING ACCOUNTS */}
          <LinkedAccountsCard compact />

          {/* 3. APP PREFERENCES (Language, Stadium Audio, Reopen Onboarding) */}
          <AthetiksCard style={styles.sectionCard}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {t('profile.appSettings')}
            </Text>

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

          {/* 4. GAMINGHUB PRO */}
          <AthetiksCard highlighted style={styles.sectionCard}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                {t('profile.proBannerTitle')}
              </Text>
              <ProBadge label={isPro ? 'PRO ACTIVO' : 'PRO'} />
            </View>
            <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
              {t('profile.proBannerSubtitle')}
            </Text>
            <ActionPill
              label={t('profile.managePro')}
              variant="pro"
              onPress={() => {
                onClose();
                onOpenPaywall();
              }}
            />
          </AthetiksCard>

          {/* 5. CLOUD ACCOUNT AUTH (if Guest) */}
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
                  onPress={() => signInWithGoogle().catch((e) => Alert.alert('Google', String(e)))}
                />
                {Platform.OS === 'ios' ? (
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                    buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                    cornerRadius={Radius.sm}
                    style={{ width: '100%', height: 44 }}
                    onPress={() => signInWithApple().catch((e) => Alert.alert('Apple', String(e)))}
                  />
                ) : null}
              </View>
            </AthetiksCard>
          ) : null}

          {/* 5.5 BLOCKED USERS MANAGEMENT (Apple Guideline 1.2 UGC) */}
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
            {user ? (
              <>
                <HairlineDivider />
                <Pressable onPress={() => signOut()} style={styles.settingsRow}>
                  <Text style={[styles.rowLabel, { color: theme.textSecondary }]}>
                    {t('profile.signOut')}
                  </Text>
                </Pressable>
                <HairlineDivider />
                <Pressable
                  disabled={deletingAccount}
                  onPress={onDeleteAccount}
                  style={styles.settingsRow}>
                  <Text style={[styles.rowLabel, { color: theme.live }]}>
                    {deletingAccount ? t('profile.deletingAccount') : t('profile.deleteAccount')}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </AthetiksCard>

          <Text style={[styles.legalFooter, { color: theme.textMuted }]}>
            {t('profile.legalFooter')}
          </Text>
        </ScrollView>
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
  topTitle: { fontFamily: DisplayFont.bold, fontSize: 17, fontWeight: '800' },
  saveHeaderText: { fontSize: 14, fontWeight: '800' },

  scrollContent: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 48 },
  sectionCard: { padding: Spacing.three, gap: 11 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowLabel: { fontSize: 14, fontWeight: '700' },
  rowSub: { fontSize: 12, lineHeight: 17 },
  twoCol: { flexDirection: 'row', gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chipRow: { gap: 6 },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  pillText: { fontSize: 11, fontWeight: '800' },
  langBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  legalFooter: { fontSize: 11, lineHeight: 16, textAlign: 'center', paddingHorizontal: 8 },
});
