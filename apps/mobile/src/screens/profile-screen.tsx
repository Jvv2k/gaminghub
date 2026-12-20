import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { ProPaywallModal } from '@/components/athetiks/pro-paywall-modal';
import {
  ActionPill,
  AthetiksCard,
  HairlineDivider,
  ProBadge,
  SectionHeader,
} from '@/components/athetiks/ui-primitives';
import { LinkedAccountsCard } from '@/components/scrims/linked-accounts-card';
import { DisplayFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n, type LanguagePreference } from '@/providers/i18n-provider';
import { useOnboarding } from '@/providers/onboarding-provider';
import { API_BASE_URL, gamingHubApi } from '@/services/api';
import {
  pickProfileMediaFromLibrary,
  uploadProfileMediaToStorage,
  type ProfileMediaSlot,
} from '@/services/profile-media';

function LanguageSettingsCard() {
  const theme = useTheme();
  const { preference, detectedLocale, locale, setPreference, t } = useI18n();
  const { state: onboardingState, setWelcomeSoundEnabled, openOnboarding } = useOnboarding();

  const options: Array<{ key: LanguagePreference; label: string }> = [
    { key: 'auto', label: t('profile.langAuto') },
    { key: 'es', label: t('profile.langEs') },
    { key: 'en', label: t('profile.langEn') },
  ];

  const isEn = locale === 'en';

  return (
    <AthetiksCard style={styles.languageCard}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>
            {t('profile.languageTitle')}
          </Text>
          <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
            {t('profile.languageSubtitle')}
          </Text>
        </View>
        <View style={[styles.langIconWrap, { backgroundColor: theme.accentSoft }]}>
          <AppIcon
            name={{ ios: 'globe', android: 'language', web: 'language' }}
            size={18}
            color={theme.accentBright}
          />
        </View>
      </View>

      <View
        style={[
          styles.langSegment,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        {options.map((opt) => {
          const active = preference === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                void setPreference(opt.key);
              }}
              style={[
                styles.langSegmentBtn,
                active && {
                  backgroundColor: theme.accent,
                },
              ]}>
              <Text
                style={[
                  styles.langSegmentText,
                  { color: active ? theme.accentContrast : theme.textSecondary },
                ]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {preference === 'auto' ? (
        <Text style={[styles.detectedNote, { color: theme.textMuted }]}>
          {t('profile.detected')}: {detectedLocale === 'es' ? 'Español' : 'English'}
        </Text>
      ) : null}

      <HairlineDivider />

      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          void setWelcomeSoundEnabled(!onboardingState.welcomeSoundEnabled);
        }}
        style={styles.rowBetween}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>
            {isEn ? 'Arena launch sound' : 'Sonido de bienvenida'}
          </Text>
          <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
            {isEn
              ? 'Subtle crowd roar on launch (respects silent mode).'
              : 'Ambiente de estadio al abrir (respeta el modo silencio).'}
          </Text>
        </View>
        <View
          style={[
            styles.soundPill,
            {
              backgroundColor: onboardingState.welcomeSoundEnabled
                ? theme.accentSoft
                : theme.backgroundElement,
              borderColor: onboardingState.welcomeSoundEnabled ? theme.accentBorder : theme.border,
            },
          ]}>
          <Text
            style={[
              styles.soundPillText,
              {
                color: onboardingState.welcomeSoundEnabled
                  ? theme.accentBright
                  : theme.textMuted,
              },
            ]}>
            {onboardingState.welcomeSoundEnabled ? 'ON' : 'OFF'}
          </Text>
        </View>
      </Pressable>

      <HairlineDivider />

      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          openOnboarding();
        }}
        style={styles.rowBetween}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>
            {isEn ? 'Personalize games & teams' : 'Personalizar juegos y equipos'}
          </Text>
          <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
            {isEn
              ? 'Re-open the 5-step onboarding wizard anytime.'
              : 'Vuelve a abrir el asistente de 5 pasos cuando quieras.'}
          </Text>
        </View>
        <AppIcon
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          size={14}
          color={theme.accentBright}
        />
      </Pressable>
    </AthetiksCard>
  );
}

export function ProfileScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { user, accessToken, isLoading: authLoading, signInWithEmail, signUpWithEmail, signOut } =
    useAuth();

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [preferredRole, setPreferredRole] = useState('');
  const [biography, setBiography] = useState('');
  const [uploadingSlot, setUploadingSlot] = useState<ProfileMediaSlot | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['my-profile', user?.id],
    queryFn: () => gamingHubApi.getMyProfile(accessToken!),
    enabled: Boolean(accessToken),
  });

  const profile = profileQuery.data?.profile;
  const isPro = Boolean(profileQuery.data?.entitlements.has_active_pro_membership);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name);
      setUsername(profile.username);
      setPreferredRole(profile.preferred_role ?? '');
      setBiography(profile.biography_text ?? '');
    }
  }, [profile]);

  const updateProfileMutation = useMutation({
    mutationFn: (payload: Parameters<typeof gamingHubApi.updateMyProfile>[1]) =>
      gamingHubApi.updateMyProfile(accessToken!, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['my-profile', user?.id], updated);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    onError: (err) => {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    },
  });

  const toggleProMutation = useMutation({
    mutationFn: () => gamingHubApi.toggleSandboxProMembership(accessToken!),
    onSuccess: (updated) => {
      queryClient.setQueryData(['my-profile', user?.id], updated);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPaywallOpen(false);
    },
    onError: (err) => {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => gamingHubApi.deleteMyAccount(accessToken!),
    onSuccess: async () => {
      queryClient.clear();
      await signOut();
      Alert.alert(t('profile.deleteAccount'), 'OK');
    },
    onError: (err) => {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    },
  });

  function confirmDeleteAccount() {
    Alert.alert(
      t('profile.deleteAccount'),
      t('profile.legalFooter'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => deleteAccountMutation.mutate(),
        },
      ],
    );
  }

  async function handleAuthSubmit() {
    setAuthError(null);
    setAuthMessage(null);
    if (!email.trim() || password.length < 6) {
      setAuthError('Ingresa un correo válido y contraseña de al menos 6 caracteres.');
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        const res = await signUpWithEmail(email.trim(), password);
        if (res.needsConfirmation) {
          setAuthMessage('Cuenta creada. Revisa tu correo para confirmar tu sesión.');
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'No se pudo autenticar.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handlePickAndUpload(slot: ProfileMediaSlot) {
    if (!user || !accessToken) return;
    try {
      const picked = await pickProfileMediaFromLibrary(slot);
      if (!picked) return;

      if (picked.mediaFormat === 'animated_media' && !isPro) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        setPaywallOpen(true);
        return;
      }

      setUploadingSlot(slot);
      const uploaded = await uploadProfileMediaToStorage(user.id, slot, picked);

      await updateProfileMutation.mutateAsync(
        slot === 'avatar'
          ? {
              avatar_image_address: uploaded.publicUrl,
              avatar_media_format: uploaded.mediaFormat,
            }
          : {
              cover_banner_image_address: uploaded.publicUrl,
              cover_banner_media_format: uploaded.mediaFormat,
            },
      );
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setUploadingSlot(null);
    }
  }

  if (authLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.centered}>
          <ActivityIndicator color={theme.accent} />
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <SectionHeader title={t('profile.title')} subtitle={t('profile.guestSubtitle')} />

          {/* Competitive Player Card & Pro Showcase */}
          <View
            style={[
              styles.guestHeroCard,
              { backgroundColor: theme.backgroundCard, borderColor: theme.border },
            ]}>
            <Image
              source={require('@/assets/images/launch-arena-bg.jpg')}
              style={styles.guestHeroBg}
              contentFit="cover"
            />
            <View style={styles.guestHeroScrim} />
            <View style={styles.guestHeroContent}>
              <ProBadge label="GAMINGHUB PRO" />
              <Text style={[styles.guestHeroTitle, { color: theme.text }]}>
                {t('profile.proBannerTitle')}
              </Text>
              <Text style={[styles.guestHeroDesc, { color: theme.textSecondary }]}>
                {t('profile.proBannerSubtitle')}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.segmentBar,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <Pressable
              onPress={() => setAuthMode('login')}
              style={[
                styles.segmentItem,
                authMode === 'login' && {
                  backgroundColor: theme.backgroundSelected,
                  borderColor: theme.accentBorder,
                  borderWidth: 1,
                },
              ]}>
              <Text
                style={[
                  styles.segmentLabel,
                  { color: authMode === 'login' ? theme.text : theme.textMuted },
                ]}>
                {t('profile.loginTab')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setAuthMode('signup')}
              style={[
                styles.segmentItem,
                authMode === 'signup' && {
                  backgroundColor: theme.backgroundSelected,
                  borderColor: theme.accentBorder,
                  borderWidth: 1,
                },
              ]}>
              <Text
                style={[
                  styles.segmentLabel,
                  { color: authMode === 'signup' ? theme.text : theme.textMuted },
                ]}>
                {t('profile.signupTab')}
              </Text>
            </Pressable>
          </View>

          <AthetiksCard>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder={t('profile.emailPlaceholder')}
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
              placeholder={t('profile.passwordPlaceholder')}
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

            {authError ? (
              <Text style={[styles.errorText, { color: theme.live }]}>{authError}</Text>
            ) : null}
            {authMessage ? (
              <Text style={[styles.infoText, { color: theme.success }]}>{authMessage}</Text>
            ) : null}

            <ActionPill
              label={
                authBusy
                  ? t('profile.connecting')
                  : authMode === 'login'
                    ? t('profile.continue')
                    : t('profile.signupTab')
              }
              disabled={authBusy}
              onPress={handleAuthSubmit}
            />
          </AthetiksCard>

          {/* Linked Gaming Accounts & In-Game Stats */}
          <LinkedAccountsCard />

          {/* App Settings (Always Accessible Even Before Login) */}
          <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
            {t('profile.appSettings')}
          </Text>
          <LanguageSettingsCard />

          <View
            style={[
              styles.groupedList,
              { backgroundColor: theme.backgroundCard, borderColor: theme.border },
            ]}>
            <Pressable
              onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/legal/privacy`)}
              style={styles.settingsRow}>
              <Text style={[styles.settingsRowLabel, { color: theme.text }]}>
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
              <Text style={[styles.settingsRowLabel, { color: theme.text }]}>
                {t('profile.terms')}
              </Text>
              <AppIcon
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={14}
                color={theme.textMuted}
              />
            </Pressable>
          </View>

          <Text style={[styles.legalTiny, { color: theme.textMuted }]}>
            {t('profile.legalFooter')}
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollNoTopPad}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={profileQuery.isRefetching}
            onRefresh={() => {
              void profileQuery.refetch();
            }}
            tintColor={theme.accent}
          />
        }>
        <View style={styles.heroWrapper}>
          <Pressable
            onPress={() => handlePickAndUpload('cover_banner')}
            style={[styles.bannerContainer, { backgroundColor: theme.backgroundElement }]}>
            {profile?.cover_banner_image_address ? (
              <Image
                source={{ uri: profile.cover_banner_image_address }}
                style={styles.bannerImage}
                contentFit="cover"
                autoplay={isPro}
              />
            ) : (
              <Image
                source={require('@/assets/images/launch-arena-bg.jpg')}
                style={[styles.bannerImage, { opacity: 0.52 }]}
                contentFit="cover"
              />
            )}

            <View style={styles.bannerActionBadge}>
              <AppIcon
                name={{ ios: 'photo', android: 'photo_camera', web: 'image' }}
                size={12}
                color="#FAFAFA"
              />
              <Text style={styles.bannerActionText}>
                {uploadingSlot === 'cover_banner' ? t('profile.uploading') : t('profile.cover')}
              </Text>
            </View>
          </Pressable>

          <View style={styles.avatarRow}>
            <Pressable
              onPress={() => handlePickAndUpload('avatar')}
              style={[
                styles.avatarFrame,
                {
                  backgroundColor: theme.backgroundCard,
                  borderColor: isPro ? theme.pro : theme.accent,
                },
              ]}>
              {profile?.avatar_image_address ? (
                <Image
                  source={{ uri: profile.avatar_image_address }}
                  style={styles.avatarImage}
                  contentFit="cover"
                  autoplay={isPro}
                />
              ) : (
                <Text style={[styles.avatarInitial, { color: theme.text }]}>
                  {(profile?.display_name ?? user.email ?? 'G').slice(0, 1).toUpperCase()}
                </Text>
              )}
              <View style={[styles.avatarEditPill, { backgroundColor: theme.accent }]}>
                <AppIcon
                  name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
                  size={11}
                  color={theme.accentContrast}
                />
              </View>
            </Pressable>

            <View style={styles.identityMeta}>
              <View style={styles.nameRow}>
                <Text style={[styles.displayName, { color: theme.text }]} numberOfLines={1}>
                  {profile?.display_name ?? 'Player'}
                </Text>
                {isPro ? <ProBadge label="PRO" /> : null}
              </View>
              <Text style={[styles.usernameText, { color: theme.textMuted }]}>
                @{profile?.username ?? 'player'}
                {profile?.preferred_role ? ` · ${profile.preferred_role}` : ''}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.bodyPadding}>
          {profileQuery.isLoading ? (
            <ActivityIndicator color={theme.accent} />
          ) : profileQuery.error ? (
            <AthetiksCard>
              <Text style={[styles.errorText, { color: theme.warning }]}>
                {t('matches.noConnectionBody')}
              </Text>
            </AthetiksCard>
          ) : (
            <>
              <View
                style={[
                  styles.stripContainer,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <View style={styles.stripCell}>
                  <Text style={[styles.stripVal, { color: isPro ? theme.pro : theme.text }]}>
                    {isPro ? 'Pro' : 'Free'}
                  </Text>
                  <Text style={[styles.stripKey, { color: theme.textMuted }]}>
                    {t('profile.plan')}
                  </Text>
                </View>
                <View style={[styles.verticalSep, { backgroundColor: theme.separator }]} />
                <View style={styles.stripCell}>
                  <Text style={[styles.stripVal, { color: theme.text }]}>
                    {profile?.avatar_media_format === 'animated_media'
                      ? t('profile.animated')
                      : t('profile.static')}
                  </Text>
                  <Text style={[styles.stripKey, { color: theme.textMuted }]}>
                    {t('profile.avatar')}
                  </Text>
                </View>
                <View style={[styles.verticalSep, { backgroundColor: theme.separator }]} />
                <View style={styles.stripCell}>
                  <Text style={[styles.stripVal, { color: theme.text }]}>
                    {profile?.cover_banner_media_format === 'animated_media'
                      ? t('profile.animated')
                      : t('profile.static')}
                  </Text>
                  <Text style={[styles.stripKey, { color: theme.textMuted }]}>
                    {t('profile.cover')}
                  </Text>
                </View>
              </View>

              {/* Linked Gaming Accounts & In-Game Stats */}
              <LinkedAccountsCard />

              {/* App Settings: Language Selector */}
              <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
                {t('profile.appSettings')}
              </Text>
              <LanguageSettingsCard />

              <AthetiksCard>
                <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
                  {t('profile.identity')}
                </Text>

                <TextInput
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder={t('profile.displayName')}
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

                <TextInput
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  placeholder={t('profile.username')}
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

                <TextInput
                  value={preferredRole}
                  onChangeText={setPreferredRole}
                  placeholder={t('profile.preferredRole')}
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

                <TextInput
                  value={biography}
                  onChangeText={setBiography}
                  placeholder={t('profile.bio')}
                  placeholderTextColor={theme.textMuted}
                  multiline
                  style={[
                    styles.input,
                    styles.textArea,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                />

                <ActionPill
                  label={
                    updateProfileMutation.isPending
                      ? t('common.saving')
                      : t('profile.saveChanges')
                  }
                  disabled={updateProfileMutation.isPending}
                  onPress={() =>
                    updateProfileMutation.mutate({
                      display_name: displayName.trim(),
                      username: username.trim(),
                      preferred_role: preferredRole.trim() || null,
                      biography_text: biography.trim() || null,
                    })
                  }
                />
              </AthetiksCard>

              <View
                style={[
                  styles.groupedList,
                  { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                ]}>
                <Pressable onPress={() => setPaywallOpen(true)} style={styles.settingsRow}>
                  <Text style={[styles.settingsRowLabel, { color: theme.pro }]}>
                    {isPro ? t('profile.managePro') : t('profile.proBannerTitle')}
                  </Text>
                  <AppIcon
                    name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                    size={14}
                    color={theme.textMuted}
                  />
                </Pressable>
                <HairlineDivider />
                <Pressable
                  onPress={() => WebBrowser.openBrowserAsync(`${API_BASE_URL}/legal/privacy`)}
                  style={styles.settingsRow}>
                  <Text style={[styles.settingsRowLabel, { color: theme.text }]}>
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
                  <Text style={[styles.settingsRowLabel, { color: theme.text }]}>
                    {t('profile.terms')}
                  </Text>
                  <AppIcon
                    name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                    size={14}
                    color={theme.textMuted}
                  />
                </Pressable>
                <HairlineDivider />
                <Pressable onPress={() => signOut()} style={styles.settingsRow}>
                  <Text style={[styles.settingsRowLabel, { color: theme.textSecondary }]}>
                    {t('profile.signOut')}
                  </Text>
                </Pressable>
                <HairlineDivider />
                <Pressable
                  disabled={deleteAccountMutation.isPending}
                  onPress={confirmDeleteAccount}
                  style={styles.settingsRow}>
                  <Text style={[styles.settingsRowLabel, { color: theme.live }]}>
                    {deleteAccountMutation.isPending
                      ? t('profile.deletingAccount')
                      : t('profile.deleteAccount')}
                  </Text>
                </Pressable>
              </View>

              <Text style={[styles.legalTiny, { color: theme.textMuted }]}>
                {t('profile.legalFooter')}
              </Text>
            </>
          )}
        </View>
      </ScrollView>

      <ProPaywallModal
        visible={paywallOpen}
        isProActive={isPro}
        isToggling={toggleProMutation.isPending}
        onClose={() => setPaywallOpen(false)}
        onToggleSandboxPro={() => toggleProMutation.mutate()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 110 },
  scrollNoTopPad: { paddingBottom: 110 },
  guestHeroCard: {
    height: 152,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  guestHeroBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.45,
  },
  guestHeroScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(12, 14, 19, 0.56)',
  },
  guestHeroContent: {
    padding: Spacing.three,
    gap: 5,
  },
  guestHeroTitle: {
    fontFamily: DisplayFont.bold,
    fontSize: 20,
    letterSpacing: -0.4,
  },
  guestHeroDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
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
  languageCard: { gap: 12 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  sectionHeading: { fontSize: 15, fontWeight: '700' },
  bodyMuted: { fontSize: 12, lineHeight: 17 },
  langIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langSegment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
    gap: 4,
  },
  langSegmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.xs,
    alignItems: 'center',
  },
  langSegmentText: { fontSize: 12, fontWeight: '700' },
  detectedNote: { fontSize: 11, fontWeight: '600' },
  soundPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  soundPillText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  heroWrapper: { marginBottom: Spacing.two },
  bannerContainer: {
    height: 164,
    width: '100%',
    overflow: 'hidden',
  },
  bannerImage: { width: '100%', height: '100%' },
  bannerActionBadge: {
    position: 'absolute',
    right: Spacing.three,
    bottom: Spacing.twoHalf,
    backgroundColor: 'rgba(12, 14, 19, 0.82)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerActionText: { color: '#FAFAFA', fontSize: 11, fontWeight: '600' },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.three,
    marginTop: -40,
    gap: Spacing.twoHalf,
  },
  avatarFrame: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'visible',
  },
  avatarImage: { width: 79, height: 79, borderRadius: 40 },
  avatarInitial: { fontSize: 30, fontWeight: '800' },
  avatarEditPill: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  identityMeta: { flex: 1, paddingBottom: 4, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  displayName: {
    fontFamily: DisplayFont.bold,
    fontSize: 22,
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  usernameText: { fontSize: 13 },
  bodyPadding: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, gap: Spacing.three },
  stripContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingVertical: 14,
  },
  stripCell: { flex: 1, alignItems: 'center', gap: 2 },
  stripVal: { fontSize: 15, fontWeight: '800' },
  stripKey: { fontSize: 11, fontWeight: '500' },
  verticalSep: { width: 1, height: 24 },
  groupTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  input: {
    borderRadius: Radius.sm,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 14,
  },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  groupedList: {
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 15,
  },
  settingsRowLabel: { fontSize: 15, fontWeight: '600' },
  legalTiny: { fontSize: 11, lineHeight: 16, textAlign: 'center', paddingHorizontal: Spacing.two },
  errorText: { fontSize: 13, fontWeight: '600' },
  infoText: { fontSize: 13, fontWeight: '600' },
});
