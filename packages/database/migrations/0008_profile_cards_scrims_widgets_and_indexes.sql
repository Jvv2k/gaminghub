-- Migration 0008: GamingHub Production Profile Cards, Linked Accounts, Scrims/LFT, Widgets, and Performance Indexes

-- 1. Extend user_profiles for Esports Player Card, Notification/Widget Prefs, UGC Blocklist, and Store Billing
ALTER TABLE public.user_profiles
    ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT 'MX',
    ADD COLUMN IF NOT EXISTS profile_badge TEXT NOT NULL DEFAULT 'competitive'
        CHECK (profile_badge IN ('developer', 'pro_player', 'pro_member', 'competitive')),
    ADD COLUMN IF NOT EXISTS socials_json JSONB NOT NULL DEFAULT '{}'::JSONB,
    ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{
        "preMatch15m": true,
        "matchStartAndMaps": true,
        "battleRoyaleUpdates": true,
        "finalResults": true,
        "antiSpoilerMode": false,
        "widgetFormat": "head_to_head",
        "widgetSize": "4x2"
    }'::JSONB,
    ADD COLUMN IF NOT EXISTS blocked_users TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
    ADD COLUMN IF NOT EXISTS revenuecat_customer_id TEXT;

-- 2. Linked Gaming Accounts (Riot, Steam, Epic/Fortnite, Battle.net, Xbox, PSN, Discord)
CREATE TABLE IF NOT EXISTS public.linked_gaming_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform IN ('riot', 'steam', 'epic', 'battlenet', 'xbox', 'playstation', 'discord')),
    handle TEXT NOT NULL,
    region TEXT NOT NULL DEFAULT 'LATAM',
    rank_label TEXT,
    kd_ratio NUMERIC(5,2),
    win_rate_pct NUMERIC(5,2),
    telemetry_json JSONB NOT NULL DEFAULT '{}'::JSONB,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, platform)
);

CREATE INDEX IF NOT EXISTS idx_linked_gaming_accounts_user_id
    ON public.linked_gaming_accounts(user_id);

ALTER TABLE public.linked_gaming_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY linked_accounts_select_public_or_own
    ON public.linked_gaming_accounts FOR SELECT
    TO anon, authenticated
    USING (TRUE);

CREATE POLICY linked_accounts_insert_own
    ON public.linked_gaming_accounts FOR INSERT
    TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY linked_accounts_update_own
    ON public.linked_gaming_accounts FOR UPDATE
    TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY linked_accounts_delete_own
    ON public.linked_gaming_accounts FOR DELETE
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- 3. Persistent Scrim Finder & LFT/LFP Listings (with strict RLS & ownership)
CREATE TABLE IF NOT EXISTS public.scrim_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    game_slug TEXT NOT NULL,
    game_name TEXT NOT NULL,
    region TEXT NOT NULL DEFAULT 'LATAM',
    rank_requirement TEXT NOT NULL DEFAULT 'Competitive',
    best_of INTEGER NOT NULL DEFAULT 3 CHECK (best_of IN (1, 3, 5)),
    veto_mode TEXT NOT NULL DEFAULT 'official_game' CHECK (veto_mode IN ('official_game', 'gaminghub_quick')),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'scheduled', 'live', 'completed', 'cancelled')),
    scheduled_time_label TEXT NOT NULL,
    host_team_name TEXT NOT NULL,
    host_captain_handle TEXT NOT NULL,
    guest_team_name TEXT,
    guest_captain_handle TEXT,
    discord_channel_name TEXT,
    discord_invite_url TEXT,
    veto_state JSONB NOT NULL DEFAULT '{}'::JSONB,
    roster_checkin JSONB NOT NULL DEFAULT '[]'::JSONB,
    result_summary JSONB,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scrim_challenges_creator ON public.scrim_challenges(created_by_user_id);
CREATE INDEX IF NOT EXISTS idx_scrim_challenges_game_status ON public.scrim_challenges(game_slug, status);

ALTER TABLE public.scrim_challenges ENABLE ROW LEVEL SECURITY;

CREATE POLICY scrim_challenges_select_all
    ON public.scrim_challenges FOR SELECT
    TO anon, authenticated
    USING (TRUE);

CREATE POLICY scrim_challenges_insert_own
    ON public.scrim_challenges FOR INSERT
    TO authenticated
    WITH CHECK ((SELECT auth.uid()) = created_by_user_id);

CREATE POLICY scrim_challenges_update_own
    ON public.scrim_challenges FOR UPDATE
    TO authenticated
    USING ((SELECT auth.uid()) = created_by_user_id)
    WITH CHECK ((SELECT auth.uid()) = created_by_user_id);

CREATE POLICY scrim_challenges_delete_own
    ON public.scrim_challenges FOR DELETE
    TO authenticated
    USING ((SELECT auth.uid()) = created_by_user_id);

CREATE TABLE IF NOT EXISTS public.lft_listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('lft', 'lfp')),
    game_slug TEXT NOT NULL,
    game_name TEXT NOT NULL,
    title TEXT NOT NULL,
    author_handle TEXT NOT NULL,
    role_needed_or_played TEXT NOT NULL,
    rank_label TEXT NOT NULL,
    region TEXT NOT NULL DEFAULT 'LATAM',
    availability TEXT NOT NULL,
    discord_handle TEXT NOT NULL,
    bio TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lft_listings_creator ON public.lft_listings(created_by_user_id);
CREATE INDEX IF NOT EXISTS idx_lft_listings_game_kind ON public.lft_listings(game_slug, kind);

ALTER TABLE public.lft_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY lft_listings_select_all
    ON public.lft_listings FOR SELECT
    TO anon, authenticated
    USING (TRUE);

CREATE POLICY lft_listings_insert_own
    ON public.lft_listings FOR INSERT
    TO authenticated
    WITH CHECK ((SELECT auth.uid()) = created_by_user_id);

CREATE POLICY lft_listings_update_own
    ON public.lft_listings FOR UPDATE
    TO authenticated
    USING ((SELECT auth.uid()) = created_by_user_id)
    WITH CHECK ((SELECT auth.uid()) = created_by_user_id);

CREATE POLICY lft_listings_delete_own
    ON public.lft_listings FOR DELETE
    TO authenticated
    USING ((SELECT auth.uid()) = created_by_user_id);

-- 4. Fix all 5 unindexed foreign keys flagged by Supabase Performance Advisor
CREATE INDEX IF NOT EXISTS idx_presets_copied_from_preset_id
    ON public.competitive_setting_presets(copied_from_preset_id);
CREATE INDEX IF NOT EXISTS idx_esports_matches_away_roster_id
    ON public.esports_matches(away_roster_id);
CREATE INDEX IF NOT EXISTS idx_esports_matches_tournament_id
    ON public.esports_matches(tournament_id);
CREATE INDEX IF NOT EXISTS idx_esports_matches_winner_roster_id
    ON public.esports_matches(winner_roster_id);
CREATE INDEX IF NOT EXISTS idx_esports_rosters_game_id
    ON public.esports_rosters(game_id);
