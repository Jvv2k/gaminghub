CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger function with immutable search_path (SECURITY INVOKER)
CREATE OR REPLACE FUNCTION public.set_updated_at_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- ============================================================================
-- 0. CORE CATALOG & USER PROFILES
-- ============================================================================

CREATE TABLE public.games (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    genre TEXT NOT NULL,
    publisher_name TEXT NOT NULL,
    cover_image_address TEXT,
    supports_crosshair_codes BOOLEAN NOT NULL DEFAULT FALSE,
    supports_controller_input BOOLEAN NOT NULL DEFAULT FALSE,
    supports_camera_settings BOOLEAN NOT NULL DEFAULT FALSE,
    available_roles JSONB NOT NULL DEFAULT '[]'::JSONB,
    available_maps JSONB NOT NULL DEFAULT '[]'::JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    avatar_image_address TEXT,
    preferred_timezone TEXT NOT NULL DEFAULT 'UTC',
    primary_game_id UUID REFERENCES public.games(id) ON DELETE SET NULL,
    preferred_role TEXT,
    weekly_practice_minutes_goal INTEGER NOT NULL DEFAULT 300 CHECK (weekly_practice_minutes_goal > 0),
    expo_push_notification_token TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 1. ESPORTS FOLLOWING, MATCHES, ALERTS & HOME WIDGETS
-- ============================================================================

CREATE TABLE public.esports_organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_provider_reference TEXT UNIQUE,
    full_name TEXT NOT NULL,
    short_tag TEXT NOT NULL,
    region_name TEXT,
    country_code CHAR(2),
    logo_image_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.esports_rosters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.esports_organizations(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
    roster_name TEXT NOT NULL,
    competitive_tier TEXT,
    world_ranking_position INTEGER CHECK (world_ranking_position > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, game_id, roster_name)
);

CREATE TABLE public.esports_players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_provider_reference TEXT UNIQUE,
    in_game_handle TEXT NOT NULL,
    full_legal_name TEXT,
    nationality_country_code CHAR(2),
    primary_role TEXT,
    current_roster_id UUID REFERENCES public.esports_rosters(id) ON DELETE SET NULL,
    photo_image_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.esports_tournaments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_provider_reference TEXT UNIQUE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
    tournament_name TEXT NOT NULL,
    tier_level TEXT,
    start_date DATE,
    end_date DATE,
    prize_pool_united_states_dollars NUMERIC(12, 2) CHECK (prize_pool_united_states_dollars >= 0),
    logo_image_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.esports_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_provider_reference TEXT UNIQUE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
    tournament_id UUID REFERENCES public.esports_tournaments(id) ON DELETE SET NULL,
    home_roster_id UUID NOT NULL REFERENCES public.esports_rosters(id) ON DELETE RESTRICT,
    away_roster_id UUID NOT NULL REFERENCES public.esports_rosters(id) ON DELETE RESTRICT,
    best_of_maps_count SMALLINT NOT NULL DEFAULT 3 CHECK (best_of_maps_count IN (1, 2, 3, 5, 7)),
    match_status TEXT NOT NULL CHECK (match_status IN ('scheduled', 'live', 'completed', 'postponed', 'cancelled')),
    home_roster_score SMALLINT NOT NULL DEFAULT 0 CHECK (home_roster_score >= 0),
    away_roster_score SMALLINT NOT NULL DEFAULT 0 CHECK (away_roster_score >= 0),
    winner_roster_id UUID REFERENCES public.esports_rosters(id) ON DELETE SET NULL,
    scheduled_start_timestamp TIMESTAMPTZ NOT NULL,
    actual_start_timestamp TIMESTAMPTZ,
    actual_end_timestamp TIMESTAMPTZ,
    stream_web_address TEXT,
    last_synced_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (home_roster_id <> away_roster_id)
);

CREATE TABLE public.user_follows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    target_entity_type TEXT NOT NULL CHECK (target_entity_type IN ('organization', 'roster', 'player')),
    target_entity_id UUID NOT NULL,
    notify_before_match_minutes SMALLINT NOT NULL DEFAULT 15 CHECK (notify_before_match_minutes >= 0),
    notify_on_match_start BOOLEAN NOT NULL DEFAULT TRUE,
    notify_on_match_result BOOLEAN NOT NULL DEFAULT TRUE,
    show_in_home_widget BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, target_entity_type, target_entity_id)
);

CREATE TABLE public.match_alert_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    match_id UUID NOT NULL REFERENCES public.esports_matches(id) ON DELETE CASCADE,
    alert_event_type TEXT NOT NULL CHECK (alert_event_type IN ('upcoming_reminder', 'match_started', 'match_finished')),
    delivery_status TEXT NOT NULL CHECK (delivery_status IN ('pending', 'sent', 'failed')),
    sent_timestamp TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, match_id, alert_event_type)
);

-- ============================================================================
-- 2. COMPETITIVE SETTINGS HUB (KBM + CONTROLLER + CAMERA SETTINGS)
-- ============================================================================

CREATE TABLE public.competitive_setting_presets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    esports_player_id UUID REFERENCES public.esports_players(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
    preset_title TEXT NOT NULL,
    preset_description TEXT,
    visibility_scope TEXT NOT NULL DEFAULT 'private' CHECK (visibility_scope IN ('private', 'team', 'public')),
    is_active_for_game BOOLEAN NOT NULL DEFAULT FALSE,
    input_device_type TEXT NOT NULL DEFAULT 'mouse_and_keyboard' CHECK (input_device_type IN ('mouse_and_keyboard', 'controller', 'hybrid')),
    mouse_dots_per_inch INTEGER CHECK (mouse_dots_per_inch BETWEEN 100 AND 30000),
    in_game_sensitivity NUMERIC(8, 4) CHECK (in_game_sensitivity > 0),
    scoped_sensitivity_multiplier NUMERIC(6, 3) CHECK (scoped_sensitivity_multiplier > 0),
    effective_dots_per_inch NUMERIC(10, 2) GENERATED ALWAYS AS (
        CASE
            WHEN mouse_dots_per_inch IS NOT NULL AND in_game_sensitivity IS NOT NULL
            THEN mouse_dots_per_inch * in_game_sensitivity
            ELSE NULL
        END
    ) STORED,
    polling_rate_hertz INTEGER CHECK (polling_rate_hertz IN (125, 250, 500, 1000, 2000, 4000, 8000)),
    resolution_width_pixels INTEGER CHECK (resolution_width_pixels > 0),
    resolution_height_pixels INTEGER CHECK (resolution_height_pixels > 0),
    aspect_ratio_label TEXT,
    display_refresh_rate_hertz INTEGER CHECK (display_refresh_rate_hertz > 0),
    frames_per_second_limit INTEGER CHECK (frames_per_second_limit >= 0),
    field_of_view_degrees NUMERIC(5, 2) CHECK (field_of_view_degrees BETWEEN 60 AND 150),
    crosshair_share_code TEXT,
    controller_settings_configuration JSONB NOT NULL DEFAULT '{}'::JSONB,
    camera_and_game_specific_configuration JSONB NOT NULL DEFAULT '{}'::JSONB,
    video_settings_configuration JSONB NOT NULL DEFAULT '{}'::JSONB,
    peripherals_configuration JSONB NOT NULL DEFAULT '{}'::JSONB,
    copied_from_preset_id UUID REFERENCES public.competitive_setting_presets(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (
        (owner_user_id IS NOT NULL AND esports_player_id IS NULL)
        OR (owner_user_id IS NULL AND esports_player_id IS NOT NULL)
    ),
    CHECK (
        input_device_type <> 'mouse_and_keyboard'
        OR (mouse_dots_per_inch IS NOT NULL AND in_game_sensitivity IS NOT NULL)
    )
);

CREATE TABLE public.user_saved_presets (
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    preset_id UUID NOT NULL REFERENCES public.competitive_setting_presets(id) ON DELETE CASCADE,
    saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, preset_id)
);

-- ============================================================================
-- 3. SCRIMMAGE MANAGER & STATISTICS
-- ============================================================================

CREATE TABLE public.competitive_teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
    team_name TEXT NOT NULL,
    team_tag TEXT NOT NULL,
    region_name TEXT,
    captain_user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
    invite_code TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.competitive_team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES public.competitive_teams(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    assigned_role TEXT NOT NULL,
    membership_role TEXT NOT NULL DEFAULT 'player' CHECK (membership_role IN ('captain', 'coach', 'player', 'substitute')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (team_id, user_id)
);

CREATE TABLE public.scrimmage_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
    team_id UUID REFERENCES public.competitive_teams(id) ON DELETE SET NULL,
    recorded_by_user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    match_category TEXT NOT NULL CHECK (match_category IN ('team_scrimmage', 'official_tournament', 'solo_ranked', 'custom_practice')),
    opponent_team_name TEXT,
    map_name TEXT NOT NULL,
    rounds_won_count SMALLINT NOT NULL CHECK (rounds_won_count >= 0),
    rounds_lost_count SMALLINT NOT NULL CHECK (rounds_lost_count >= 0),
    match_outcome TEXT NOT NULL CHECK (match_outcome IN ('victory', 'defeat', 'draw')),
    duration_minutes SMALLINT CHECK (duration_minutes > 0),
    played_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    video_review_web_address TEXT,
    tactical_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.scrimmage_player_performances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scrimmage_match_id UUID NOT NULL REFERENCES public.scrimmage_matches(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    player_display_name TEXT NOT NULL,
    played_role TEXT NOT NULL,
    selected_character_name TEXT,
    eliminations_count SMALLINT NOT NULL DEFAULT 0 CHECK (eliminations_count >= 0),
    deaths_count SMALLINT NOT NULL DEFAULT 0 CHECK (deaths_count >= 0),
    assists_count SMALLINT NOT NULL DEFAULT 0 CHECK (assists_count >= 0),
    average_damage_per_round NUMERIC(6, 2) CHECK (average_damage_per_round >= 0),
    headshot_percentage NUMERIC(5, 2) CHECK (headshot_percentage BETWEEN 0 AND 100),
    first_eliminations_count SMALLINT DEFAULT 0 CHECK (first_eliminations_count >= 0),
    clutch_rounds_won_count SMALLINT DEFAULT 0 CHECK (clutch_rounds_won_count >= 0),
    custom_game_metrics JSONB NOT NULL DEFAULT '{}'::JSONB,
    self_rating_score SMALLINT CHECK (self_rating_score BETWEEN 1 AND 5),
    performance_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. AI ROUTINE & NEXT CHALLENGE ENGINE
-- ============================================================================

CREATE TABLE public.training_routine_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
    target_role TEXT NOT NULL,
    available_minutes SMALLINT NOT NULL CHECK (available_minutes BETWEEN 10 AND 360),
    focus_areas JSONB NOT NULL DEFAULT '[]'::JSONB,
    plan_title TEXT NOT NULL,
    coach_summary TEXT NOT NULL,
    next_challenge_title TEXT NOT NULL,
    next_challenge_description TEXT NOT NULL,
    recommended_game_or_mode TEXT NOT NULL,
    generation_source TEXT NOT NULL CHECK (generation_source IN ('language_model', 'deterministic_fallback')),
    language_model_identifier TEXT,
    input_performance_snapshot JSONB NOT NULL DEFAULT '{}'::JSONB,
    plan_status TEXT NOT NULL DEFAULT 'active' CHECK (plan_status IN ('active', 'completed', 'archived')),
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.training_routine_exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    routine_plan_id UUID NOT NULL REFERENCES public.training_routine_plans(id) ON DELETE CASCADE,
    sequence_order SMALLINT NOT NULL CHECK (sequence_order > 0),
    exercise_title TEXT NOT NULL,
    exercise_category TEXT NOT NULL CHECK (exercise_category IN ('aim_mechanics', 'movement', 'game_sense', 'utility_lineups', 'video_review', 'mental_reset')),
    instructions_text TEXT NOT NULL,
    duration_minutes SMALLINT NOT NULL CHECK (duration_minutes > 0),
    target_benchmark_text TEXT,
    recommended_tool_or_mode TEXT,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    UNIQUE (routine_plan_id, sequence_order)
);

CREATE TABLE public.agent_execution_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    routine_plan_id UUID REFERENCES public.training_routine_plans(id) ON DELETE SET NULL,
    provider_name TEXT NOT NULL,
    execution_outcome TEXT NOT NULL CHECK (execution_outcome IN ('success', 'validation_failed', 'provider_timeout', 'provider_error', 'fallback_used')),
    latency_milliseconds INTEGER CHECK (latency_milliseconds >= 0),
    prompt_tokens_count INTEGER CHECK (prompt_tokens_count >= 0),
    completion_tokens_count INTEGER CHECK (completion_tokens_count >= 0),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================

CREATE TRIGGER trg_games_updated_at BEFORE UPDATE ON public.games FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();
CREATE TRIGGER trg_user_profiles_updated_at BEFORE UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();
CREATE TRIGGER trg_esports_organizations_updated_at BEFORE UPDATE ON public.esports_organizations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();
CREATE TRIGGER trg_esports_rosters_updated_at BEFORE UPDATE ON public.esports_rosters FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();
CREATE TRIGGER trg_esports_players_updated_at BEFORE UPDATE ON public.esports_players FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();
CREATE TRIGGER trg_esports_tournaments_updated_at BEFORE UPDATE ON public.esports_tournaments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();
CREATE TRIGGER trg_esports_matches_updated_at BEFORE UPDATE ON public.esports_matches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();
CREATE TRIGGER trg_competitive_setting_presets_updated_at BEFORE UPDATE ON public.competitive_setting_presets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();
CREATE TRIGGER trg_competitive_teams_updated_at BEFORE UPDATE ON public.competitive_teams FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();
CREATE TRIGGER trg_scrimmage_matches_updated_at BEFORE UPDATE ON public.scrimmage_matches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp();

-- ============================================================================
-- INDEXES (FOREIGN KEYS + CORE QUERIES)
-- ============================================================================

CREATE INDEX idx_user_profiles_primary_game ON public.user_profiles (primary_game_id);
CREATE INDEX idx_esports_rosters_org_game ON public.esports_rosters (organization_id, game_id);
CREATE INDEX idx_esports_players_roster ON public.esports_players (current_roster_id);
CREATE INDEX idx_esports_tournaments_game ON public.esports_tournaments (game_id);
CREATE INDEX idx_esports_matches_status_schedule ON public.esports_matches (match_status, scheduled_start_timestamp);
CREATE INDEX idx_esports_matches_game_tournament ON public.esports_matches (game_id, tournament_id);
CREATE INDEX idx_esports_matches_rosters ON public.esports_matches (home_roster_id, away_roster_id);
CREATE INDEX idx_user_follows_user_widget ON public.user_follows (user_id, show_in_home_widget);
CREATE INDEX idx_match_alert_deliveries_match ON public.match_alert_deliveries (match_id);
CREATE INDEX idx_presets_owner_game ON public.competitive_setting_presets (owner_user_id, game_id);
CREATE INDEX idx_presets_player_game ON public.competitive_setting_presets (esports_player_id, game_id);
CREATE INDEX idx_presets_public_game ON public.competitive_setting_presets (game_id, visibility_scope) WHERE visibility_scope = 'public';
CREATE INDEX idx_user_saved_presets_preset ON public.user_saved_presets (preset_id);
CREATE INDEX idx_competitive_teams_captain ON public.competitive_teams (captain_user_id);
CREATE INDEX idx_competitive_teams_game ON public.competitive_teams (game_id);
CREATE INDEX idx_competitive_team_members_user ON public.competitive_team_members (user_id);
CREATE INDEX idx_scrimmage_matches_team_date ON public.scrimmage_matches (team_id, played_at DESC);
CREATE INDEX idx_scrimmage_matches_recorder_date ON public.scrimmage_matches (recorded_by_user_id, played_at DESC);
CREATE INDEX idx_scrimmage_matches_game ON public.scrimmage_matches (game_id);
CREATE INDEX idx_scrimmage_performances_match ON public.scrimmage_player_performances (scrimmage_match_id);
CREATE INDEX idx_scrimmage_performances_user_created ON public.scrimmage_player_performances (user_id, created_at DESC);
CREATE INDEX idx_training_plans_user_status ON public.training_routine_plans (user_id, plan_status, generated_at DESC);
CREATE INDEX idx_training_plans_game ON public.training_routine_plans (game_id);
CREATE INDEX idx_agent_execution_logs_user ON public.agent_execution_logs (user_id, created_at DESC);
CREATE INDEX idx_agent_execution_logs_plan ON public.agent_execution_logs (routine_plan_id);
