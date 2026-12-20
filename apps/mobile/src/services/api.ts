import type {
  CreateCompetitiveSettingPresetInput,
  CreateScrimmageMatchInput,
  FollowEntityType,
  GenerateRoutineRequest,
  MembershipBillingProvider,
  MembershipStatus,
  MembershipTier,
  ProfileMediaFormat,
  RegisterEsportsOrganizationInput,
  TrainingRoutinePlanResponse,
  UpdateUserProfileInput,
  UpsertUserFollowInput,
  WidgetMatchSnapshot,
} from '@gaminghub/shared';
import { Platform } from 'react-native';

const DEFAULT_API_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL;

export function resolveApiMediaUrl(pathOrUrl?: string | null): string | null {
  if (!pathOrUrl || !pathOrUrl.trim()) return null;
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  if (pathOrUrl.startsWith('/')) {
    return `${API_BASE_URL}${pathOrUrl}`;
  }
  return pathOrUrl;
}

export interface GameSummary {
  id: string;
  slug: string;
  full_name: string;
  genre: string;
  publisher_name: string;
  supports_crosshair_codes: boolean;
  supports_controller_input: boolean;
  supports_camera_settings: boolean;
  available_roles: string[];
  available_maps: string[];
  is_featured?: boolean;
  popularity_rank?: number;
}

export interface UserProfileRecord {
  id: string;
  username: string;
  display_name: string;
  biography_text: string | null;
  avatar_image_address: string | null;
  avatar_media_format: ProfileMediaFormat;
  cover_banner_image_address: string | null;
  cover_banner_media_format: ProfileMediaFormat;
  preferred_timezone: string;
  primary_game_id: string | null;
  preferred_role: string | null;
  weekly_practice_minutes_goal: number;
  membership_tier: MembershipTier;
  membership_status: MembershipStatus;
  membership_billing_provider: MembershipBillingProvider | null;
  membership_expires_at: string | null;
}

export interface ProfilePayloadResponse {
  profile: UserProfileRecord;
  entitlements: {
    has_active_pro_membership: boolean;
    can_use_animated_profile_media: boolean;
  };
}

export interface EsportsMatchSummary {
  id: string;
  best_of_maps_count: number;
  match_status: 'scheduled' | 'live' | 'completed' | 'postponed' | 'cancelled';
  home_roster_score: number;
  away_roster_score: number;
  scheduled_start_timestamp: string;
  stream_web_address: string | null;
  game: { id: string; slug: string; full_name: string } | null;
  tournament: { id: string; tournament_name: string; tier_level: string | null } | null;
  home_roster: {
    id: string;
    roster_name: string;
    organization: {
      id: string;
      full_name: string;
      short_tag: string;
      logo_image_address?: string | null;
    } | null;
  } | null;
  away_roster: {
    id: string;
    roster_name: string;
    organization: {
      id: string;
      full_name: string;
      short_tag: string;
      logo_image_address?: string | null;
    } | null;
  } | null;
}

export type MatchDayFilter = 'yesterday' | 'today' | 'tomorrow';

export interface WatchLink {
  platform: 'Twitch' | 'YouTube' | 'Official';
  label: string;
  url: string;
}

export interface RosterLineupPlayer {
  handle: string;
  real_name: string;
  role: string;
  country_code: string;
  photo_image_address: string | null;
  mains: string[];
  season_rating: number;
}

export interface TeamRecentMatch {
  opponent_tag: string;
  score: string;
  outcome: 'W' | 'L';
  event: string;
}

export interface MapSeriesScore {
  map_number: number;
  map_name: string;
  home_score: number;
  away_score: number;
  status: 'completed' | 'live' | 'upcoming';
  picked_by: string;
}

export interface ScoreboardPlayerRow {
  handle: string;
  role: string;
  played_pick: string;
  photo_image_address: string | null;
  col1: string;
  col2: string;
  col3: string;
  rating: number;
}

export interface MatchDetailPayload {
  id: string;
  match_status: 'scheduled' | 'live' | 'completed' | 'postponed' | 'cancelled';
  best_of_maps_count: number;
  home_roster_score: number;
  away_roster_score: number;
  scheduled_start_timestamp: string;
  game: { id: string; slug: string; full_name: string };
  tournament: { id: string; tournament_name: string; tier_level: string | null };
  home_team: { id: string; full_name: string; short_tag: string; logo_image_address: string | null };
  away_team: { id: string; full_name: string; short_tag: string; logo_image_address: string | null };
  where_to_watch: WatchLink[];
  community_prediction: { home_pct: number; away_pct: number; total_votes: number };
  head_to_head: {
    home_wins: number;
    away_wins: number;
    last_meetings: Array<{ date: string; score: string; winner_tag: string; event: string }>;
  };
  recent_form: {
    home: Array<'W' | 'L'>;
    away: Array<'W' | 'L'>;
    home_matches: TeamRecentMatch[];
    away_matches: TeamRecentMatch[];
  };
  team_stats: {
    home: { win_rate_pct: number; best_map: string; world_rank: number; avg_diff: string };
    away: { win_rate_pct: number; best_map: string; world_rank: number; avg_diff: string };
  };
  lineups: {
    home: RosterLineupPlayer[];
    away: RosterLineupPlayer[];
  };
  live_or_final_stats: null | {
    maps: MapSeriesScore[];
    stat_columns: [string, string, string];
    scoreboard: {
      home: ScoreboardPlayerRow[];
      away: ScoreboardPlayerRow[];
    };
    mvp: null | {
      handle: string;
      team_tag: string;
      photo_image_address: string | null;
      rating: number;
      summary: string;
    };
  };
}

export interface TournamentStandingRow {
  rank: number;
  org_name: string;
  short_tag: string;
  logo_image_address: string | null;
  played: number;
  wins: number;
  losses: number;
  map_diff: string;
  points: number;
  zone: 'playoffs' | 'playin' | 'eliminated';
  form: Array<'W' | 'L'>;
}

export interface TournamentLeaderRow {
  rank: number;
  handle: string;
  team_tag: string;
  role: string;
  photo_image_address: string | null;
  rating: number;
  primary_stat_label: string;
  primary_stat_value: string;
  kda: string;
}

export interface TournamentDetailPayload {
  id: string;
  tournament_name: string;
  tier_level: string;
  prize_pool_usd: number;
  region: string;
  season_label: string;
  game: { id: string; slug: string; full_name: string };
  standings: TournamentStandingRow[];
  top_players: TournamentLeaderRow[];
}

export interface EsportsOrganizationRecord {
  id: string;
  full_name: string;
  short_tag: string;
  region_name: string | null;
  country_code: string | null;
  logo_image_address?: string | null;
  verification_status?: 'verified' | 'community_registered' | 'pending_review';
  official_web_address?: string | null;
  rosters?: Array<{
    id: string;
    roster_name: string;
    world_ranking_position: number | null;
    game: { id: string; slug: string; full_name: string } | null;
  }>;
}

export interface EsportsPlayerRecord {
  id: string;
  in_game_handle: string;
  full_legal_name: string | null;
  nationality_country_code: string | null;
  primary_role: string | null;
  photo_image_address?: string | null;
  current_roster: {
    id: string;
    roster_name: string;
    game: { id: string; slug: string; full_name: string } | null;
    organization: {
      id: string;
      full_name: string;
      short_tag: string;
      logo_image_address?: string | null;
    } | null;
  } | null;
}

export interface UserFollowRecord {
  id: string;
  target_entity_type: FollowEntityType;
  target_entity_id: string;
  notify_before_match_minutes: number;
  notify_on_match_start: boolean;
  notify_on_match_result: boolean;
  show_in_home_widget: boolean;
}

export interface PresetQuotaRecord {
  used: number;
  limit: number;
  is_pro: boolean;
  unlimited: boolean;
}

export interface SettingPresetRecord {
  id: string;
  preset_title: string;
  preset_description: string | null;
  visibility_scope: 'private' | 'team' | 'public';
  is_active_for_game: boolean;
  is_pro_verified?: boolean;
  source_kind?: 'pro' | 'community';
  input_device_type: 'mouse_and_keyboard' | 'controller' | 'hybrid';
  mouse_dots_per_inch: number | null;
  in_game_sensitivity: number | null;
  scoped_sensitivity_multiplier?: number | null;
  effective_dots_per_inch: number | null;
  polling_rate_hertz?: number | null;
  resolution_width_pixels?: number | null;
  resolution_height_pixels?: number | null;
  aspect_ratio_label?: string | null;
  display_refresh_rate_hertz?: number | null;
  frames_per_second_limit?: number | null;
  field_of_view_degrees?: number | null;
  crosshair_share_code: string | null;
  controller_settings_configuration: Record<string, unknown>;
  camera_and_game_specific_configuration: Record<string, unknown>;
  video_settings_configuration?: Record<string, unknown>;
  peripherals_configuration: Record<string, unknown>;
  author_display_name?: string | null;
  author_rank?: string | null;
  author_country_code?: string | null;
  likes_count?: number;
  clones_count?: number;
  game: { id: string; slug: string; full_name: string } | null;
  esports_player: {
    id: string;
    in_game_handle: string;
    full_legal_name?: string | null;
    nationality_country_code?: string | null;
    primary_role: string | null;
    photo_image_address?: string | null;
    banner_image_address?: string | null;
    banner_accent_color?: string | null;
    is_verified_pro?: boolean;
    current_roster?: {
      organization?: {
        id: string;
        full_name: string;
        short_tag: string;
        logo_image_address?: string | null;
      } | null;
    } | null;
  } | null;
}

export interface ScrimmageMatchRecord {
  id: string;
  game_id: string;
  match_category: string;
  opponent_team_name: string | null;
  map_name: string;
  rounds_won_count: number;
  rounds_lost_count: number;
  match_outcome: 'victory' | 'defeat' | 'draw';
  duration_minutes: number | null;
  played_at: string;
  tactical_notes: string | null;
  game: { id: string; slug: string; full_name: string } | null;
  player_performances: Array<{
    id: string;
    player_display_name: string;
    played_role: string;
    selected_character_name: string | null;
    eliminations_count: number;
    deaths_count: number;
    assists_count: number;
    average_damage_per_round: number | null;
    headshot_percentage: number | null;
    self_rating_score: number | null;
  }>;
}

export interface ScrimmageStatsSummary {
  total_matches_count: number;
  victories_count: number;
  defeats_count: number;
  draws_count: number;
  win_rate_percentage: number;
  average_kill_death_assist_ratio: number;
  average_damage_per_round: number | null;
  average_headshot_percentage: number | null;
  by_map: Array<{
    map_name: string;
    matches_count: number;
    victories_count: number;
    win_rate_percentage: number;
  }>;
  by_role: Array<{
    played_role: string;
    matches_count: number;
    win_rate_percentage: number;
    kill_death_assist_ratio: number;
  }>;
}

export interface SavedRoutineExerciseRecord {
  id: string;
  routine_plan_id: string;
  sequence_order: number;
  exercise_title: string;
  exercise_category: string;
  instructions_text: string;
  duration_minutes: number;
  target_benchmark_text: string | null;
  recommended_tool_or_mode: string | null;
  is_completed: boolean;
  completed_at: string | null;
}

export interface SavedRoutinePlanRecord {
  id: string;
  game_id: string;
  target_role: string;
  available_minutes: number;
  focus_areas: string[];
  plan_title: string;
  coach_summary: string;
  next_challenge_title: string;
  next_challenge_description: string;
  recommended_game_or_mode: string;
  generation_source: 'language_model' | 'deterministic_fallback';
  language_model_identifier: string | null;
  input_performance_snapshot: {
    recent_matches_count?: number;
    win_rate_percentage?: number | null;
    weakest_map_name?: string | null;
  };
  plan_status: 'active' | 'completed' | 'archived';
  generated_at: string;
  completed_at: string | null;
  game: { id: string; slug: string; full_name: string } | null;
  exercises: SavedRoutineExerciseRecord[];
}

export interface CoachingTelemetryLogRecord {
  id: string;
  routine_plan_id: string | null;
  provider_name: string;
  execution_outcome: string;
  latency_milliseconds: number | null;
  error_message: string | null;
  created_at: string;
}

async function apiRequest<T>(
  path: string,
  options?: { method?: string; body?: unknown; accessToken?: string | null },
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options?.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!response.ok) {
    let parsedMessage = `API ${response.status}`;
    try {
      const json = JSON.parse(text) as { error?: string };
      if (json.error) parsedMessage = json.error;
    } catch {
      if (text) parsedMessage = text;
    }
    throw new Error(parsedMessage);
  }

  return JSON.parse(text) as T;
}

export const gamingHubApi = {
  getGames: () => apiRequest<{ games: GameSummary[] }>('/api/v1/games'),
  getMatches: (options?: {
    gameId?: string;
    gameSlug?: string;
    day?: MatchDayFilter;
    followingOnly?: boolean;
    accessToken?: string | null;
  }) => {
    const params = new URLSearchParams();
    if (options?.gameId) params.set('game_id', options.gameId);
    if (options?.gameSlug) params.set('game_slug', options.gameSlug);
    if (options?.day) params.set('day', options.day);
    if (options?.followingOnly) params.set('following_only', 'true');
    const qs = params.toString();
    return apiRequest<{ matches: EsportsMatchSummary[] }>(
      qs ? `/api/v1/esports/matches?${qs}` : '/api/v1/esports/matches',
      { accessToken: options?.accessToken },
    );
  },
  getMatchDetail: (matchId: string) =>
    apiRequest<{ detail: MatchDetailPayload }>(`/api/v1/esports/matches/${encodeURIComponent(matchId)}/detail`),
  getTournamentDetail: (
    tournamentId: string,
    params?: { gameSlug?: string; name?: string },
  ) => {
    const qs = new URLSearchParams();
    if (params?.gameSlug) qs.set('game_slug', params.gameSlug);
    if (params?.name) qs.set('name', params.name);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ tournament: TournamentDetailPayload; matches: EsportsMatchSummary[] }>(
      `/api/v1/esports/tournaments/${encodeURIComponent(tournamentId)}/detail${suffix}`,
    );
  },
  getOrganizations: (search?: string) => {
    const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return apiRequest<{ organizations: EsportsOrganizationRecord[] }>(
      `/api/v1/esports/organizations${qs}`,
    );
  },
  registerOrganization: (accessToken: string, payload: RegisterEsportsOrganizationInput) =>
    apiRequest<{ organization: EsportsOrganizationRecord; auto_followed: boolean }>(
      '/api/v1/esports/organizations/register',
      {
        method: 'POST',
        accessToken,
        body: payload,
      },
    ),
  getPlayers: () => apiRequest<{ players: EsportsPlayerRecord[] }>('/api/v1/esports/players'),
  getMyFollows: (accessToken: string) =>
    apiRequest<{ follows: UserFollowRecord[] }>('/api/v1/esports/follows', { accessToken }),
  upsertFollow: (accessToken: string, payload: UpsertUserFollowInput) =>
    apiRequest<{ follow: UserFollowRecord }>('/api/v1/esports/follows', {
      method: 'POST',
      accessToken,
      body: payload,
    }),
  deleteFollow: (
    accessToken: string,
    targetEntityType: FollowEntityType,
    targetEntityId: string,
  ) =>
    apiRequest<void>(`/api/v1/esports/follows/${targetEntityType}/${targetEntityId}`, {
      method: 'DELETE',
      accessToken,
    }),
  getWidgetSnapshot: (accessToken: string) =>
    apiRequest<{ snapshot: WidgetMatchSnapshot }>('/api/v1/esports/widget-snapshot', {
      accessToken,
    }),

  // Profile & Membership
  getMyProfile: (accessToken: string) =>
    apiRequest<ProfilePayloadResponse>('/api/v1/profile/me', { accessToken }),
  updateMyProfile: (accessToken: string, payload: UpdateUserProfileInput) =>
    apiRequest<ProfilePayloadResponse>('/api/v1/profile/me', {
      method: 'PATCH',
      accessToken,
      body: payload,
    }),
  toggleSandboxProMembership: (accessToken: string) =>
    apiRequest<ProfilePayloadResponse>('/api/v1/profile/membership/sandbox-toggle', {
      method: 'POST',
      accessToken,
    }),
  deleteMyAccount: (accessToken: string) =>
    apiRequest<{
      deleted: boolean;
      profile_and_data_deleted: boolean;
      auth_identity_deleted: boolean;
    }>('/api/v1/profile/me', {
      method: 'DELETE',
      accessToken,
    }),
  reportContent: (
    accessToken: string,
    payload: {
      reported_entity_type: 'setting_preset' | 'user_profile';
      reported_entity_id: string;
      reason_category:
        | 'inappropriate_media'
        | 'spam'
        | 'harassment'
        | 'misleading_content'
        | 'other';
      additional_details_text?: string;
    },
  ) =>
    apiRequest<{ report: { id: string } }>('/api/v1/moderation/reports', {
      method: 'POST',
      accessToken,
      body: payload,
    }),

  // Setups Hub CRUD (ProSettings + Community + 10-preset Freemium quota)
  getPublicPresets: (options?: {
    gameId?: string;
    gameSlug?: string;
    scope?: 'pro' | 'community' | 'all';
    search?: string;
  }) => {
    const params = new URLSearchParams();
    if (options?.gameId) params.set('game_id', options.gameId);
    if (options?.gameSlug) params.set('game_slug', options.gameSlug);
    if (options?.scope) params.set('scope', options.scope);
    if (options?.search?.trim()) params.set('search', options.search.trim());
    const qs = params.toString();
    return apiRequest<{ presets: SettingPresetRecord[]; free_limit?: number }>(
      qs ? `/api/v1/settings/presets/public?${qs}` : '/api/v1/settings/presets/public',
    );
  },
  getMyPresets: (accessToken: string, gameId?: string) =>
    apiRequest<{ presets: SettingPresetRecord[]; quota?: PresetQuotaRecord }>(
      gameId ? `/api/v1/settings/presets/mine?game_id=${gameId}` : '/api/v1/settings/presets/mine',
      { accessToken },
    ),
  getPresetQuota: (accessToken: string) =>
    apiRequest<{ quota: PresetQuotaRecord }>('/api/v1/settings/presets/quota', { accessToken }),
  createPreset: (accessToken: string, payload: CreateCompetitiveSettingPresetInput) =>
    apiRequest<{ preset: SettingPresetRecord; quota?: PresetQuotaRecord }>(
      '/api/v1/settings/presets',
      {
        method: 'POST',
        accessToken,
        body: payload,
      },
    ),
  clonePreset: (accessToken: string, presetId: string) =>
    apiRequest<{ preset: SettingPresetRecord; quota?: PresetQuotaRecord }>(
      `/api/v1/settings/presets/${presetId}/clone`,
      {
        method: 'POST',
        accessToken,
      },
    ),
  deletePreset: (accessToken: string, presetId: string) =>
    apiRequest<void>(`/api/v1/settings/presets/${presetId}`, {
      method: 'DELETE',
      accessToken,
    }),
  submitProClaim: (payload: {
    player_handle: string;
    team_name?: string;
    social_or_contact: string;
    notes?: string;
  }) =>
    apiRequest<{ claim: { id: string; status: string } }>('/api/v1/settings/pro-claims', {
      method: 'POST',
      body: payload,
    }),

  // Scrimmages & Analytics
  getScrimmages: (accessToken: string, gameId?: string) =>
    apiRequest<{ scrimmages: ScrimmageMatchRecord[] }>(
      gameId ? `/api/v1/scrimmages?game_id=${gameId}` : '/api/v1/scrimmages',
      { accessToken },
    ),
  getScrimmageStatsSummary: (accessToken: string, gameId?: string) =>
    apiRequest<{ summary: ScrimmageStatsSummary }>(
      gameId
        ? `/api/v1/scrimmages/stats/summary?game_id=${gameId}`
        : '/api/v1/scrimmages/stats/summary',
      { accessToken },
    ),
  createScrimmage: (accessToken: string, payload: CreateScrimmageMatchInput) =>
    apiRequest<{ scrimmage: ScrimmageMatchRecord }>('/api/v1/scrimmages', {
      method: 'POST',
      accessToken,
      body: payload,
    }),
  deleteScrimmage: (accessToken: string, matchId: string) =>
    apiRequest<void>(`/api/v1/scrimmages/${matchId}`, {
      method: 'DELETE',
      accessToken,
    }),

  // AI Coaching Agent
  previewRoutine: (payload: GenerateRoutineRequest) =>
    apiRequest<{
      routine: TrainingRoutinePlanResponse;
      telemetry: {
        provider_name: string;
        execution_outcome: string;
        latency_milliseconds: number;
      };
    }>('/api/v1/coaching/routines/preview', {
      method: 'POST',
      body: payload,
    }),
  getMyRoutines: (accessToken: string) =>
    apiRequest<{ routines: SavedRoutinePlanRecord[] }>('/api/v1/coaching/routines', {
      accessToken,
    }),
  generateRoutine: (accessToken: string, payload: GenerateRoutineRequest) =>
    apiRequest<{
      routine: SavedRoutinePlanRecord;
      telemetry: {
        provider_name: string;
        execution_outcome: string;
        latency_milliseconds: number;
      };
    }>('/api/v1/coaching/routines/generate', {
      method: 'POST',
      accessToken,
      body: payload,
    }),
  toggleRoutineExercise: (accessToken: string, exerciseId: string, isCompleted: boolean) =>
    apiRequest<{ exercise: SavedRoutineExerciseRecord; plan_status: string }>(
      `/api/v1/coaching/exercises/${exerciseId}`,
      {
        method: 'PATCH',
        accessToken,
        body: { is_completed: isCompleted },
      },
    ),
  getCoachingTelemetry: (accessToken: string) =>
    apiRequest<{ logs: CoachingTelemetryLogRecord[] }>('/api/v1/coaching/telemetry', {
      accessToken,
    }),

  // Push Notifications (iOS APNs / Android FCM via Expo Push)
  registerPushToken: (accessToken: string, expoPushToken: string) =>
    apiRequest<{ registered: boolean }>('/api/v1/esports/push-token', {
      method: 'POST',
      accessToken,
      body: { expo_push_notification_token: expoPushToken },
    }),
};
