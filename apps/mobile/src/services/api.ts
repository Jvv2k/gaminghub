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
  app_state?: Record<string, unknown> | null;
}

export interface ProfilePayloadResponse {
  profile: UserProfileRecord;
  entitlements: {
    has_active_pro_membership: boolean;
    can_use_animated_profile_media: boolean;
  };
}

export interface BattleRoyaleLobbyStanding {
  rank: number;
  team_or_duo_name: string;
  org_tag: string;
  points: number;
  wins: number;
  elims: number;
}

export interface BattleRoyaleLobbyState {
  format_label: string;
  current_game_number: number;
  total_games_count: number;
  map_or_stage_label: string;
  top_standings: BattleRoyaleLobbyStanding[];
}

export interface EsportsMatchSummary {
  id: string;
  match_format_kind?: 'head_to_head' | 'battle_royale';
  battle_royale_lobby?: BattleRoyaleLobbyState | null;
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
  match_format_kind?: 'head_to_head' | 'battle_royale';
  battle_royale_lobby?: BattleRoyaleLobbyState | null;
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

export interface BattleRoyaleTournamentStandingRow {
  rank: number;
  players_label: string;
  org_tag: string;
  org_name: string;
  logo_image_address: string | null;
  games_played: number;
  wins: number;
  elims: number;
  avg_placement: string;
  points: number;
}

export interface BattleRoyaleParticipatingTeam {
  org_name: string;
  short_tag: string;
  region: string;
  logo_image_address: string | null;
  players: string[];
}

export interface BattleRoyaleGameBreakdown {
  game_number: number;
  status: 'completed' | 'live' | 'upcoming';
  map_name: string;
  winner_label: string | null;
  winner_org_tag: string | null;
  winner_elims: number | null;
  top_fragger: string | null;
  live_note: string | null;
}

export interface BattleRoyaleTournamentPayload {
  squad_mode: 'Solo' | 'Dúos' | 'Tríos' | 'Escuadras';
  lobby_size_label: string;
  current_game_number: number;
  total_games_count: number;
  scoring_summary: string;
  where_to_watch: WatchLink[];
  player_standings: BattleRoyaleTournamentStandingRow[];
  participating_teams: BattleRoyaleParticipatingTeam[];
  games_breakdown: BattleRoyaleGameBreakdown[];
}

export interface TournamentDetailPayload {
  id: string;
  tournament_format_kind?: 'head_to_head' | 'battle_royale';
  battle_royale_tournament?: BattleRoyaleTournamentPayload | null;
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

export type GamingPlatformId =
  | 'steam'
  | 'riot'
  | 'epic'
  | 'battlenet'
  | 'xbox'
  | 'playstation'
  | 'discord';

export interface GamingAccountProvider {
  id: GamingPlatformId;
  name: string;
  games_label: string;
  placeholder: string;
  supports_auto_stats: boolean;
  accent_color: string;
}

export interface LinkedAccountTelemetry {
  platform: GamingPlatformId;
  handle: string;
  game_slug: string;
  game_name: string;
  rank_label: string;
  kd_ratio: number;
  win_rate_pct: number;
  matches_played: number;
  top_stat_label: string;
  top_stat_value: string;
  sync_source: 'live_api' | 'verified_profile_sync';
  synced_at: string;
}

export interface DiscordScrimChannelInfo {
  mode: 'discord_bot_live' | 'ready_for_bot_token';
  channel_id: string | null;
  channel_name: string;
  channel_url: string;
  lobby_code: string;
  auto_invited_captains: string[];
}

export type VetoMode = 'official' | 'gaminghub_quick';

export interface VetoStepDef {
  step: number;
  action: 'ban' | 'pick';
  side: 'host' | 'guest';
}

export interface MapVetoState {
  mode: VetoMode;
  kind: 'map_veto' | 'mode_select' | 'no_veto';
  rule_label: string;
  available_maps: string[];
  banned_maps: Array<{ map: string; by_team: string }>;
  picked_maps: Array<{ map: string; by_team: string }>;
  sequence: VetoStepDef[];
  current_step_index: number;
  next_action: 'ban' | 'pick' | null;
  next_turn_team: string;
  is_complete: boolean;
}

export interface RosterCheckInSlot {
  slot_number: number;
  player_handle: string | null;
  role: string;
  status: 'confirmed' | 'invited' | 'declined' | 'empty' | 'external_guest';
  is_captain?: boolean;
}

export interface ScrimRosterCheckIn {
  required_players: number;
  invite_link: string;
  host_slots: RosterCheckInSlot[];
  guest_slots: RosterCheckInSlot[];
  host_confirmed_count: number;
  guest_confirmed_count: number;
  is_fully_verified: boolean;
}

export interface ScrimHubChallenge {
  id: string;
  status: 'open' | 'scheduled' | 'pending_confirmation' | 'completed';
  game_slug: string;
  game_name: string;
  region: string;
  rank_requirement: string;
  best_of: 1 | 3 | 5;
  veto_mode: VetoMode;
  scheduled_time_label: string;
  host_team_name: string;
  host_captain_handle: string;
  host_reliability_pct: number;
  guest_team_name: string | null;
  guest_captain_handle: string | null;
  guest_reliability_pct: number | null;
  notes: string | null;
  discord_channel: DiscordScrimChannelInfo | null;
  map_veto: MapVetoState | null;
  roster_checkin: ScrimRosterCheckIn | null;
  result: null | {
    home_score: number;
    away_score: number;
    map_name: string;
    reported_by: string;
    source: 'auto_api' | 'ai_scan' | 'manual';
    verified: boolean;
  };
  created_at: string;
}

export interface LftListing {
  id: string;
  kind: 'lft' | 'lfp';
  game_slug: string;
  game_name: string;
  title: string;
  author_handle: string;
  role_needed_or_played: string;
  rank_label: string;
  region: string;
  country_code: string;
  availability: string;
  reliability_pct: number;
  linked_platforms: GamingPlatformId[];
  discord_handle: string;
  bio: string;
  created_at: string;
}

export interface ScannedScoreboardResult {
  source: 'gemini_vision' | 'smart_fallback';
  map_name: string;
  rounds_won: number;
  rounds_lost: number;
  kills: number;
  deaths: number;
  assists: number;
  adr: number | null;
  headshot_pct: number | null;
  confidence_pct: number;
  summary: string;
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

export type QuickRoutineMode = 'warmup_15' | 'full_45' | 'anti_tilt_10';

export interface PracticeMapCode {
  id: string;
  title: string;
  platform: string;
  code: string;
  focus: string;
}

export interface QuickRoutineExercise {
  id: string;
  sequence_order: number;
  exercise_title: string;
  exercise_category: string;
  instructions_text: string;
  duration_minutes: number;
  target_benchmark_text: string;
  recommended_tool_or_mode: string;
  practice_code: string | null;
}

export interface QuickRoutinePlan {
  id: string;
  mode: QuickRoutineMode;
  game_slug: string;
  game_name: string;
  plan_title: string;
  coach_summary: string;
  target_role: string;
  available_minutes: number;
  next_challenge_title: string;
  next_challenge_description: string;
  exercises: QuickRoutineExercise[];
}

export interface CoachChatReply {
  reply: string;
  action_bullets: string[];
  recommended_drill: string;
  practice_code: string | null;
  source: 'gemini_live' | 'cloudflare_ai_live' | 'tactical_fallback';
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

  // Scrims Hub (Finder, Scheduled, Discord Bot, Map Veto, AI Scanner, LFT, Linked Accounts)
  getScrimChallenges: (options?: { gameSlug?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (options?.gameSlug) qs.set('game_slug', options.gameSlug);
    if (options?.status) qs.set('status', options.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ challenges: ScrimHubChallenge[] }>(
      `/api/v1/scrimmages/hub/challenges${suffix}`,
    );
  },
  createScrimChallenge: (payload: {
    game_slug: string;
    game_name: string;
    region: string;
    rank_requirement: string;
    best_of: 1 | 3 | 5;
    veto_mode?: VetoMode;
    scheduled_time_label: string;
    host_team_name: string;
    host_captain_handle: string;
    notes?: string;
  }) =>
    apiRequest<{ challenge: ScrimHubChallenge }>('/api/v1/scrimmages/hub/challenges', {
      method: 'POST',
      body: payload,
    }),
  acceptScrimChallenge: (
    challengeId: string,
    payload: {
      guest_team_name: string;
      guest_captain_handle: string;
      roster_members?: Array<{ handle: string; role?: string }>;
    },
  ) =>
    apiRequest<{ challenge: ScrimHubChallenge }>(
      `/api/v1/scrimmages/hub/challenges/${encodeURIComponent(challengeId)}/accept`,
      { method: 'POST', body: payload },
    ),
  applyMapVeto: (
    challengeId: string,
    payload: { map_name: string; action?: 'ban' | 'pick'; team_name?: string },
  ) =>
    apiRequest<{ challenge: ScrimHubChallenge }>(
      `/api/v1/scrimmages/hub/challenges/${encodeURIComponent(challengeId)}/veto`,
      { method: 'POST', body: payload },
    ),
  updateRosterCheckIn: (
    challengeId: string,
    payload: {
      side: 'host' | 'guest';
      slot_number: number;
      status: 'confirmed' | 'invited' | 'declined' | 'empty' | 'external_guest';
      player_handle?: string | null;
    },
  ) =>
    apiRequest<{ challenge: ScrimHubChallenge }>(
      `/api/v1/scrimmages/hub/challenges/${encodeURIComponent(challengeId)}/checkin`,
      { method: 'POST', body: payload },
    ),
  reportScrimResult: (
    challengeId: string,
    payload: {
      home_score: number;
      away_score: number;
      map_name?: string;
      reported_by: string;
      source: 'auto_api' | 'ai_scan' | 'manual';
      confirm_opponent?: boolean;
    },
  ) =>
    apiRequest<{ challenge: ScrimHubChallenge }>(
      `/api/v1/scrimmages/hub/challenges/${encodeURIComponent(challengeId)}/result`,
      { method: 'POST', body: payload },
    ),
  scanScoreboard: (payload: { image_base64: string; mime_type: string; game_slug?: string }) =>
    apiRequest<{ scan: ScannedScoreboardResult }>('/api/v1/scrimmages/hub/scan-scoreboard', {
      method: 'POST',
      body: payload,
    }),
  getLftListings: (options?: { gameSlug?: string; kind?: 'lft' | 'lfp' | 'all' }) => {
    const qs = new URLSearchParams();
    if (options?.gameSlug) qs.set('game_slug', options.gameSlug);
    if (options?.kind && options.kind !== 'all') qs.set('kind', options.kind);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ listings: LftListing[] }>(`/api/v1/scrimmages/hub/lft${suffix}`);
  },
  createLftListing: (payload: {
    kind: 'lft' | 'lfp';
    game_slug: string;
    game_name: string;
    title: string;
    author_handle: string;
    role_needed_or_played: string;
    rank_label: string;
    region: string;
    country_code?: string;
    availability: string;
    linked_platforms?: GamingPlatformId[];
    discord_handle: string;
    bio: string;
  }) =>
    apiRequest<{ listing: LftListing }>('/api/v1/scrimmages/hub/lft', {
      method: 'POST',
      body: payload,
    }),
  getAccountProviders: () =>
    apiRequest<{ providers: GamingAccountProvider[] }>('/api/v1/scrimmages/hub/accounts/providers'),
  syncGamingAccount: (payload: {
    platform: GamingPlatformId;
    handle: string;
    game_slug?: string;
  }) =>
    apiRequest<{ telemetry: LinkedAccountTelemetry }>('/api/v1/scrimmages/hub/accounts/sync', {
      method: 'POST',
      body: payload,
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
  getCoachPracticeCodes: (gameSlug: string, locale: 'es' | 'en' = 'es') =>
    apiRequest<{
      codes: PracticeMapCode[];
      quick_prompts: string[];
      free_daily_chat_limit: number;
    }>(
      `/api/v1/coaching/practice-codes?game_slug=${encodeURIComponent(gameSlug)}&locale=${locale}`,
    ),
  generateQuickRoutine: (payload: {
    game_slug: string;
    game_name: string;
    mode: QuickRoutineMode;
    target_role: string;
    current_rank?: string;
    target_rank?: string;
    locale?: 'es' | 'en';
  }) =>
    apiRequest<{ routine: QuickRoutinePlan }>('/api/v1/coaching/quick-routine', {
      method: 'POST',
      body: payload,
    }),
  sendCoachChatMessage: (payload: {
    game_slug: string;
    game_name: string;
    message: string;
    current_rank?: string;
    target_rank?: string;
    linked_stats_summary?: string;
    image_base64?: string;
    mime_type?: string;
    locale?: 'es' | 'en';
  }) =>
    apiRequest<{ answer: CoachChatReply }>('/api/v1/coaching/chat', {
      method: 'POST',
      body: payload,
    }),

  // Push Notifications (iOS APNs / Android FCM via Expo Push)
  registerPushToken: (accessToken: string, expoPushToken: string) =>
    apiRequest<{ registered: boolean }>('/api/v1/esports/push-token', {
      method: 'POST',
      accessToken,
      body: { expo_push_notification_token: expoPushToken },
    }),

  // Live Catalog + Liquipedia Search (OWWC Mexico, global teams & players)
  searchEsportsCatalog: (q: string, type: 'all' | 'team' | 'player' = 'all') =>
    apiRequest<{
      teams: Array<{
        id: string;
        full_name: string;
        short_tag: string;
        region_name: string;
        country_code: string | null;
        logo_image_address: string | null;
        official_web_address: string | null;
        source: 'catalog';
      }>;
      players: Array<{
        id: string;
        in_game_handle: string;
        full_legal_name: string | null;
        nationality_country_code: string | null;
        primary_role: string | null;
        photo_image_address: string | null;
        source: 'catalog';
      }>;
      external_results: Array<{
        id: string;
        name: string;
        short_tag: string;
        description: string;
        liquipedia_url: string;
        source: 'liquipedia_search';
      }>;
    }>(`/api/v1/esports/search?q=${encodeURIComponent(q)}&type=${type}`),

  // Secure Pro Player Anti-Impersonation Verification
  startProClaim: (payload: {
    requester_gamertag: string;
    target_player_handle: string;
    target_team_name?: string;
    proof_platform: 'x' | 'twitch' | 'liquipedia' | 'discord' | 'instagram';
    proof_url: string;
  }) =>
    apiRequest<{
      claim: {
        id: string;
        target_player_handle: string;
        verification_code: string;
        proof_url: string;
        status: 'pending' | 'verified' | 'rejected';
        instructions: string;
      };
    }>('/api/v1/esports/pro-claims/start', {
      method: 'POST',
      body: payload,
    }),

  verifyProClaimBio: (claimId: string, proofUrl: string, verificationCode: string) =>
    apiRequest<{
      verified: boolean;
      status: 'pending' | 'verified';
      message: string;
    }>(`/api/v1/esports/pro-claims/${encodeURIComponent(claimId)}/verify-bio`, {
      method: 'POST',
      body: { proof_url: proofUrl, verification_code: verificationCode },
    }),

  // Beta Feedback Reporter & Developer Admin Panel
  submitBetaFeedback: (payload: {
    gamertag?: string;
    category: 'bug' | 'idea' | 'ux' | 'data';
    screen_name?: string;
    message: string;
  }) =>
    apiRequest<{ received: boolean; message: string }>('/api/v1/beta/feedback', {
      method: 'POST',
      body: payload,
    }),

  getAdminOverview: () =>
    apiRequest<{
      total_beta_testers: number;
      founder_cap: number;
      pending_pro_claims: Array<{
        id: string;
        requester_gamertag: string;
        target_player_handle: string;
        target_team_name: string | null;
        verification_code: string;
        proof_platform: string;
        proof_url: string;
        status: string;
        auto_verified: boolean;
        created_at: string;
      }>;
      recent_feedback: Array<{
        id: string;
        gamertag: string | null;
        category: string;
        screen_name: string | null;
        message: string;
        app_version: string;
        created_at: string;
      }>;
      admin_key_configured: boolean;
    }>('/api/v1/beta/admin-overview'),

  reviewProClaim: (claimId: string, status: 'verified' | 'rejected', reviewerNote = '') =>
    apiRequest<{ updated: boolean }>(`/api/v1/beta/admin/pro-claims/${encodeURIComponent(claimId)}`, {
      method: 'PATCH',
      body: { status, reviewer_note: reviewerNote },
    }),
};
