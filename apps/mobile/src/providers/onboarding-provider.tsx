import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/providers/auth-provider';
import {
  gamingHubApi,
  type GamingPlatformId,
  type LinkedAccountTelemetry,
  type SettingPresetRecord,
} from '@/services/api';
import { chunkedSecureStorage } from '@/services/chunked-secure-storage';

const ONBOARDING_STORAGE_KEY = 'gaminghub_onboarding_state_v1';

export type ProfileStatusBadge =
  | 'developer'
  | 'pro_player'
  | 'partner'
  | 'streamer'
  | 'pro_member'
  | 'competitive';

export interface LocalProfileSocials {
  x: string;
  instagram: string;
  discord: string;
  twitch: string;
  youtube: string;
}

export interface AutoTopGameEntry {
  slug: string;
  name: string;
  platform: GamingPlatformId;
  activityLabel: string;
}

export interface LocalProfilePeripherals {
  mouse: string;
  keyboard: string;
}

export interface LocalProfileDraft {
  nickname: string;
  realName: string;
  countryCode: string;
  primaryGameSlug: string;
  profileBadge: ProfileStatusBadge;
  secondaryBadge: ProfileStatusBadge | null;
  bio: string;
  socials: LocalProfileSocials;
  peripherals?: LocalProfilePeripherals;
  avatarPresetColor: string;
  bannerPresetColor: string;
  avatarUri: string | null;
  bannerUri: string | null;
}

export interface LocalTeamRoster {
  teamName: string;
  teamTag: string;
  gameSlug: string;
  members: Array<{ handle: string; role: string }>;
}

export interface CoachHistoryItem {
  id: string;
  title: string;
  gameName: string;
  minutes: number;
  completedAt: string;
}

export interface CoachProgressState {
  streakDays: number;
  weeklyMinutesCompleted: number;
  weeklyGoalMinutes: number;
  dailyChatCount: number;
  dailyChatDate: string;
  currentRank: string;
  targetRank: string;
  history: CoachHistoryItem[];
}

export interface NotificationWidgetPrefs {
  preMatch15m: boolean;
  matchStartAndMaps: boolean;
  battleRoyaleUpdates: boolean;
  finalResults: boolean;
  antiSpoilerMode: boolean;
  widgetFormat: 'head_to_head' | 'battle_royale';
  widgetSize: '2x2' | '4x2';
}

export interface OnboardingState {
  completed: boolean;
  welcomeSoundEnabled: boolean;
  notificationPrefs: NotificationWidgetPrefs;
  favoriteGameSlugs: string[];
  followedOrgIds: string[];
  followedPlayerIds: string[];
  favoriteMatchIds: string[];
  blockedUsers: string[];
  reportedItemIds: string[];
  localSetups: SettingPresetRecord[];
  linkedAccounts: LinkedAccountTelemetry[];
  accountVisibility: Record<string, boolean>;
  topPlayedGames: AutoTopGameEntry[];
  myTeam: LocalTeamRoster;
  coachProgress: CoachProgressState;
  profileDraft: LocalProfileDraft;
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

const PLATFORM_TOP_GAMES: Record<GamingPlatformId, Array<{ slug: string; name: string }>> = {
  riot: [
    { slug: 'valorant', name: 'Valorant' },
    { slug: 'league-of-legends', name: 'League of Legends' },
  ],
  steam: [
    { slug: 'counter-strike-2', name: 'Counter-Strike 2' },
    { slug: 'dota-2', name: 'Dota 2' },
  ],
  epic: [
    { slug: 'fortnite', name: 'Fortnite' },
    { slug: 'rocket-league', name: 'Rocket League' },
  ],
  battlenet: [
    { slug: 'overwatch-2', name: 'Overwatch 2' },
    { slug: 'call-of-duty', name: 'Call of Duty' },
  ],
  xbox: [
    { slug: 'halo-infinite', name: 'Halo Infinite' },
    { slug: 'gears-of-war-e-day', name: 'Gears of War: E-Day' },
  ],
  playstation: [
    { slug: 'rainbow-six-siege', name: 'Rainbow Six Siege' },
    { slug: 'ea-sports-fc', name: 'EA Sports FC' },
  ],
  discord: [],
};

export function analyzeTopPlayedGames(accounts: LinkedAccountTelemetry[]): AutoTopGameEntry[] {
  const seen = new Set<string>();
  const results: AutoTopGameEntry[] = [];

  for (const acc of accounts) {
    const candidates = PLATFORM_TOP_GAMES[acc.platform] ?? [];
    for (const candidate of candidates) {
      if (seen.has(candidate.slug)) continue;
      seen.add(candidate.slug);
      results.push({
        slug: candidate.slug,
        name: candidate.name,
        platform: acc.platform,
        activityLabel: `${acc.rank_label || 'Competitivo'} · ${acc.handle}`,
      });
      if (results.length >= 3) return results;
    }
  }

  return results;
}

const DEFAULT_STATE: OnboardingState = {
  completed: false,
  welcomeSoundEnabled: true,
  notificationPrefs: {
    preMatch15m: true,
    matchStartAndMaps: true,
    battleRoyaleUpdates: true,
    finalResults: true,
    antiSpoilerMode: false,
    widgetFormat: 'head_to_head',
    widgetSize: '4x2',
  },
  favoriteGameSlugs: ['valorant', 'counter-strike-2', 'fortnite'],
  followedOrgIds: [],
  followedPlayerIds: [],
  favoriteMatchIds: [],
  blockedUsers: [],
  reportedItemIds: [],
  localSetups: [],
  linkedAccounts: [],
  accountVisibility: {},
  topPlayedGames: [],
  myTeam: {
    teamName: '',
    teamTag: '',
    gameSlug: 'valorant',
    members: [],
  },
  coachProgress: {
    streakDays: 0,
    weeklyMinutesCompleted: 0,
    weeklyGoalMinutes: 180,
    dailyChatCount: 0,
    dailyChatDate: TODAY_ISO,
    currentRank: 'Competitivo',
    targetRank: 'Immortal',
    history: [],
  },
  profileDraft: {
    nickname: '',
    realName: '',
    countryCode: 'MX',
    primaryGameSlug: 'valorant',
    profileBadge: 'competitive',
    secondaryBadge: null,
    bio: '',
    socials: {
      x: '',
      instagram: '',
      discord: '',
      twitch: '',
      youtube: '',
    },
    peripherals: {
      mouse: '',
      keyboard: '',
    },
    avatarPresetColor: '#FF5A36',
    bannerPresetColor: '#2B1216',
    avatarUri: null,
    bannerUri: null,
  },
};

interface OnboardingContextValue {
  state: OnboardingState;
  isHydrated: boolean;
  isDeveloper: boolean;
  modalVisible: boolean;
  openOnboarding: () => void;
  completeOnboarding: (
    updates?: Partial<Omit<OnboardingState, 'profileDraft'>> & {
      profileDraft?: Partial<LocalProfileDraft>;
    },
  ) => Promise<void>;
  setWelcomeSoundEnabled: (enabled: boolean) => Promise<void>;
  updateFavoriteGames: (slugs: string[]) => Promise<void>;
  toggleFollowedOrg: (orgId: string) => Promise<void>;
  toggleFavoriteMatch: (matchId: string) => Promise<void>;
  addLocalSetup: (setup: SettingPresetRecord) => Promise<void>;
  removeLocalSetup: (setupId: string) => Promise<void>;
  upsertLinkedAccount: (account: LinkedAccountTelemetry) => Promise<void>;
  unlinkGamingAccount: (platform: GamingPlatformId) => Promise<void>;
  toggleAccountVisibility: (key: string) => Promise<void>;
  updateMyTeam: (team: LocalTeamRoster) => Promise<void>;
  recordCoachMinutes: (minutes: number, sessionTitle?: string, gameName?: string) => Promise<void>;
  incrementDailyCoachChat: () => Promise<void>;
  updateCoachSettings: (updates: Partial<CoachProgressState>) => Promise<void>;
  updateProfileDraft: (updates: Partial<LocalProfileDraft>) => Promise<void>;
  updateNotificationPrefs: (updates: Partial<NotificationWidgetPrefs>) => Promise<void>;
  blockUser: (handle: string) => Promise<void>;
  unblockUser: (handle: string) => Promise<void>;
  markItemReported: (itemId: string) => Promise<void>;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

async function readStoredState(): Promise<OnboardingState | null> {
  try {
    const raw = await chunkedSecureStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingState>;
    const mergedLinked = parsed.linkedAccounts ?? [];
    return {
      ...DEFAULT_STATE,
      ...parsed,
      linkedAccounts: mergedLinked,
      accountVisibility: parsed.accountVisibility ?? {},
      topPlayedGames:
        parsed.topPlayedGames && parsed.topPlayedGames.length > 0
          ? parsed.topPlayedGames
          : analyzeTopPlayedGames(mergedLinked),
      profileDraft: {
        ...DEFAULT_STATE.profileDraft,
        ...(parsed.profileDraft ?? {}),
        socials: {
          ...DEFAULT_STATE.profileDraft.socials,
          ...(parsed.profileDraft?.socials ?? {}),
        },
      },
      notificationPrefs: {
        ...DEFAULT_STATE.notificationPrefs,
        ...(parsed.notificationPrefs ?? {}),
      },
    };
  } catch {
    return null;
  }
}

async function writeStoredState(next: OnboardingState): Promise<void> {
  try {
    await chunkedSecureStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal persistence error
  }
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { user, accessToken, isLoading: authLoading } = useAuth();
  const [state, setState] = useState<OnboardingState>(DEFAULT_STATE);
  const [isHydrated, setIsHydrated] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    let mounted = true;
    readStoredState().then((stored) => {
      if (!mounted) return;
      if (stored) {
        setState(stored);
        setModalVisible(!stored.completed && !user);
      } else {
        setModalVisible(!user);
      }
      setIsHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Keep persisted Supabase users logged in seamlessly across restarts & hydrate full cloud state from DB
  useEffect(() => {
    if (authLoading || !isHydrated) return;
    if (!user || !accessToken) return;

    gamingHubApi
      .getMyProfile(accessToken)
      .then(({ profile }) => {
        if (!profile) return;
        const cloud =
          profile.app_state && typeof profile.app_state === 'object'
            ? (profile.app_state as Partial<OnboardingState>)
            : null;
        const hasCloudState = Boolean(cloud && Object.keys(cloud).length > 0);

        const hasCloudCompleted = Boolean(cloud && cloud.completed === true);

        setState((prev) => {
          const base = hasCloudState ? { ...DEFAULT_STATE, ...prev, ...cloud } : prev;
          const mergedLinked = base.linkedAccounts ?? [];
          const cloudDraft = cloud?.profileDraft;
          const next: OnboardingState = {
            ...base,
            completed: hasCloudCompleted || prev.completed,
            linkedAccounts: mergedLinked,
            accountVisibility: base.accountVisibility ?? {},
            topPlayedGames:
              base.topPlayedGames && base.topPlayedGames.length > 0
                ? base.topPlayedGames
                : analyzeTopPlayedGames(mergedLinked),
            profileDraft: {
              ...DEFAULT_STATE.profileDraft,
              ...prev.profileDraft,
              ...(cloudDraft ?? {}),
              nickname:
                cloudDraft?.nickname ||
                prev.profileDraft.nickname ||
                profile.username ||
                user.email?.split('@')[0] ||
                'Player',
              realName:
                cloudDraft?.realName ||
                prev.profileDraft.realName ||
                profile.display_name ||
                '',
              bio: cloudDraft?.bio ?? profile.biography_text ?? prev.profileDraft.bio,
              avatarUri:
                profile.avatar_image_address ||
                cloudDraft?.avatarUri ||
                prev.profileDraft.avatarUri,
              bannerUri:
                profile.cover_banner_image_address ||
                cloudDraft?.bannerUri ||
                prev.profileDraft.bannerUri,
              socials: {
                ...DEFAULT_STATE.profileDraft.socials,
                ...prev.profileDraft.socials,
                ...(cloudDraft?.socials ?? {}),
              },
              peripherals: {
                ...DEFAULT_STATE.profileDraft.peripherals!,
                ...(prev.profileDraft.peripherals ?? {}),
                ...(cloudDraft?.peripherals ?? {}),
              },
            },
            notificationPrefs: {
              ...DEFAULT_STATE.notificationPrefs,
              ...prev.notificationPrefs,
              ...(cloud?.notificationPrefs ?? {}),
            },
          };
          if (hasCloudCompleted || prev.completed) {
            setModalVisible(false);
          }
          writeStoredState(next).catch(() => {});
          return next;
        });
      })
      .catch(() => {});
  }, [user?.id, accessToken, authLoading, isHydrated]);

  async function persist(next: OnboardingState) {
    setState(next);
    await writeStoredState(next);

    // Sync full user state to Supabase cloud DB so reinstalling or switching phones restores everything!
    if (accessToken && user) {
      const safeAppState = {
        completed: next.completed,
        favoriteGameSlugs: next.favoriteGameSlugs,
        followedOrgIds: next.followedOrgIds,
        followedPlayerIds: next.followedPlayerIds,
        favoriteMatchIds: next.favoriteMatchIds,
        linkedAccounts: next.linkedAccounts,
        accountVisibility: next.accountVisibility,
        topPlayedGames: next.topPlayedGames,
        myTeam: next.myTeam,
        coachProgress: next.coachProgress,
        notificationPrefs: next.notificationPrefs,
        localSetups: (next.localSetups ?? []).slice(0, 20),
        profileDraft: next.profileDraft,
      };
      gamingHubApi
        .updateMyProfile(accessToken, {
          ...(next.profileDraft.realName && next.profileDraft.realName.trim().length >= 2
            ? { display_name: next.profileDraft.realName.trim().slice(0, 50) }
            : {}),
          biography_text: next.profileDraft.bio?.trim().slice(0, 240) || null,
          app_state: safeAppState,
        })
        .catch(() => {});
    }
  }

  async function completeOnboarding(
    updates?: Partial<Omit<OnboardingState, 'profileDraft'>> & {
      profileDraft?: Partial<LocalProfileDraft>;
    },
  ) {
    const nextLinked = updates?.linkedAccounts ?? state.linkedAccounts;
    const next: OnboardingState = {
      ...state,
      ...(updates ?? {}),
      linkedAccounts: nextLinked,
      topPlayedGames: analyzeTopPlayedGames(nextLinked),
      profileDraft: {
        ...state.profileDraft,
        ...(updates?.profileDraft ?? {}),
        socials: {
          ...state.profileDraft.socials,
          ...(updates?.profileDraft?.socials ?? {}),
        },
      },
      completed: true,
    };
    setModalVisible(false);
    await persist(next);
  }

  async function setWelcomeSoundEnabled(enabled: boolean) {
    await persist({ ...state, welcomeSoundEnabled: enabled });
  }

  async function updateFavoriteGames(slugs: string[]) {
    await persist({ ...state, favoriteGameSlugs: slugs });
  }

  async function toggleFollowedOrg(orgId: string) {
    const exists = state.followedOrgIds.includes(orgId);
    const nextIds = exists
      ? state.followedOrgIds.filter((id) => id !== orgId)
      : [...state.followedOrgIds, orgId];
    await persist({ ...state, followedOrgIds: nextIds });
  }

  async function toggleFavoriteMatch(matchId: string) {
    const exists = state.favoriteMatchIds.includes(matchId);
    const nextIds = exists
      ? state.favoriteMatchIds.filter((id) => id !== matchId)
      : [...state.favoriteMatchIds, matchId];
    await persist({ ...state, favoriteMatchIds: nextIds });
  }

  async function addLocalSetup(setup: SettingPresetRecord) {
    await persist({ ...state, localSetups: [setup, ...(state.localSetups ?? [])] });
  }

  async function removeLocalSetup(setupId: string) {
    await persist({
      ...state,
      localSetups: (state.localSetups ?? []).filter((s) => s.id !== setupId),
    });
  }

  async function upsertLinkedAccount(account: LinkedAccountTelemetry) {
    const filtered = (state.linkedAccounts ?? []).filter(
      (a) => a.platform !== account.platform,
    );
    const nextAccounts = [account, ...filtered];
    const nextTop = analyzeTopPlayedGames(nextAccounts);
    const nextVisibility = {
      ...(state.accountVisibility ?? {}),
      [account.platform]: state.accountVisibility?.[account.platform] ?? true,
    };
    await persist({
      ...state,
      linkedAccounts: nextAccounts,
      topPlayedGames: nextTop,
      accountVisibility: nextVisibility,
    });
  }

  async function unlinkGamingAccount(platform: GamingPlatformId) {
    const nextAccounts = (state.linkedAccounts ?? []).filter((a) => a.platform !== platform);
    await persist({
      ...state,
      linkedAccounts: nextAccounts,
      topPlayedGames: analyzeTopPlayedGames(nextAccounts),
    });
  }

  async function toggleAccountVisibility(key: string) {
    const prev = state.accountVisibility ?? {};
    const current = prev[key] !== false;
    await persist({
      ...state,
      accountVisibility: { ...prev, [key]: !current },
    });
  }

  async function updateMyTeam(team: LocalTeamRoster) {
    await persist({ ...state, myTeam: team });
  }

  async function recordCoachMinutes(minutes: number, sessionTitle?: string, gameName?: string) {
    const prev = state.coachProgress ?? DEFAULT_STATE.coachProgress;
    const nextHistory =
      sessionTitle && gameName
        ? [
            {
              id: `hist-${Date.now()}`,
              title: sessionTitle,
              gameName,
              minutes,
              completedAt: new Date().toISOString(),
            },
            ...(prev.history ?? []),
          ].slice(0, 20)
        : prev.history ?? [];

    await persist({
      ...state,
      coachProgress: {
        ...prev,
        streakDays: Math.max(1, prev.streakDays),
        weeklyMinutesCompleted: prev.weeklyMinutesCompleted + minutes,
        history: nextHistory,
      },
    });
  }

  async function incrementDailyCoachChat() {
    const prev = state.coachProgress ?? DEFAULT_STATE.coachProgress;
    const today = new Date().toISOString().slice(0, 10);
    const sameDay = prev.dailyChatDate === today;
    await persist({
      ...state,
      coachProgress: {
        ...prev,
        dailyChatDate: today,
        dailyChatCount: sameDay ? prev.dailyChatCount + 1 : 1,
      },
    });
  }

  async function updateCoachSettings(updates: Partial<CoachProgressState>) {
    const prev = state.coachProgress ?? DEFAULT_STATE.coachProgress;
    await persist({
      ...state,
      coachProgress: { ...prev, ...updates },
    });
  }

  async function updateProfileDraft(updates: Partial<LocalProfileDraft>) {
    const safePrimary =
      !isDeveloper && updates.profileBadge === 'developer'
        ? 'competitive'
        : updates.profileBadge;
    const safeSecondary =
      !isDeveloper && updates.secondaryBadge === 'developer'
        ? null
        : updates.secondaryBadge;
    await persist({
      ...state,
      profileDraft: {
        ...state.profileDraft,
        ...updates,
        ...(safePrimary !== undefined ? { profileBadge: safePrimary } : {}),
        ...(safeSecondary !== undefined ? { secondaryBadge: safeSecondary } : {}),
        socials: {
          ...state.profileDraft.socials,
          ...(updates.socials ?? {}),
        },
      },
    });
  }

  async function updateNotificationPrefs(updates: Partial<NotificationWidgetPrefs>) {
    const prev = state.notificationPrefs ?? DEFAULT_STATE.notificationPrefs;
    await persist({
      ...state,
      notificationPrefs: { ...prev, ...updates },
    });
  }

  async function blockUser(handle: string) {
    const clean = handle.trim().toLowerCase();
    if (!clean) return;
    const prev = state.blockedUsers ?? [];
    if (prev.includes(clean)) return;
    await persist({ ...state, blockedUsers: [...prev, clean] });
  }

  async function unblockUser(handle: string) {
    const clean = handle.trim().toLowerCase();
    const prev = state.blockedUsers ?? [];
    await persist({ ...state, blockedUsers: prev.filter((u) => u !== clean) });
  }

  async function markItemReported(itemId: string) {
    const prev = state.reportedItemIds ?? [];
    if (prev.includes(itemId)) return;
    await persist({ ...state, reportedItemIds: [...prev, itemId] });
  }

  function openOnboarding() {
    setModalVisible(true);
  }

  const isDeveloper =
    user?.id === '90479cdf-c6fe-41ec-b88a-e6b046fe1258' ||
    user?.email?.toLowerCase() === 'ijxmxsr@gmail.com';

  const value = useMemo<OnboardingContextValue>(
    () => ({
      state,
      isHydrated,
      isDeveloper,
      modalVisible,
      openOnboarding,
      completeOnboarding,
      setWelcomeSoundEnabled,
      updateFavoriteGames,
      toggleFollowedOrg,
      toggleFavoriteMatch,
      addLocalSetup,
      removeLocalSetup,
      upsertLinkedAccount,
      unlinkGamingAccount,
      toggleAccountVisibility,
      updateMyTeam,
      recordCoachMinutes,
      incrementDailyCoachChat,
      updateCoachSettings,
      updateProfileDraft,
      updateNotificationPrefs,
      blockUser,
      unblockUser,
      markItemReported,
    }),
    [state, isHydrated, isDeveloper, modalVisible],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used inside OnboardingProvider');
  }
  return ctx;
}
