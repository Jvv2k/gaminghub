import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/athetiks/app-icon';
import { MatchListSkeleton } from '@/components/athetiks/editorial-skeleton';
import {
  ActionPill,
  AthetiksCard,
  HairlineDivider,
  SectionHeader,
} from '@/components/athetiks/ui-primitives';
import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/providers/auth-provider';
import { useI18n, type TranslationKey } from '@/providers/i18n-provider';
import { gamingHubApi, type SavedRoutinePlanRecord } from '@/services/api';

const FOCUS_AREA_KEYS: Array<{ key: string; labelKey: TranslationKey }> = [
  { key: 'aim_mechanics', labelKey: 'coach.focus.aim_mechanics' },
  { key: 'positioning', labelKey: 'coach.focus.positioning' },
  { key: 'utility', labelKey: 'coach.focus.utility' },
  { key: 'clutch', labelKey: 'coach.focus.clutch' },
  { key: 'rotations', labelKey: 'coach.focus.rotations' },
];

const SAMPLE_TIMELINE_ES = [
  { step: '01', title: 'Aim Warmup & Tracking', duration: '10m', mode: 'Range / Aim Lab' },
  { step: '02', title: 'Micro-ajustes & Crosshair Placement', duration: '15m', mode: 'Deathmatch' },
  { step: '03', title: 'Escenarios de Clutch & VOD Review', duration: '20m', mode: 'Custom / Replay' },
];

const SAMPLE_TIMELINE_EN = [
  { step: '01', title: 'Aim Warmup & Tracking', duration: '10m', mode: 'Range / Aim Lab' },
  { step: '02', title: 'Micro-adjustments & Crosshair Placement', duration: '15m', mode: 'Deathmatch' },
  { step: '03', title: 'Clutch Scenarios & VOD Review', duration: '20m', mode: 'Custom / Replay' },
];

function formatTimerSeconds(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CoachScreen() {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const { accessToken, user } = useAuth();

  const [viewMode, setViewMode] = useState<'active' | 'history'>('active');
  const [selectedGame, setSelectedGame] = useState<string>('valorant');
  const [selectedRole, setSelectedRole] = useState<string>('Flex');
  const [availableMinutes, setAvailableMinutes] = useState<number>(45);
  const [selectedFocusAreas, setSelectedFocusAreas] = useState<string[]>(['aim_mechanics']);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  const [activeTimerExerciseId, setActiveTimerExerciseId] = useState<string | null>(null);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  const gamesQuery = useQuery({
    queryKey: ['games'],
    queryFn: gamingHubApi.getGames,
  });

  const routinesQuery = useQuery({
    queryKey: ['coaching-routines', user?.id],
    queryFn: () => gamingHubApi.getMyRoutines(accessToken!),
    enabled: Boolean(accessToken),
  });

  const activeGameMeta = useMemo(
    () => (gamesQuery.data?.games ?? []).find((g) => g.slug === selectedGame),
    [gamesQuery.data?.games, selectedGame],
  );

  const availableRoles = activeGameMeta?.available_roles ?? ['Flex'];

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSecondsLeft((previous) => {
        if (previous <= 1) {
          setTimerRunning(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const previewMutation = useMutation({
    mutationFn: () =>
      gamingHubApi.previewRoutine({
        game_slug: selectedGame,
        target_role: selectedRole,
        available_minutes: availableMinutes,
        focus_areas: selectedFocusAreas,
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      gamingHubApi.generateRoutine(accessToken!, {
        game_slug: selectedGame,
        target_role: selectedRole,
        available_minutes: availableMinutes,
        focus_areas: selectedFocusAreas,
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['coaching-routines'] });
      setSelectedPlanId(data.routine.id);
      setViewMode('active');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    onError: (err) => {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error');
    },
  });

  const toggleExerciseMutation = useMutation({
    mutationFn: ({ exerciseId, nextState }: { exerciseId: string; nextState: boolean }) =>
      gamingHubApi.toggleRoutineExercise(accessToken!, exerciseId, nextState),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coaching-routines'] });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    },
  });

  const savedRoutines = routinesQuery.data?.routines ?? [];
  const activeSavedPlan: SavedRoutinePlanRecord | undefined = useMemo(() => {
    if (selectedPlanId) {
      const exact = savedRoutines.find((r) => r.id === selectedPlanId);
      if (exact) return exact;
    }
    return savedRoutines.find((r) => r.plan_status === 'active') ?? savedRoutines[0];
  }, [savedRoutines, selectedPlanId]);

  function toggleFocusArea(key: string) {
    setSelectedFocusAreas((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key].slice(0, 3),
    );
  }

  function handleStartOrToggleTimer(exerciseId: string, durationMinutes: number) {
    if (activeTimerExerciseId === exerciseId) {
      setTimerRunning((prev) => !prev);
      return;
    }
    setActiveTimerExerciseId(exerciseId);
    setTimerSecondsLeft(durationMinutes * 60);
    setTimerRunning(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }

  function handleResetTimer(exerciseId: string, durationMinutes: number) {
    setActiveTimerExerciseId(exerciseId);
    setTimerSecondsLeft(durationMinutes * 60);
    setTimerRunning(false);
  }

  const isGenerating = accessToken ? generateMutation.isPending : previewMutation.isPending;
  const sampleBlocks = locale === 'en' ? SAMPLE_TIMELINE_EN : SAMPLE_TIMELINE_ES;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={routinesQuery.isRefetching}
            onRefresh={() => {
              if (accessToken) routinesQuery.refetch();
            }}
            tintColor={theme.accent}
          />
        }>
        <SectionHeader title={t('coach.title')} subtitle={t('coach.subtitle')} />

        {accessToken ? (
          <View
            style={[
              styles.segmentBar,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <Pressable
              onPress={() => setViewMode('active')}
              style={[
                styles.segmentItem,
                viewMode === 'active' && {
                  backgroundColor: theme.backgroundSelected,
                  borderColor: theme.accentBorder,
                  borderWidth: 1,
                },
              ]}>
              <Text
                style={[
                  styles.segmentLabel,
                  { color: viewMode === 'active' ? theme.text : theme.textMuted },
                ]}>
                {t('coach.tabSession')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setViewMode('history')}
              style={[
                styles.segmentItem,
                viewMode === 'history' && {
                  backgroundColor: theme.backgroundSelected,
                  borderColor: theme.accentBorder,
                  borderWidth: 1,
                },
              ]}>
              <Text
                style={[
                  styles.segmentLabel,
                  { color: viewMode === 'history' ? theme.text : theme.textMuted },
                ]}>
                {t('coach.tabHistory')} ({savedRoutines.length})
              </Text>
            </Pressable>
          </View>
        ) : null}

        {viewMode === 'history' && accessToken ? (
          routinesQuery.isLoading ? (
            <MatchListSkeleton rows={3} />
          ) : savedRoutines.length === 0 ? (
            <AthetiksCard>
              <Text style={[styles.rowPrimary, { color: theme.text }]}>
                {t('coach.noHistoryTitle')}
              </Text>
              <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                {t('coach.noHistoryBody')}
              </Text>
            </AthetiksCard>
          ) : (
            <View
              style={[
                styles.groupedList,
                { backgroundColor: theme.backgroundCard, borderColor: theme.border },
              ]}>
              {savedRoutines.map((plan, index) => {
                const completedCount = plan.exercises.filter((e) => e.is_completed).length;
                return (
                  <View key={plan.id}>
                    {index > 0 ? <HairlineDivider /> : null}
                    <Pressable
                      onPress={() => {
                        setSelectedPlanId(plan.id);
                        setViewMode('active');
                      }}
                      style={styles.historyItem}>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                          {plan.game?.full_name ?? 'Esports'} · {plan.target_role} ·{' '}
                          {plan.available_minutes}m
                        </Text>
                        <Text
                          style={[
                            styles.statusTag,
                            {
                              color:
                                plan.plan_status === 'completed'
                                  ? theme.success
                                  : theme.accentBright,
                            },
                          ]}>
                          {plan.plan_status === 'completed'
                            ? t('coach.completed')
                            : plan.plan_status === 'active'
                              ? t('coach.active')
                              : t('coach.archived')}
                        </Text>
                      </View>
                      <Text style={[styles.rowPrimary, { color: theme.text }]}>
                        {plan.plan_title}
                      </Text>
                      <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                        {completedCount}/{plan.exercises.length} {t('coach.exercises')}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )
        ) : (
          <>
            <AthetiksCard style={styles.builderCard}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                {t('coach.game')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalChips}>
                {(gamesQuery.data?.games ?? []).map((game) => {
                  const active = game.slug === selectedGame;
                  const gameColor = getGameAccentColor(game.slug);
                  return (
                    <Pressable
                      key={game.id}
                      onPress={() => {
                        setSelectedGame(game.slug);
                        if (game.available_roles?.[0]) {
                          setSelectedRole(game.available_roles[0]);
                        }
                      }}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: active ? theme.accent : theme.backgroundElement,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}>
                      <View
                        style={[
                          styles.chipDot,
                          { backgroundColor: active ? theme.accentContrast : gameColor },
                        ]}
                      />
                      <Text
                        style={[
                          styles.filterText,
                          { color: active ? theme.accentContrast : theme.textSecondary },
                        ]}>
                        {game.full_name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Wrapped Role Grid — zero right-edge clipping */}
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                {t('coach.role')}
              </Text>
              <View style={styles.chipGrid}>
                {availableRoles.map((roleName) => {
                  const active = selectedRole === roleName;
                  return (
                    <Pressable
                      key={roleName}
                      onPress={() => setSelectedRole(roleName)}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: active ? theme.accent : theme.backgroundElement,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.filterText,
                          { color: active ? theme.accentContrast : theme.textSecondary },
                        ]}>
                        {roleName}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                {t('coach.duration')}
              </Text>
              <View style={styles.durationRow}>
                {[20, 30, 45, 60].map((minutes) => {
                  const active = availableMinutes === minutes;
                  return (
                    <Pressable
                      key={minutes}
                      onPress={() => setAvailableMinutes(minutes)}
                      style={[
                        styles.durationButton,
                        {
                          backgroundColor: active ? theme.accent : theme.backgroundElement,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.durationText,
                          { color: active ? theme.accentContrast : theme.textSecondary },
                        ]}>
                        {minutes}m
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                {t('coach.focus')}
              </Text>
              <View style={styles.chipGrid}>
                {FOCUS_AREA_KEYS.map((option) => {
                  const active = selectedFocusAreas.includes(option.key);
                  return (
                    <Pressable
                      key={option.key}
                      onPress={() => toggleFocusArea(option.key)}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: active ? theme.accent : theme.backgroundElement,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.filterText,
                          { color: active ? theme.accentContrast : theme.textSecondary },
                        ]}>
                        {t(option.labelKey)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <ActionPill
                label={
                  isGenerating
                    ? t('coach.generating')
                    : accessToken
                      ? t('coach.generate')
                      : t('coach.preview')
                }
                disabled={isGenerating}
                onPress={() => {
                  if (accessToken) {
                    generateMutation.mutate();
                  } else {
                    previewMutation.mutate();
                  }
                }}
              />
            </AthetiksCard>

            {accessToken && activeSavedPlan ? (
              <View style={styles.planStack}>
                <AthetiksCard highlighted>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.metaLabel, { color: theme.accentBright }]}>
                      {activeSavedPlan.generation_source === 'language_model'
                        ? (activeSavedPlan.language_model_identifier ?? 'AI Coach')
                        : 'Adaptive Engine'}
                    </Text>
                    <Text
                      style={[
                        styles.statusTag,
                        {
                          color:
                            activeSavedPlan.plan_status === 'completed'
                              ? theme.success
                              : theme.accentBright,
                        },
                      ]}>
                      {activeSavedPlan.plan_status === 'completed'
                        ? t('coach.completed')
                        : t('coach.active')}
                    </Text>
                  </View>

                  <Text style={[styles.planTitle, { color: theme.text }]}>
                    {activeSavedPlan.plan_title}
                  </Text>
                  <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                    {activeSavedPlan.coach_summary}
                  </Text>

                  {(() => {
                    const total = activeSavedPlan.exercises.length || 1;
                    const done = activeSavedPlan.exercises.filter((e) => e.is_completed).length;
                    const pct = Math.round((done / total) * 100);
                    return (
                      <View style={{ gap: 6, paddingTop: 4 }}>
                        <View style={styles.rowBetween}>
                          <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                            {t('coach.progress')}
                          </Text>
                          <Text style={[styles.durationText, { color: theme.text }]}>
                            {done}/{total}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.progressTrack,
                            { backgroundColor: theme.backgroundElevated },
                          ]}>
                          <View
                            style={[
                              styles.progressFill,
                              { backgroundColor: theme.success, width: `${pct}%` },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })()}

                  <View
                    style={[
                      styles.challengeCallout,
                      {
                        borderColor: theme.accentBorder,
                        backgroundColor: theme.accentSoft,
                      },
                    ]}>
                    <Text style={[styles.metaLabel, { color: theme.accentBright }]}>
                      {t('coach.nextChallenge')} · {activeSavedPlan.recommended_game_or_mode}
                    </Text>
                    <Text style={[styles.rowPrimary, { color: theme.text }]}>
                      {activeSavedPlan.next_challenge_title}
                    </Text>
                    <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                      {activeSavedPlan.next_challenge_description}
                    </Text>
                  </View>
                </AthetiksCard>

                <View
                  style={[
                    styles.groupedList,
                    { backgroundColor: theme.backgroundCard, borderColor: theme.border },
                  ]}>
                  {activeSavedPlan.exercises.map((exercise, index) => {
                    const isTimerTarget = activeTimerExerciseId === exercise.id;
                    const displayedSeconds = isTimerTarget
                      ? timerSecondsLeft
                      : exercise.duration_minutes * 60;

                    return (
                      <View key={exercise.id}>
                        {index > 0 ? <HairlineDivider /> : null}
                        <View style={styles.exerciseRow}>
                          <Pressable
                            onPress={() =>
                              toggleExerciseMutation.mutate({
                                exerciseId: exercise.id,
                                nextState: !exercise.is_completed,
                              })
                            }
                            style={styles.exerciseHeader}>
                            <View
                              style={[
                                styles.checkbox,
                                {
                                  backgroundColor: exercise.is_completed
                                    ? theme.success
                                    : 'transparent',
                                  borderColor: exercise.is_completed
                                    ? theme.success
                                    : theme.textMuted,
                                },
                              ]}>
                              {exercise.is_completed ? (
                                <AppIcon
                                  name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                                  size={12}
                                  color="#0C0E13"
                                />
                              ) : null}
                            </View>
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text
                                style={[
                                  styles.rowPrimary,
                                  {
                                    color: exercise.is_completed ? theme.textMuted : theme.text,
                                    textDecorationLine: exercise.is_completed
                                      ? 'line-through'
                                      : 'none',
                                  },
                                ]}>
                                {exercise.exercise_title}
                              </Text>
                              <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                                {exercise.duration_minutes} min ·{' '}
                                {exercise.recommended_tool_or_mode ?? exercise.exercise_category}
                              </Text>
                            </View>
                          </Pressable>

                          <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                            {exercise.instructions_text}
                          </Text>

                          <View style={styles.timerRow}>
                            <Text style={[styles.timerDigits, { color: theme.accentBright }]}>
                              {formatTimerSeconds(displayedSeconds)}
                            </Text>
                            <View style={styles.timerButtons}>
                              <Pressable
                                onPress={() =>
                                  handleStartOrToggleTimer(exercise.id, exercise.duration_minutes)
                                }
                                style={[
                                  styles.timerBtn,
                                  {
                                    backgroundColor:
                                      isTimerTarget && timerRunning
                                        ? theme.accentSoft
                                        : theme.backgroundElevated,
                                    borderColor:
                                      isTimerTarget && timerRunning
                                        ? theme.accentBorder
                                        : theme.border,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    styles.timerBtnText,
                                    {
                                      color:
                                        isTimerTarget && timerRunning
                                          ? theme.accentBright
                                          : theme.text,
                                    },
                                  ]}>
                                  {isTimerTarget && timerRunning
                                    ? t('coach.pause')
                                    : t('coach.start')}
                                </Text>
                              </Pressable>
                              {isTimerTarget ? (
                                <Pressable
                                  onPress={() =>
                                    handleResetTimer(exercise.id, exercise.duration_minutes)
                                  }
                                  style={styles.resetBtn}>
                                  <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                                    {t('coach.reset')}
                                  </Text>
                                </Pressable>
                              ) : null}
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : !accessToken && previewMutation.data?.routine ? (
              <AthetiksCard highlighted>
                <Text style={[styles.planTitle, { color: theme.text }]}>
                  {previewMutation.data.routine.plan_title}
                </Text>
                <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                  {previewMutation.data.routine.coach_summary}
                </Text>
                {previewMutation.data.routine.exercises.map((exercise, index) => (
                  <View key={exercise.sequence_order}>
                    {index > 0 ? <HairlineDivider /> : null}
                    <View style={styles.timelineRow}>
                      <View style={[styles.stepBadge, { backgroundColor: theme.accentSoft }]}>
                        <Text style={[styles.stepBadgeText, { color: theme.accentBright }]}>
                          0{exercise.sequence_order}
                        </Text>
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={styles.rowBetween}>
                          <Text style={[styles.rowPrimary, { color: theme.text, flex: 1 }]}>
                            {exercise.exercise_title}
                          </Text>
                          <Text style={[styles.durationTag, { color: theme.accentBright }]}>
                            {exercise.duration_minutes}m
                          </Text>
                        </View>
                        <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                          {exercise.instructions_text}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </AthetiksCard>
            ) : (
              /* Structured Timed Timeline Preview so Coach screen never ends in empty void */
              <AthetiksCard>
                <View style={styles.rowBetween}>
                  <Text style={[styles.rowPrimary, { color: theme.text }]}>
                    {t('coach.sampleTitle')}
                  </Text>
                  <Text style={[styles.durationTag, { color: theme.accentBright }]}>
                    {availableMinutes}m
                  </Text>
                </View>
                <Text style={[styles.bodyMuted, { color: theme.textSecondary }]}>
                  {t('coach.sampleSubtitle')}
                </Text>
                <View style={styles.sampleList}>
                  {sampleBlocks.map((block, index) => (
                    <View key={block.step}>
                      {index > 0 ? <HairlineDivider /> : null}
                      <View style={styles.timelineRow}>
                        <View style={[styles.stepBadge, { backgroundColor: theme.backgroundElevated }]}>
                          <Text style={[styles.stepBadgeText, { color: theme.accentBright }]}>
                            {block.step}
                          </Text>
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.rowPrimary, { color: theme.text }]}>
                            {block.title}
                          </Text>
                          <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                            {block.mode}
                          </Text>
                        </View>
                        <Text style={[styles.durationTag, { color: theme.textSecondary }]}>
                          {block.duration}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </AthetiksCard>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, paddingBottom: 110 },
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
  builderCard: { gap: 12 },
  fieldLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  horizontalChips: { gap: Spacing.two, paddingVertical: 2 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipDot: { width: 6, height: 6, borderRadius: 3 },
  filterText: { fontSize: 12, fontWeight: '700' },
  durationRow: { flexDirection: 'row', gap: Spacing.two },
  durationButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  durationText: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  planStack: { gap: Spacing.three },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  metaLabel: { fontSize: 12, fontWeight: '600' },
  statusTag: { fontSize: 12, fontWeight: '800' },
  planTitle: { fontFamily: DisplayFont.bold, fontSize: 19, letterSpacing: -0.4 },
  rowPrimary: { fontSize: 14, fontWeight: '700', letterSpacing: -0.1 },
  bodyMuted: { fontSize: 13, lineHeight: 19 },
  progressTrack: { height: 5, borderRadius: Radius.pill, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: Radius.pill },
  challengeCallout: {
    borderWidth: 1,
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.twoHalf,
    borderRadius: Radius.sm,
    gap: 4,
    marginTop: 4,
  },
  groupedList: {
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
  },
  historyItem: { padding: Spacing.three, gap: 4 },
  exerciseRow: { padding: Spacing.three, gap: 10 },
  exerciseHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.twoHalf },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  timerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  timerDigits: { fontFamily: DisplayFont.bold, fontSize: 18, fontVariant: ['tabular-nums'] },
  timerButtons: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  timerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  timerBtnText: { fontSize: 12, fontWeight: '700' },
  resetBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  sampleList: { gap: 2, paddingTop: 4 },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  stepBadge: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    fontFamily: DisplayFont.bold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  durationTag: {
    fontFamily: DisplayFont.bold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
