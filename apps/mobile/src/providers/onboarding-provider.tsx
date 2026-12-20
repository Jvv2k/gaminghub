import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import type {
  GamingPlatformId,
  LinkedAccountTelemetry,
  SettingPresetRecord,
} from '@/services/api';

const ONBOARDING_STORAGE_KEY = 'gaminghub_onboarding_state_v1';

export interface LocalProfileDraft {
  nickname: string;
  realName: string;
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

export interface OnboardingState {
  completed: boolean;
  welcomeSoundEnabled: boolean;
  favoriteGameSlugs: string[];
  followedOrgIds: string[];
  followedPlayerIds: string[];
  favoriteMatchIds: string[];
  localSetups: SettingPresetRecord[];
  linkedAccounts: LinkedAccountTelemetry[];
  myTeam: LocalTeamRoster;
  profileDraft: LocalProfileDraft;
}

const DEFAULT_STATE: OnboardingState = {
  completed: false,
  welcomeSoundEnabled: true,
  favoriteGameSlugs: ['valorant', 'counter-strike-2'],
  followedOrgIds: [],
  followedPlayerIds: [],
  favoriteMatchIds: [],
  localSetups: [],
  linkedAccounts: [],
  myTeam: {
    teamName: 'Tu Equipo',
    teamTag: 'GHUB',
    gameSlug: 'valorant',
    members: [
      { handle: 'MateoFPS', role: 'Initiator' },
      { handle: 'SantiGG', role: 'Controller' },
    ],
  },
  profileDraft: {
    nickname: '',
    realName: '',
    avatarPresetColor: '#FF5A36',
    bannerPresetColor: '#2B1216',
    avatarUri: null,
    bannerUri: null,
  },
};

interface OnboardingContextValue {
  state: OnboardingState;
  isHydrated: boolean;
  modalVisible: boolean;
  openOnboarding: () => void;
  completeOnboarding: (updates?: Partial<OnboardingState>) => Promise<void>;
  setWelcomeSoundEnabled: (enabled: boolean) => Promise<void>;
  updateFavoriteGames: (slugs: string[]) => Promise<void>;
  toggleFollowedOrg: (orgId: string) => Promise<void>;
  toggleFavoriteMatch: (matchId: string) => Promise<void>;
  addLocalSetup: (setup: SettingPresetRecord) => Promise<void>;
  removeLocalSetup: (setupId: string) => Promise<void>;
  upsertLinkedAccount: (account: LinkedAccountTelemetry) => Promise<void>;
  unlinkGamingAccount: (platform: GamingPlatformId) => Promise<void>;
  updateMyTeam: (team: LocalTeamRoster) => Promise<void>;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

async function readStoredState(): Promise<OnboardingState | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? globalThis.localStorage?.getItem(ONBOARDING_STORAGE_KEY)
        : await SecureStore.getItemAsync(ONBOARDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      profileDraft: {
        ...DEFAULT_STATE.profileDraft,
        ...(parsed.profileDraft ?? {}),
      },
    };
  } catch {
    return null;
  }
}

async function writeStoredState(next: OnboardingState): Promise<void> {
  try {
    const serialized = JSON.stringify(next);
    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(ONBOARDING_STORAGE_KEY, serialized);
    } else {
      await SecureStore.setItemAsync(ONBOARDING_STORAGE_KEY, serialized);
    }
  } catch {
    // Non-fatal persistence error
  }
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OnboardingState>(DEFAULT_STATE);
  const [isHydrated, setIsHydrated] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    let mounted = true;
    readStoredState().then((stored) => {
      if (!mounted) return;
      if (stored) {
        setState(stored);
        setModalVisible(!stored.completed);
      } else {
        setModalVisible(true);
      }
      setIsHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  async function persist(next: OnboardingState) {
    setState(next);
    await writeStoredState(next);
  }

  async function completeOnboarding(updates?: Partial<OnboardingState>) {
    const next: OnboardingState = {
      ...state,
      ...(updates ?? {}),
      profileDraft: {
        ...state.profileDraft,
        ...(updates?.profileDraft ?? {}),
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
    await persist({ ...state, linkedAccounts: [account, ...filtered] });
  }

  async function unlinkGamingAccount(platform: GamingPlatformId) {
    await persist({
      ...state,
      linkedAccounts: (state.linkedAccounts ?? []).filter((a) => a.platform !== platform),
    });
  }

  async function updateMyTeam(team: LocalTeamRoster) {
    await persist({ ...state, myTeam: team });
  }

  function openOnboarding() {
    setModalVisible(true);
  }

  const value = useMemo<OnboardingContextValue>(
    () => ({
      state,
      isHydrated,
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
      updateMyTeam,
    }),
    [state, isHydrated, modalVisible],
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
