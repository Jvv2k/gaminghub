import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { showArenaAlert } from '@/components/athetiks/arena-dialog-provider';
import {
  ActionPill,
  AthetiksCard,
  HairlineDivider,
  ProBadge,
  SectionHeader,
  UnderlineTabs,
} from '@/components/athetiks/ui-primitives';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/providers/i18n-provider';
import { useOnboarding } from '@/providers/onboarding-provider';
import {
  gamingHubApi,
  type CoachChatReply,
  type QuickRoutineMode,
  type QuickRoutinePlan,
} from '@/services/api';

type CoachTab = 'routine' | 'chat' | 'progress';

interface ChatBubble {
  id: string;
  role: 'user' | 'coach';
  text: string;
  hasScreenshot?: boolean;
  answer?: CoachChatReply;
}

const RANK_GOALS = [
  { current: 'Oro', target: 'Platino' },
  { current: 'Platino', target: 'Diamante' },
  { current: 'Diamante', target: 'Ascendant / Master' },
  { current: 'Elite', target: 'Unreal' },
  { current: 'Diamond', target: 'Champion' },
];

const FREE_DAILY_CHATS = 5;

function formatTimerSeconds(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CoachScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t, locale } = useI18n();
  const { accessToken, user } = useAuth();
  const {
    state: onboardingState,
    isDeveloper,
    recordCoachMinutes,
    incrementDailyCoachChat,
    updateCoachSettings,
  } = useOnboarding();

  const [tab, setTab] = useState<CoachTab>('routine');
  const [selectedGameSlug, setSelectedGameSlug] = useState<string>('valorant');
  const [selectedMode, setSelectedMode] = useState<QuickRoutineMode>('warmup_15');
  const [activeRoutine, setActiveRoutine] = useState<QuickRoutinePlan | null>(null);
  const [completedExerciseIds, setCompletedExerciseIds] = useState<Record<string, boolean>>({});
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // Exercise Countdown Timer
  const [activeTimerExerciseId, setActiveTimerExerciseId] = useState<string | null>(null);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  // Chat Coach State
  const [chatInput, setChatInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<{ base64: string; mimeType: string } | null>(
    null,
  );
  const [chatMessages, setChatMessages] = useState<ChatBubble[]>([]);
  const [proLimitOpen, setProLimitOpen] = useState(false);

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
  });

  const practiceCodesQuery = useQuery({
    queryKey: ['coach-practice-codes', selectedGameSlug, locale],
    queryFn: () => gamingHubApi.getCoachPracticeCodes(selectedGameSlug, locale),
  });

  const profileQuery = useQuery({
    queryKey: ['my-profile', user?.id],
    queryFn: () => gamingHubApi.getMyProfile(accessToken!),
    enabled: Boolean(accessToken),
  });

  const isProMember = Boolean(profileQuery.data?.entitlements.has_active_pro_membership) || isDeveloper;
  const favSlugs = onboardingState.favoriteGameSlugs;

  const sortedGames = useMemo(() => {
    const raw = gamesQuery.data?.games ?? [];
    const featured = raw.filter((g) => g.is_featured !== false);
    const list = featured.length > 0 ? featured : raw;
    return [...list].sort((a, b) => {
      const ia = favSlugs.indexOf(a.slug);
      const ib = favSlugs.indexOf(b.slug);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return (a.popularity_rank ?? 99) - (b.popularity_rank ?? 99);
    });
  }, [gamesQuery.data?.games, favSlugs]);

  const activeGame = useMemo(
    () => sortedGames.find((g) => g.slug === selectedGameSlug) ?? sortedGames[0],
    [sortedGames, selectedGameSlug],
  );

  const coachProgress = onboardingState.coachProgress ?? {
    streakDays: 3,
    weeklyMinutesCompleted: 75,
    weeklyGoalMinutes: 180,
    dailyChatCount: 0,
    dailyChatDate: new Date().toISOString().slice(0, 10),
    currentRank: 'Platino',
    targetRank: 'Diamante',
    history: [],
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const chatsUsedToday =
    coachProgress.dailyChatDate === todayIso ? coachProgress.dailyChatCount : 0;
  const chatLimitReached = !isProMember && chatsUsedToday >= FREE_DAILY_CHATS;

  const matchingLinkedAccount = useMemo(
    () =>
      (onboardingState.linkedAccounts ?? []).find((a) => a.game_slug === selectedGameSlug) ??
      (onboardingState.linkedAccounts ?? [])[0] ??
      null,
    [onboardingState.linkedAccounts, selectedGameSlug],
  );

  const quickRoutineMutation = useMutation({
    mutationFn: (mode: QuickRoutineMode) =>
      gamingHubApi.generateQuickRoutine({
        game_slug: activeGame?.slug ?? selectedGameSlug,
        game_name: activeGame?.full_name ?? 'Valorant',
        mode,
        target_role: activeGame?.available_roles?.[0] ?? 'Flex',
        current_rank: coachProgress.currentRank,
        target_rank: coachProgress.targetRank,
        locale,
      }),
    onSuccess: ({ routine }) => {
      setActiveRoutine(routine);
      setCompletedExerciseIds({});
      setTimerRunning(false);
      setActiveTimerExerciseId(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    onError: (err) => Alert.alert('Error', err instanceof Error ? err.message : 'Error'),
  });

  // Load initial Warmup Express routine automatically when game changes
  useEffect(() => {
    if (!activeGame) return;
    quickRoutineMutation.mutate(selectedMode);
  }, [activeGame?.slug]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const chatMutation = useMutation({
    mutationFn: async (promptText: string) => {
      if (chatLimitReached) {
        setProLimitOpen(true);
        throw new Error('CHAT_LIMIT');
      }
      const linkedSummary = matchingLinkedAccount
        ? `${matchingLinkedAccount.game_name} ${matchingLinkedAccount.rank_label}, K/D ${matchingLinkedAccount.kd_ratio}, WR ${matchingLinkedAccount.win_rate_pct}%`
        : undefined;

      const res = await gamingHubApi.sendCoachChatMessage({
        game_slug: activeGame?.slug ?? selectedGameSlug,
        game_name: activeGame?.full_name ?? 'Valorant',
        message: promptText,
        current_rank: coachProgress.currentRank,
        target_rank: coachProgress.targetRank,
        linked_stats_summary: linkedSummary,
        image_base64: attachedImage?.base64,
        mime_type: attachedImage?.mimeType,
        locale,
      });
      await incrementDailyCoachChat();
      return { promptText, answer: res.answer, hadImage: Boolean(attachedImage) };
    },
    onSuccess: ({ answer }) => {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `coach-${Date.now()}`,
          role: 'coach',
          text: answer.reply,
          answer,
        },
      ]);
      setAttachedImage(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Error';
      if (msg === 'CHAT_LIMIT') return;
      Alert.alert('Error', msg);
    },
  });

  function handleSendChat(overrideText?: string) {
    const text = (overrideText ?? chatInput).trim();
    if (!text) return;
    if (chatLimitReached) {
      setProLimitOpen(true);
      return;
    }
    setChatMessages((prev) => [
      ...prev,
      {
        id: `user-${Date.now()}`,
        role: 'user',
        text,
        hasScreenshot: Boolean(attachedImage),
      },
    ]);
    setChatInput('');
    chatMutation.mutate(text);
  }

  async function handleAttachScreenshot() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setAttachedImage({ base64: 'ZGVtby1zY3JlZW5zaG90', mimeType: 'image/jpeg' });
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        base64: true,
      });
      if (!picked.canceled && picked.assets[0]?.base64) {
        setAttachedImage({
          base64: picked.assets[0].base64,
          mimeType: picked.assets[0].mimeType || 'image/jpeg',
        });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
    } catch {
      setAttachedImage({ base64: 'ZGVtby1zY3JlZW5zaG90', mimeType: 'image/jpeg' });
    }
  }

  async function handleCopyCode(id: string, code: string) {
    await Clipboard.setStringAsync(code);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 1800);
  }

  function handleCycleRankGoal() {
    const idx = RANK_GOALS.findIndex((r) => r.current === coachProgress.currentRank);
    const next = RANK_GOALS[(idx + 1) % RANK_GOALS.length]!;
    updateCoachSettings({ currentRank: next.current, targetRank: next.target }).catch(() => {});
    Haptics.selectionAsync().catch(() => {});
  }

  function startOrToggleExerciseTimer(exerciseId: string, minutes: number) {
    if (activeTimerExerciseId === exerciseId) {
      setTimerRunning((prev) => !prev);
      return;
    }
    setActiveTimerExerciseId(exerciseId);
    setTimerSecondsLeft(minutes * 60);
    setTimerRunning(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }

  function handleCompleteRoutine() {
    if (!activeRoutine) return;
    recordCoachMinutes(
      activeRoutine.available_minutes,
      activeRoutine.plan_title,
      activeRoutine.game_name,
    ).catch(() => {});
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    showArenaAlert(
      `🔥 +${activeRoutine.available_minutes} min`,
      `${activeRoutine.plan_title} registrada en tu Progreso semanal y en tu Perfil.`,
    );
  }

  const practiceCodes = practiceCodesQuery.data?.codes ?? [];
  const quickPrompts = practiceCodesQuery.data?.quick_prompts ?? [];
  const weeklyPct = Math.min(
    100,
    Math.round((coachProgress.weeklyMinutesCompleted / coachProgress.weeklyGoalMinutes) * 100),
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 20}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={practiceCodesQuery.isRefetching}
            onRefresh={() => {
              practiceCodesQuery.refetch();
            }}
            tintColor={theme.accent}
          />
        }>
        <SectionHeader
          title={t('coach.title')}
          rightSlot={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <AppIcon
                name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }}
                size={16}
                color={theme.accent}
              />
              <Text
                style={{
                  fontFamily: DisplayFont.bold,
                  fontSize: 18,
                  color: theme.text,
                  fontVariant: ['tabular-nums'],
                }}>
                {coachProgress.streakDays}D
              </Text>
            </View>
          }
        />

        {/* 3-Tab OLED Underline Navigation: Rutina | Chat Coach | Progreso */}
        <UnderlineTabs
          items={[
            { key: 'routine', label: t('coach.tabRoutine') },
            { key: 'chat', label: t('coach.tabChat') },
            { key: 'progress', label: t('coach.tabProgress') },
          ]}
          activeKey={tab}
          onChange={(next) => {
            setTab(next);
            Haptics.selectionAsync().catch(() => {});
          }}
        />

        {/* Clean Underline Game Selector (Zero Pill Soup) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ borderBottomWidth: 1, borderBottomColor: theme.separator }}
          contentContainerStyle={{ gap: 18 }}>
          {sortedGames.slice(0, 10).map((game) => {
            const selected = selectedGameSlug === game.slug;
            return (
              <Pressable
                key={game.id}
                onPress={() => setSelectedGameSlug(game.slug)}
                style={{
                  paddingVertical: 9,
                  borderBottomWidth: 2,
                  borderBottomColor: selected ? theme.text : 'transparent',
                  marginBottom: -1,
                }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: selected ? theme.text : theme.textSecondary,
                  }}>
                  {game.full_name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* TAB 1: RUTINA */}
        {tab === 'routine' ? (
          <View style={styles.sectionStack}>
            {/* Coach Smart Diagnosis Block (Flat Tonal, Zero Emojis) */}
            <AthetiksCard style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={[styles.eyebrow, { color: theme.accentBright }]}>
                  {t('coach.diagnosisTitle')}
                </Text>
                <Pressable
                  onPress={handleCycleRankGoal}
                  style={[
                    styles.rankGoalPill,
                    { backgroundColor: theme.backgroundElevated, borderWidth: 0 },
                  ]}>
                  <Text style={[styles.rankGoalText, { color: theme.text }]}>
                    {coachProgress.currentRank} → {coachProgress.targetRank}
                  </Text>
                </Pressable>
              </View>
              <Text style={[styles.diagnosisBody, { color: theme.textSecondary }]}>
                {matchingLinkedAccount
                  ? `Cuenta vinculada (${matchingLinkedAccount.handle}): ${matchingLinkedAccount.rank_label} · K/D ${matchingLinkedAccount.kd_ratio} · WR ${matchingLinkedAccount.win_rate_pct}%. Prioridad hoy: consistencia en primer duelo.`
                  : `Meta activa en ${activeGame?.full_name ?? 'Esports'}: ${coachProgress.currentRank} → ${coachProgress.targetRank}. Elige un bloque rápido abajo para activar tu sesión.`}
              </Text>
            </AthetiksCard>

            {/* 3 Quick-Mode Buttons (Vector Icons, Zero Raw Emojis, Flat Tonal) */}
            <View style={styles.quickModeRow}>
              {(
                [
                  {
                    mode: 'warmup_15' as const,
                    icon: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' } as const,
                    title: t('coach.modeWarmup'),
                    sub: t('coach.modeWarmupSub'),
                  },
                  {
                    mode: 'full_45' as const,
                    icon: { ios: 'scope', android: 'gps_fixed', web: 'gps_fixed' } as const,
                    title: t('coach.modeFull'),
                    sub: t('coach.modeFullSub'),
                  },
                  {
                    mode: 'anti_tilt_10' as const,
                    icon: {
                      ios: 'brain.head.profile',
                      android: 'psychology',
                      web: 'psychology',
                    } as const,
                    title: t('coach.modeAntiTilt'),
                    sub: t('coach.modeAntiTiltSub'),
                  },
                ]
              ).map((m) => {
                const active = selectedMode === m.mode;
                return (
                  <Pressable
                    key={m.mode}
                    onPress={() => {
                      setSelectedMode(m.mode);
                      quickRoutineMutation.mutate(m.mode);
                    }}
                    style={[
                      styles.modeCard,
                      {
                        backgroundColor: active ? theme.backgroundElevated : theme.backgroundCard,
                        borderColor: active ? theme.text : 'transparent',
                        borderWidth: active ? 1 : 0,
                      },
                    ]}>
                    <AppIcon
                      name={m.icon}
                      size={20}
                      color={active ? theme.accent : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.modeTitle,
                        { color: active ? theme.text : theme.textSecondary },
                      ]}
                      numberOfLines={2}>
                      {m.title}
                    </Text>
                    <Text style={[styles.modeSub, { color: theme.textMuted }]}>{m.sub}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Active Routine Exercises + Live Timer + Practice Codes */}
            {quickRoutineMutation.isPending && !activeRoutine ? (
              <AthetiksCard style={styles.loadingCard}>
                <ActivityIndicator color={theme.accent} />
              </AthetiksCard>
            ) : activeRoutine ? (
              <AthetiksCard style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.planTitle, { color: theme.text }]}>
                    {activeRoutine.plan_title}
                  </Text>
                  <View
                    style={[
                      styles.durationPill,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.durationText, { color: theme.accentBright }]}>
                      {activeRoutine.available_minutes}m
                    </Text>
                  </View>
                </View>

                <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                  {activeRoutine.coach_summary}
                </Text>

                <HairlineDivider />

                {activeRoutine.exercises.map((ex) => {
                  const done = Boolean(completedExerciseIds[ex.id]);
                  const isTimerTarget = activeTimerExerciseId === ex.id;
                  const copied = copiedCodeId === ex.id;

                  return (
                    <View
                      key={ex.id}
                      style={[
                        styles.exerciseCard,
                        {
                          backgroundColor: theme.backgroundElevated,
                          borderColor: done ? theme.success : theme.border,
                        },
                      ]}>
                      <View style={styles.rowBetween}>
                        <Pressable
                          onPress={() => {
                            setCompletedExerciseIds((prev) => ({
                              ...prev,
                              [ex.id]: !prev[ex.id],
                            }));
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                          }}
                          style={styles.exerciseCheckRow}>
                          <View
                            style={[
                              styles.checkCircle,
                              {
                                backgroundColor: done ? theme.success : 'transparent',
                                borderColor: done ? theme.success : theme.textMuted,
                              },
                            ]}>
                            {done ? <Text style={styles.checkMark}>✓</Text> : null}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.exerciseTitle, { color: theme.text }]}>
                              {ex.exercise_title}
                            </Text>
                            <Text style={[styles.exerciseMeta, { color: theme.textMuted }]}>
                              {ex.duration_minutes} min · {ex.recommended_tool_or_mode}
                            </Text>
                          </View>
                        </Pressable>

                        <Pressable
                          onPress={() => startOrToggleExerciseTimer(ex.id, ex.duration_minutes)}
                          style={[
                            styles.timerPill,
                            {
                              backgroundColor:
                                isTimerTarget && timerRunning
                                  ? theme.accent
                                  : theme.backgroundCard,
                              borderColor: isTimerTarget ? theme.accent : theme.border,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.timerPillText,
                              {
                                color:
                                  isTimerTarget && timerRunning
                                    ? theme.accentContrast
                                    : theme.accentBright,
                              },
                            ]}>
                            {isTimerTarget
                              ? `${timerRunning ? '❚❚ ' : '▶ '}${formatTimerSeconds(timerSecondsLeft)}`
                              : `▶ ${ex.duration_minutes}:00`}
                          </Text>
                        </Pressable>
                      </View>

                      <Text style={[styles.exerciseDesc, { color: theme.textSecondary }]}>
                        {ex.instructions_text}
                      </Text>

                      <Text style={[styles.benchmarkText, { color: theme.success }]}>
                        Meta: {ex.target_benchmark_text}
                      </Text>

                      {ex.practice_code ? (
                        <Pressable
                          onPress={() => handleCopyCode(ex.id, ex.practice_code!)}
                          style={[
                            styles.codeStrip,
                            { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                          ]}>
                          <Text style={[styles.codeStripText, { color: theme.textSecondary }]} numberOfLines={1}>
                            {t('coach.practiceCode')}: {ex.practice_code}
                          </Text>
                          <Text style={[styles.copyTag, { color: copied ? theme.success : theme.accentBright }]}>
                            {copied ? `✓ ${t('common.copied')}` : t('common.copy')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })}

                <ActionPill
                  label={`${t('coach.completeRoutine')} (${activeRoutine.available_minutes}m)`}
                  onPress={handleCompleteRoutine}
                />
              </AthetiksCard>
            ) : null}
          </View>
        ) : tab === 'chat' ? (
          /* TAB 2: CHAT COACH + ANALISIS DE CAPTURAS */
          <View style={styles.sectionStack}>
            {/* Daily Quota Bar */}
            <AthetiksCard highlighted={chatLimitReached} style={styles.quotaCard}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.quotaTitle, { color: theme.text }]}>
                    {isProMember
                      ? 'GamingHub Pro · Chat Coach ilimitado'
                      : `${chatsUsedToday} / ${FREE_DAILY_CHATS} ${t('coach.chatQuotaLabel')}`}
                  </Text>
                  {!isProMember ? (
                    <View style={[styles.barTrack, { backgroundColor: theme.backgroundElevated }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${Math.min(100, (chatsUsedToday / FREE_DAILY_CHATS) * 100)}%`,
                            backgroundColor: chatLimitReached ? theme.live : theme.accent,
                          },
                        ]}
                      />
                    </View>
                  ) : null}
                </View>
                {isProMember ? (
                  <ProBadge label="PRO ∞" />
                ) : (
                  <Pressable
                    onPress={() => setProLimitOpen(true)}
                    style={[
                      styles.upgradePill,
                      { backgroundColor: theme.proSoft, borderColor: theme.proBorder },
                    ]}>
                    <Text style={[styles.upgradePillText, { color: theme.pro }]}>Pro ∞</Text>
                  </Pressable>
                )}
              </View>
            </AthetiksCard>

            {/* Quick Tactical Prompts */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}>
              {quickPrompts.map((prompt) => (
                <Pressable
                  key={prompt}
                  onPress={() => handleSendChat(prompt)}
                  style={[
                    styles.promptChip,
                    { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                  ]}>
                  <Text style={[styles.promptChipText, { color: theme.textSecondary }]} numberOfLines={2}>
                    {prompt}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Chat Feed */}
            {chatMessages.length === 0 ? (
              <AthetiksCard style={styles.card}>
                <Text style={[styles.planTitle, { color: theme.text }]}>
                  Coach IA · {activeGame?.full_name ?? 'Esports'}
                </Text>
                <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                  Toca una pregunta rápida arriba, escribe tu duda táctica o sube una captura de tu scoreboard para recibir 3 correcciones exactas.
                </Text>
              </AthetiksCard>
            ) : (
              <View style={styles.chatList}>
                {chatMessages.map((msg) => (
                  <View
                    key={msg.id}
                    style={[
                      styles.bubble,
                      msg.role === 'user'
                        ? [styles.userBubble, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]
                        : [styles.coachBubble, { backgroundColor: theme.backgroundCard, borderColor: theme.border }],
                    ]}>
                    {msg.hasScreenshot ? (
                      <Text style={[styles.screenshotTag, { color: theme.pro }]}>
                        📷 Captura adjunta
                      </Text>
                    ) : null}
                    <Text style={[styles.bubbleText, { color: theme.text }]}>{msg.text}</Text>
                    {msg.answer?.action_bullets.map((b, idx) => (
                      <Text key={`${msg.id}-b-${idx}`} style={[styles.bulletText, { color: theme.textSecondary }]}>
                        • {b}
                      </Text>
                    ))}
                    {msg.answer?.recommended_drill ? (
                      <View
                        style={[
                          styles.drillPill,
                          { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                        ]}>
                        <Text style={[styles.drillPillText, { color: theme.accentBright }]}>
                          Drill: {msg.answer.recommended_drill}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            )}

            {/* Composer with Screenshot Attachment */}
            <AthetiksCard style={styles.composerCard}>
              {attachedImage ? (
                <View style={[styles.attachedStrip, { backgroundColor: theme.proSoft }]}>
                  <Text style={[styles.attachedText, { color: theme.pro }]}>
                    📷 {t('coach.screenshotAttached')}
                  </Text>
                  <Pressable onPress={() => setAttachedImage(null)}>
                    <Text style={[styles.attachedText, { color: theme.pro }]}>✕</Text>
                  </Pressable>
                </View>
              ) : null}

              <View style={styles.composerRow}>
                <Pressable
                  onPress={handleAttachScreenshot}
                  style={[
                    styles.attachBtn,
                    { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                  ]}>
                  <AppIcon
                    name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }}
                    size={17}
                    color={attachedImage ? theme.pro : theme.textSecondary}
                  />
                </Pressable>
                <TextInput
                  value={chatInput}
                  onChangeText={setChatInput}
                  placeholder={t('coach.chatPlaceholder')}
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.chatInput,
                    {
                      backgroundColor: theme.backgroundElevated,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                />
                <Pressable
                  disabled={chatMutation.isPending}
                  onPress={() => handleSendChat()}
                  style={[styles.sendBtn, { backgroundColor: theme.accent }]}>
                  {chatMutation.isPending ? (
                    <ActivityIndicator size="small" color={theme.accentContrast} />
                  ) : (
                    <AppIcon
                      name={{ ios: 'arrow.up', android: 'send', web: 'send' }}
                      size={16}
                      color={theme.accentContrast}
                    />
                  )}
                </Pressable>
              </View>
            </AthetiksCard>
          </View>
        ) : (
          /* TAB 3: PROGRESO */
          <View style={styles.sectionStack}>
            <AthetiksCard highlighted style={styles.card}>
              <View style={styles.streakHeroRow}>
                <Text style={[styles.streakBigNumber, { color: theme.accentBright }]}>
                  🔥 {coachProgress.streakDays}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.planTitle, { color: theme.text }]}>
                    {t('coach.streakLabel')}
                  </Text>
                  <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                    {coachProgress.weeklyMinutesCompleted} / {coachProgress.weeklyGoalMinutes} min ·{' '}
                    {weeklyPct}%
                  </Text>
                </View>
              </View>
              <View style={[styles.barTrack, { backgroundColor: theme.backgroundElevated }]}>
                <View
                  style={[styles.barFill, { width: `${weeklyPct}%`, backgroundColor: theme.accent }]}
                />
              </View>
              <View style={styles.goalPillRow}>
                {[120, 180, 300].map((goal) => {
                  const active = coachProgress.weeklyGoalMinutes === goal;
                  return (
                    <Pressable
                      key={goal}
                      onPress={() => updateCoachSettings({ weeklyGoalMinutes: goal })}
                      style={[
                        styles.goalPill,
                        {
                          backgroundColor: active ? theme.accentSoft : theme.backgroundElevated,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.goalPillText,
                          { color: active ? theme.accentBright : theme.textSecondary },
                        ]}>
                        {goal}m / sem
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </AthetiksCard>

            {/* Recommended Practice Codes */}
            <AthetiksCard style={styles.card}>
              <Text style={[styles.planTitle, { color: theme.text }]}>
                {t('coach.practiceCodesTitle')}
              </Text>
              {practiceCodes.map((pc) => {
                const copied = copiedCodeId === pc.id;
                return (
                  <Pressable
                    key={pc.id}
                    onPress={() => handleCopyCode(pc.id, pc.code)}
                    style={[
                      styles.practiceCodeRow,
                      { backgroundColor: theme.backgroundElevated, borderColor: theme.border },
                    ]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.exerciseTitle, { color: theme.text }]}>{pc.title}</Text>
                      <Text style={[styles.exerciseMeta, { color: theme.textMuted }]}>
                        {pc.platform} · {pc.focus}
                      </Text>
                      <Text style={[styles.codeMono, { color: theme.accentBright }]}>{pc.code}</Text>
                    </View>
                    <Text style={[styles.copyTag, { color: copied ? theme.success : theme.textSecondary }]}>
                      {copied ? `✓ ${t('common.copied')}` : t('common.copy')}
                    </Text>
                  </Pressable>
                );
              })}
            </AthetiksCard>

            {/* History */}
            <AthetiksCard style={styles.card}>
              <Text style={[styles.planTitle, { color: theme.text }]}>
                {t('coach.tabHistory')} ({coachProgress.history.length})
              </Text>
              {coachProgress.history.map((item) => (
                <View key={item.id} style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.exerciseTitle, { color: theme.text }]}>{item.title}</Text>
                    <Text style={[styles.exerciseMeta, { color: theme.textMuted }]}>
                      {item.gameName}
                    </Text>
                  </View>
                  <Text style={[styles.durationText, { color: theme.success }]}>
                    +{item.minutes}m
                  </Text>
                </View>
              ))}
            </AthetiksCard>
          </View>
        )}
      </ScrollView>
      </KeyboardAvoidingView>

      {/* GamingHub Pro Unlimited Coach Upsell Modal */}
      <Modal
        visible={proLimitOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setProLimitOpen(false)}>
        <View style={[styles.modalBackdrop, { justifyContent: 'flex-end', paddingBottom: 24 }]}>
          <View
            style={[
              styles.modalCard,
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
            <ProBadge label="GAMINGHUB PRO" />
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {t('coach.chatLimitTitle')}
            </Text>
            <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
              {t('coach.chatLimitBody')}
            </Text>
            <View style={styles.modalActions}>
              <ActionPill
                label={t('common.cancel')}
                variant="secondary"
                onPress={() => setProLimitOpen(false)}
              />
              <ActionPill
                label={t('settings.limitCta')}
                variant="pro"
                onPress={() => {
                  setProLimitOpen(false);
                  router.push('/profile');
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: 112,
    gap: Spacing.three,
  },
  streakBadge: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  streakBadgeText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },

  segmentBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  segmentLabel: { fontSize: 12, fontWeight: '700' },

  chipRow: { gap: 8, paddingVertical: 2 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  filterText: { fontSize: 12, fontWeight: '700' },

  sectionStack: { gap: Spacing.three },
  card: { padding: Spacing.three, gap: 10 },
  loadingCard: { padding: Spacing.four, alignItems: 'center' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' },
  rankGoalPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  rankGoalText: { fontSize: 11, fontWeight: '800' },
  diagnosisBody: { fontSize: 12, lineHeight: 18 },

  quickModeRow: { flexDirection: 'row', gap: 8 },
  modeCard: {
    flex: 1,
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 4,
  },
  modeEmoji: { fontSize: 18 },
  modeTitle: { fontSize: 12, fontWeight: '800' },
  modeSub: { fontSize: 10, fontWeight: '600' },

  planTitle: { fontSize: 15, fontWeight: '800', flexShrink: 1 },
  durationPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  durationText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  bodyMuted: { fontSize: 13, lineHeight: 19 },

  exerciseCard: {
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 7,
  },
  exerciseCheckRow: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { color: '#0C0E13', fontSize: 12, fontWeight: '900' },
  exerciseTitle: { fontSize: 13, fontWeight: '800' },
  exerciseMeta: { fontSize: 11, fontWeight: '600' },
  exerciseDesc: { fontSize: 12, lineHeight: 17 },
  benchmarkText: { fontSize: 11, fontWeight: '700' },
  timerPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  timerPillText: { fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  codeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  codeStripText: { fontSize: 11, fontFamily: 'monospace', flex: 1 },
  copyTag: { fontSize: 11, fontWeight: '800' },

  quotaCard: { padding: 13 },
  quotaTitle: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  barTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  upgradePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  upgradePillText: { fontSize: 11, fontWeight: '800' },

  promptChip: {
    width: 220,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  promptChipText: { fontSize: 12, fontWeight: '600', lineHeight: 16 },

  chatList: { gap: 10 },
  bubble: {
    padding: 13,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 6,
  },
  userBubble: { alignSelf: 'flex-end', maxWidth: '88%' },
  coachBubble: { alignSelf: 'stretch' },
  screenshotTag: { fontSize: 11, fontWeight: '800' },
  bubbleText: { fontSize: 13, lineHeight: 19, fontWeight: '600' },
  bulletText: { fontSize: 12, lineHeight: 18 },
  drillPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
    marginTop: 2,
  },
  drillPillText: { fontSize: 11, fontWeight: '800' },

  composerCard: { padding: 10, gap: 8 },
  attachedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  attachedText: { fontSize: 11, fontWeight: '800' },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatInput: {
    flex: 1,
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },

  streakHeroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  streakBigNumber: {
    fontFamily: DisplayFont.bold,
    fontSize: 32,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  goalPillRow: { flexDirection: 'row', gap: 8 },
  goalPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  goalPillText: { fontSize: 11, fontWeight: '800' },
  practiceCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  codeMono: { fontSize: 12, fontWeight: '800', fontFamily: 'monospace' },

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
  modalTitle: { fontFamily: DisplayFont.bold, fontSize: 20, fontWeight: '800' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
});
